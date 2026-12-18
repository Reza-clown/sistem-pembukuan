import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapInventoryItemToDb,
  mapProductToDb,
  mapStoreSettingsToDb,
} from '../lib/supabaseMappers';
import { appendAuditLog, emitDataSync } from '../lib/workspaceSync';
import {
  getCurrentIsoNowWib,
  getTodayWibKey,
} from '../utils/dateFormatter';
import { getActiveActorName } from '../utils/userIdentity';
import {
  fetchLatestDashboardTransactions,
  invalidateDashboardAnalyticsCache,
} from './dashboardService';
import { invalidateFinancialOverviewCache } from './financialService';
import { fetchInventoryOverview } from './inventoryService';
import {
  fetchOutletSettings,
  getOutletSettings,
  getOutletSettingsAuditLogs,
} from './outletSettingsService';
import { fetchProducts } from './productService';
import { invalidateTransactionPageCache } from './transactionService';

const LAST_BACKUP_STORAGE_KEY = 'pumpkinut_last_backup_at_v1';
const FETCH_CHUNK_SIZE = 1000;
const UPSERT_BATCH_SIZE = 200;

export const SHEET_NAMES = {
  TRANSACTIONS: 'Transaksi',
  MENUS: 'Menu_Produk',
  INGREDIENTS: 'Bahan_Stok',
  SETTINGS: 'Pengaturan_Toko',
};

const TRANSACTION_HEADERS = [
  'id',
  'nomor_nota',
  'tanggal',
  'jenis',
  'kategori',
  'produk',
  'qty',
  'subtotal',
  'diskon',
  'label_diskon',
  'total_akhir',
  'metode_bayar',
  'channel',
  'nama_pelanggan',
  'catatan',
  'status',
  'kasir',
];

const MENU_HEADERS = [
  'id',
  'nama',
  'kategori',
  'harga_jual',
  'hpp',
  'stok',
  'min_stok',
  'satuan',
  'status_aktif',
  'deskripsi',
  'image_url',
];

const INGREDIENT_HEADERS = [
  'id',
  'nama',
  'tipe',
  'kategori',
  'stok',
  'min_stok',
  'satuan',
  'harga_beli',
];

const SETTINGS_HEADERS = ['parameter', 'nilai'];

const yieldToUi = () => new Promise((resolve) => setTimeout(resolve, 0));

function readLastBackupAt() {
  try {
    return window.localStorage.getItem(LAST_BACKUP_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

function writeLastBackupAt(isoString) {
  try {
    window.localStorage.setItem(LAST_BACKUP_STORAGE_KEY, isoString);
  } catch {
    // Ignore storage quota or privacy-mode restrictions
  }
}

function normalizeHeaderKey(raw) {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function parseNumericValue(raw, fallback = 0) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback;
  let str = String(raw).trim();
  if (!str) return fallback;
  str = str.replace(/rp/gi, '').replace(/\s+/g, '');
  // Handle Indonesian thousand dots + comma decimals (e.g. "18.500,50" -> "18500.50")
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(str)) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d+,\d+$/.test(str)) {
    str = str.replace(',', '.');
  } else {
    str = str.replace(/,/g, '');
  }
  const parsed = Number(str);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseBooleanValue(raw, fallback = true) {
  if (typeof raw === 'boolean') return raw;
  const val = String(raw ?? '').trim().toLowerCase();
  if (!val) return fallback;
  if (['true', '1', 'ya', 'yes', 'aktif', 'active'].includes(val)) return true;
  if (['false', '0', 'tidak', 'no', 'nonaktif', 'inactive'].includes(val)) return false;
  return fallback;
}

function parseDateToIso(raw) {
  if (!raw && raw !== 0) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString();
  }
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 25000 && raw < 80000) {
    // Excel serial date (days since 1899-12-30)
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const dt = new Date(utcMs);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  }
  const str = String(raw).trim();
  if (!str) return null;

  // Support DD/MM/YYYY [HH:mm]
  const dmyMatch = str.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  );
  if (dmyMatch) {
    const [, dd, mm, yyyy, hh = '12', min = '00', ss = '00'] = dmyMatch;
    const isoWib = `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}T${hh.padStart(2, '0')}:${min}:${ss}+07:00`;
    const dt = new Date(isoWib);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  }

  // Support YYYY-MM-DD [HH:mm]
  const ymdMatch = str.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  );
  if (ymdMatch) {
    const [, yyyy, mm, dd, hh = '12', min = '00', ss = '00'] = ymdMatch;
    const isoWib = `${yyyy}-${mm}-${dd}T${hh.padStart(2, '0')}:${min}:${ss}+07:00`;
    const dt = new Date(isoWib);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function formatDateForSheet(isoValue) {
  if (!isoValue) return '';
  const dt = new Date(isoValue);
  if (Number.isNaN(dt.getTime())) return String(isoValue);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(dt);
  const get = (t) => parts.find((p) => p.type === t)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

function normalizeTransactionType(raw) {
  const val = String(raw ?? '').trim().toLowerCase();
  if (['expense', 'pengeluaran', 'keluar', 'beban', 'biaya', 'out'].includes(val)) {
    return 'expense';
  }
  if (['income', 'pemasukan', 'masuk', 'penjualan', 'in'].includes(val)) {
    return 'income';
  }
  return null;
}

function normalizePaymentMethod(raw) {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'qris') {
    return 'QRIS';
  }
  if (!val || val === 'tunai' || val === 'cash' || val.includes('laci')) {
    return 'Tunai';
  }
  return 'Transfer';
}

function normalizeChannel(raw, type) {
  if (type === 'expense') return null;
  const val = String(raw ?? '').trim().toLowerCase();
  if (!val) return null;
  if (val.includes('wa') || val.includes('whatsapp')) return 'WhatsApp';
  if (val.includes('toko') || val.includes('fisik') || val.includes('kasir') || val.includes('offline')) {
    return 'Toko Fisik';
  }
  return null;
}

function normalizeTransactionStatus(raw) {
  const val = String(raw ?? '').trim().toLowerCase();
  if (['cancelled', 'canceled', 'dibatalkan', 'batal', 'void'].includes(val)) {
    return 'cancelled';
  }
  if (['pending', 'menunggu', 'tertunda'].includes(val)) {
    return 'pending';
  }
  return 'completed';
}

function normalizeIngredientType(raw) {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val.includes('kemasan') || val.includes('pack')) return 'packaging';
  return 'raw_material';
}

function formatSummaryCountsText(counts, lang = 'ID') {
  const isId = lang === 'ID';
  const fmt = (n) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(Math.max(0, Number(n) || 0));
  const parts = [];
  if (counts.transactions > 0) {
    parts.push(`${fmt(counts.transactions)} ${isId ? 'transaksi' : 'transactions'}`);
  }
  if (counts.menus > 0) {
    parts.push(`${fmt(counts.menus)} ${isId ? 'menu' : 'menus'}`);
  }
  if (counts.ingredients > 0) {
    parts.push(`${fmt(counts.ingredients)} ${isId ? 'bahan' : 'ingredients'}`);
  }
  if (counts.settings > 0) {
    parts.push(isId ? 'pengaturan toko' : 'store settings');
  }
  return parts.join(', ');
}

function triggerFileDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function computeColumnWidths(headers, rows) {
  return headers.map((header) => {
    let maxLen = String(header).length;
    const sampleLimit = Math.min(rows.length, 150);
    for (let i = 0; i < sampleLimit; i += 1) {
      const val = rows[i]?.[header];
      const len = val === null || val === undefined ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(44, Math.max(11, maxLen + 3)) };
  });
}

async function fetchAllTableRows(client, table, { filterDemo = false, orderBy = 'id', ascending = true, onChunk } = {}) {
  const allRows = [];
  for (let page = 0; page < 50; page += 1) {
    const from = page * FETCH_CHUNK_SIZE;
    const to = from + FETCH_CHUNK_SIZE - 1;
    let query = client.from(table).select('*');
    if (filterDemo) {
      query = query.eq('is_demo_seed', false);
    }
    if (orderBy === 'transaction_date') {
      query = query
        .order('transaction_date', { ascending: false })
        .order('id', { ascending: false });
    } else {
      query = query.order(orderBy, { ascending });
    }

    const { data, error } = await query.range(from, to);
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          `Gagal membaca data ${table} dari database.`,
          `Failed to read ${table} from database.`,
        ),
      );
    }
    const batch = Array.isArray(data) ? data : [];
    allRows.push(...batch);
    if (onChunk) onChunk(allRows.length);
    if (batch.length < FETCH_CHUNK_SIZE) break;
    await yieldToUi();
  }
  return allRows;
}

export async function fetchBackupOverviewCounts() {
  const client = requireSupabaseClient();
  const [trxRes, menuRes, invRes] = await Promise.all([
    client
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('is_demo_seed', false),
    client.from('menu_items').select('id', { count: 'exact', head: true }),
    client.from('inventory_items').select('id', { count: 'exact', head: true }),
  ]);

  let lastBackupAt = readLastBackupAt();
  if (!lastBackupAt) {
    const logs = getOutletSettingsAuditLogs();
    const lastBackupEntry = logs.find(
      (entry) =>
        entry?.action === 'backup_export' ||
        /backup excel|cadangan/i.test(String(entry?.summaryId || '')),
    );
    if (lastBackupEntry?.at) {
      lastBackupAt = lastBackupEntry.at;
    }
  }

  return {
    transactions: Number(trxRes.count ?? 0) || 0,
    menus: Number(menuRes.count ?? 0) || 0,
    ingredients: Number(invRes.count ?? 0) || 0,
    lastBackupAt,
  };
}

function buildSettingsSheetRows(settings) {
  const profile = settings?.profile || {};
  const owner = settings?.owner || {};
  const receipt = settings?.receipt || {};
  const bookkeeping = settings?.bookkeeping || {};
  const discount = settings?.discount || {};
  const pos = settings?.pos || {};
  const system = settings?.system || {};

  return [
    { parameter: 'nama_resmi_toko', nilai: profile.name || 'PumpkinutFood Khas Cepu' },
    { parameter: 'nama_struk_header', nilai: profile.displayName || profile.name || 'PumpkinutFood Khas Cepu' },
    { parameter: 'kategori_usaha', nilai: profile.category || 'traditional_snacks' },
    { parameter: 'status_operasional', nilai: profile.operationalStatus || 'open' },
    { parameter: 'telepon', nilai: profile.phone || '' },
    { parameter: 'email_toko', nilai: profile.email || '' },
    { parameter: 'instagram', nilai: profile.instagram || '' },
    { parameter: 'jam_buka', nilai: profile.openingHoursText || '' },
    { parameter: 'alamat', nilai: profile.address || '' },
    { parameter: 'kota', nilai: profile.city || '' },
    { parameter: 'kode_pos', nilai: profile.postalCode || '' },
    { parameter: 'zona_waktu', nilai: profile.timezone || 'Asia/Jakarta' },
    { parameter: 'jam_operasional_json', nilai: JSON.stringify(settings?.operatingHours || {}) },
    { parameter: 'kas_awal_default', nilai: Number(pos.defaultOpeningCash ?? 500000) },
    { parameter: 'diskon_kasir_aktif', nilai: discount.enabled !== false ? 'Ya' : 'Tidak' },
    { parameter: 'izinkan_diskon_manual_kasir', nilai: discount.allowCashierManual !== false ? 'Ya' : 'Tidak' },
    { parameter: 'maks_diskon_kasir_persen', nilai: Number(discount.cashierMaxPercent ?? 20) },
    { parameter: 'prefix_nota_pemasukan', nilai: receipt.invoicePrefix || 'INV' },
    { parameter: 'prefix_nota_pengeluaran', nilai: receipt.expensePrefix || 'EXP' },
    { parameter: 'catatan_header_struk', nilai: receipt.headerNote || '' },
    { parameter: 'catatan_footer_struk', nilai: receipt.footerNote || '' },
    { parameter: 'target_omzet_bulanan', nilai: Number(bookkeeping.monthlyRevenueTarget ?? bookkeeping.dailyRevenueTarget ?? 8000000) },
    { parameter: 'target_margin_bersih_persen', nilai: Number(bookkeeping.netMarginTargetPct ?? 32) },
    { parameter: 'nama_pemilik', nilai: owner.name || '' },
    { parameter: 'jabatan_pemilik', nilai: owner.roleId || 'Pemilik Toko' },
    { parameter: 'email_pemilik', nilai: owner.email || '' },
    { parameter: 'telepon_pemilik', nilai: owner.phone || '' },
    { parameter: 'bahasa_sistem', nilai: system.lang || 'ID' },
  ];
}

function mapTransactionRowForExport(row) {
  const totalAkhir = Math.round(Number(row.total_amount) || Number(row.amount) || 0);
  const diskon = Math.max(0, Math.round(Number(row.discount_amount) || 0));
  const subtotal = Math.round(Number(row.subtotal_amount) || totalAkhir + diskon);

  return {
    id: row.id || '',
    nomor_nota: row.invoice_number || row.receipt_number || row.transaction_code || '',
    tanggal: formatDateForSheet(row.transaction_date),
    jenis: row.type === 'expense' ? 'Pengeluaran' : 'Pemasukan',
    kategori: row.category || '',
    produk: row.product_name || row.description || '',
    qty: row.qty != null ? Number(row.qty) : '',
    subtotal,
    diskon,
    label_diskon: row.discount_label || '',
    total_akhir: totalAkhir,
    metode_bayar: row.payment_method || 'Tunai',
    channel: row.channel || '',
    nama_pelanggan: row.customer_name || '',
    catatan: row.notes || '',
    status:
      row.status === 'cancelled'
        ? 'Dibatalkan'
        : row.status === 'pending'
          ? 'Menunggu'
          : 'Selesai',
    kasir: row.cashier_name || '',
  };
}

function mapMenuRowForExport(row) {
  return {
    id: row.id || '',
    nama: row.name || '',
    kategori: row.category || row.category_id || '',
    harga_jual: Math.round(Number(row.selling_price) || 0),
    hpp: Math.round(Number(row.hpp) || 0),
    stok: Math.round(Number(row.stock ?? row.stock_qty ?? 0) || 0),
    min_stok: Math.round(Number(row.min_stock) || 0),
    satuan: row.unit || 'pcs',
    status_aktif: row.is_active !== false ? 'Aktif' : 'Nonaktif',
    deskripsi: row.description || '',
    image_url: row.image_url || '',
  };
}

function mapIngredientRowForExport(row) {
  return {
    id: row.id || '',
    nama: row.name || '',
    tipe: row.type === 'packaging' ? 'Kemasan' : 'Bahan Baku',
    kategori: row.category_id || '',
    stok: Number(row.quantity) || 0,
    min_stok: Number(row.min_stock) || 0,
    satuan: row.unit || 'pcs',
    harga_beli: Math.round(Number(row.cost_per_unit) || 0),
  };
}

export async function exportFullBackupXlsx({ actorName, lang = 'ID', onProgress } = {}) {
  const client = requireSupabaseClient();
  const actor = actorName || getActiveActorName();

  if (onProgress) {
    onProgress({
      step: 'fetch',
      label: lang === 'ID' ? 'Mengambil data transaksi dari server...' : 'Fetching transactions...',
    });
  }

  const [trxRows, menuRows, invRows, settings] = await Promise.all([
    fetchAllTableRows(client, 'transactions', {
      filterDemo: true,
      orderBy: 'transaction_date',
      onChunk: (loaded) => {
        if (onProgress) {
          onProgress({
            step: 'fetch',
            label:
              lang === 'ID'
                ? `Menyiapkan ${loaded.toLocaleString('id-ID')} transaksi...`
                : `Preparing ${loaded.toLocaleString('en-US')} transactions...`,
          });
        }
      },
    }),
    fetchAllTableRows(client, 'menu_items', { orderBy: 'catalog_order', ascending: true }),
    fetchAllTableRows(client, 'inventory_items', { orderBy: 'catalog_order', ascending: true }),
    fetchOutletSettings({ force: true }).catch(() => getOutletSettings()),
  ]);

  if (onProgress) {
    onProgress({
      step: 'build',
      label: lang === 'ID' ? 'Menyusun file Excel...' : 'Building Excel workbook...',
    });
  }
  await yieldToUi();

  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const trxExport = trxRows.map(mapTransactionRowForExport);
  const menuExport = menuRows.map(mapMenuRowForExport);
  const invExport = invRows.map(mapIngredientRowForExport);
  const settingsExport = buildSettingsSheetRows(settings);

  const wsTrx = XLSX.utils.json_to_sheet(trxExport, { header: TRANSACTION_HEADERS });
  wsTrx['!cols'] = computeColumnWidths(TRANSACTION_HEADERS, trxExport);
  XLSX.utils.book_append_sheet(wb, wsTrx, SHEET_NAMES.TRANSACTIONS);

  const wsMenus = XLSX.utils.json_to_sheet(menuExport, { header: MENU_HEADERS });
  wsMenus['!cols'] = computeColumnWidths(MENU_HEADERS, menuExport);
  XLSX.utils.book_append_sheet(wb, wsMenus, SHEET_NAMES.MENUS);

  const wsInv = XLSX.utils.json_to_sheet(invExport, { header: INGREDIENT_HEADERS });
  wsInv['!cols'] = computeColumnWidths(INGREDIENT_HEADERS, invExport);
  XLSX.utils.book_append_sheet(wb, wsInv, SHEET_NAMES.INGREDIENTS);

  const wsSettings = XLSX.utils.json_to_sheet(settingsExport, { header: SETTINGS_HEADERS });
  wsSettings['!cols'] = [{ wch: 30 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, wsSettings, SHEET_NAMES.SETTINGS);

  const wbBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const filename = `Backup_PumpkinutFood_${getTodayWibKey()}.xlsx`;
  triggerFileDownload(blob, filename);

  const exportedAt = getCurrentIsoNowWib();
  writeLastBackupAt(exportedAt);

  const counts = {
    transactions: trxExport.length,
    menus: menuExport.length,
    ingredients: invExport.length,
    settings: 1,
  };
  const summaryIdCounts = formatSummaryCountsText(
    { ...counts, settings: 0 },
    'ID',
  );
  const summaryEnCounts = formatSummaryCountsText(
    { ...counts, settings: 0 },
    'EN',
  );

  await appendAuditLog({
    module: 'outlet_settings',
    category: 'system_backup',
    action: 'backup_export',
    actor,
    target: 'store_backup',
    summaryId: `Backup Excel diunduh — ${summaryIdCounts || 'Pengaturan toko'}`,
    summaryEn: `Excel backup downloaded — ${summaryEnCounts || 'Store settings'}`,
  });

  return {
    filename,
    exportedAt,
    counts,
    auditLogs: getOutletSettingsAuditLogs(),
  };
}

export async function exportTransactionsCsv({ actorName, lang = 'ID' } = {}) {
  const client = requireSupabaseClient();
  const actor = actorName || getActiveActorName();
  const trxRows = await fetchAllTableRows(client, 'transactions', {
    filterDemo: true,
    orderBy: 'transaction_date',
  });

  const XLSX = await import('xlsx');
  const exportRows = trxRows.map(mapTransactionRowForExport);
  const ws = XLSX.utils.json_to_sheet(exportRows, { header: TRANSACTION_HEADERS });
  const csvContent = '\uFEFF' + XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const filename = `Transaksi_PumpkinutFood_${getTodayWibKey()}.csv`;
  triggerFileDownload(blob, filename);

  const fmtCount = new Intl.NumberFormat(lang === 'ID' ? 'id-ID' : 'en-US').format(
    exportRows.length,
  );
  await appendAuditLog({
    module: 'outlet_settings',
    category: 'system_backup',
    action: 'backup_export',
    actor,
    target: 'transactions_csv',
    summaryId: `Data transaksi CSV diunduh — ${fmtCount} transaksi`,
    summaryEn: `Transactions CSV downloaded — ${fmtCount} transactions`,
  });

  return {
    filename,
    count: exportRows.length,
    auditLogs: getOutletSettingsAuditLogs(),
  };
}

export async function downloadImportTemplateXlsx() {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const sampleTransactions = [
    {
      id: '',
      nomor_nota: 'INV-CONTOH-001',
      tanggal: `${getTodayWibKey()} 10:00:00`,
      jenis: 'Pemasukan',
      kategori: 'Penjualan Eggroll',
      produk: 'Eggroll',
      qty: 2,
      subtotal: 36000,
      diskon: 0,
      label_diskon: '',
      total_akhir: 36000,
      metode_bayar: 'Tunai',
      channel: 'Toko Fisik',
      nama_pelanggan: 'Pelanggan Umum',
      catatan: 'Contoh baris pemasukan (hapus/ganti sebelum impor)',
      status: 'Selesai',
      kasir: 'admin',
    },
    {
      id: '',
      nomor_nota: 'EXP-CONTOH-001',
      tanggal: `${getTodayWibKey()} 11:30:00`,
      jenis: 'Pengeluaran',
      kategori: 'Bahan Baku',
      produk: 'Pembelian Tepung & Telur',
      qty: 1,
      subtotal: 120000,
      diskon: 0,
      label_diskon: '',
      total_akhir: 120000,
      metode_bayar: 'Tunai',
      channel: '',
      nama_pelanggan: '',
      catatan: 'Contoh baris pengeluaran (hapus/ganti sebelum impor)',
      status: 'Selesai',
      kasir: 'admin',
    },
  ];

  const sampleMenus = [
    {
      id: '',
      nama: 'Brownies',
      kategori: 'Penjualan Brownies',
      harga_jual: 18500,
      hpp: 9500,
      stok: 30,
      min_stok: 10,
      satuan: 'pcs',
      status_aktif: 'Aktif',
      deskripsi: 'Brownies panggang khas Cepu',
      image_url: '',
    },
  ];

  const sampleIngredients = [
    {
      id: '',
      nama: 'Labu Kuning',
      tipe: 'Bahan Baku',
      kategori: 'bahan_baku_inti',
      stok: 15,
      min_stok: 5,
      satuan: 'kg',
      harga_beli: 12000,
    },
  ];

  const wsTrx = XLSX.utils.json_to_sheet(sampleTransactions, { header: TRANSACTION_HEADERS });
  wsTrx['!cols'] = computeColumnWidths(TRANSACTION_HEADERS, sampleTransactions);
  XLSX.utils.book_append_sheet(wb, wsTrx, SHEET_NAMES.TRANSACTIONS);

  const wsMenu = XLSX.utils.json_to_sheet(sampleMenus, { header: MENU_HEADERS });
  wsMenu['!cols'] = computeColumnWidths(MENU_HEADERS, sampleMenus);
  XLSX.utils.book_append_sheet(wb, wsMenu, SHEET_NAMES.MENUS);

  const wsInv = XLSX.utils.json_to_sheet(sampleIngredients, { header: INGREDIENT_HEADERS });
  wsInv['!cols'] = computeColumnWidths(INGREDIENT_HEADERS, sampleIngredients);
  XLSX.utils.book_append_sheet(wb, wsInv, SHEET_NAMES.INGREDIENTS);

  const wbBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const filename = 'Template_Impor_PumpkinutFood.xlsx';
  triggerFileDownload(blob, filename);
  return { filename };
}

function detectSheetModule(sheetName, normalizedHeaders) {
  const lowerName = String(sheetName || '').trim().toLowerCase();
  const headerSet = new Set(normalizedHeaders);

  if (
    lowerName.includes('transaksi') ||
    lowerName.includes('transaction') ||
    (headerSet.has('jenis') && (headerSet.has('total_akhir') || headerSet.has('nominal') || headerSet.has('subtotal')))
  ) {
    return 'transactions';
  }
  if (
    lowerName.includes('menu') ||
    lowerName.includes('produk') ||
    (headerSet.has('nama') && headerSet.has('harga_jual'))
  ) {
    return 'menus';
  }
  if (
    lowerName.includes('bahan') ||
    lowerName.includes('stok') ||
    lowerName.includes('ingredient') ||
    (headerSet.has('nama') && headerSet.has('harga_beli'))
  ) {
    return 'ingredients';
  }
  if (
    lowerName.includes('pengaturan') ||
    lowerName.includes('setting') ||
    (headerSet.has('parameter') && headerSet.has('nilai'))
  ) {
    return 'settings';
  }
  return null;
}

function normalizeRowKeys(rawRow) {
  const out = {};
  for (const [k, v] of Object.entries(rawRow || {})) {
    out[normalizeHeaderKey(k)] = v;
  }
  return out;
}

function parseTransactionRows(rawRows, sheetLabel, errors, isId) {
  const validRows = [];
  let skipped = 0;

  rawRows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const r = normalizeRowKeys(raw);
    const hasAnyContent = Object.values(r).some(
      (val) => val !== null && val !== undefined && String(val).trim() !== '',
    );
    if (!hasAnyContent) return;

    const type = normalizeTransactionType(r.jenis ?? r.type);
    if (!type) {
      skipped += 1;
      errors.push(
        isId
          ? `${sheetLabel} baris ${rowNum}: kolom "jenis" harus Pemasukan atau Pengeluaran.`
          : `${sheetLabel} row ${rowNum}: "jenis" must be Income or Expense.`,
      );
      return;
    }

    const totalVal = Math.round(
      parseNumericValue(r.total_akhir ?? r.total ?? r.nominal ?? r.amount, -1),
    );
    if (totalVal < 0) {
      skipped += 1;
      errors.push(
        isId
          ? `${sheetLabel} baris ${rowNum}: kolom "total_akhir" tidak valid.`
          : `${sheetLabel} row ${rowNum}: invalid "total_akhir" amount.`,
      );
      return;
    }

    const rawDate = r.tanggal ?? r.transaction_date ?? r.date;
    const isoDate = parseDateToIso(rawDate);
    if (!isoDate) {
      skipped += 1;
      errors.push(
        isId
          ? `${sheetLabel} baris ${rowNum}: format "tanggal" tidak dikenali.`
          : `${sheetLabel} row ${rowNum}: unrecognized "tanggal" format.`,
      );
      return;
    }

    const kategori =
      String(r.kategori ?? r.category ?? '').trim() ||
      (type === 'expense' ? 'Lain-lain' : 'Penjualan');
    const produk = String(r.produk ?? r.product_name ?? '').trim();
    const catatan = String(r.catatan ?? r.notes ?? '').trim();
    const description =
      produk ||
      String(r.deskripsi ?? r.description ?? '').trim() ||
      kategori;
    const discountAmount = Math.max(
      0,
      Math.round(parseNumericValue(r.diskon ?? r.discount_amount, 0)),
    );
    const subtotalAmount = Math.max(
      totalVal,
      Math.round(parseNumericValue(r.subtotal ?? r.subtotal_amount, totalVal + discountAmount)),
    );
    const qtyRaw = parseNumericValue(r.qty, null);
    const qty = qtyRaw !== null && qtyRaw >= 0 ? Math.round(qtyRaw) : null;
    const paymentMethod = normalizePaymentMethod(r.metode_bayar ?? r.payment_method);
    const channel = normalizeChannel(r.channel, type);
    const status = normalizeTransactionStatus(r.status);
    const nomorNota = String(r.nomor_nota ?? r.invoice_number ?? r.receipt_number ?? '').trim();
    const rawId = String(r.id ?? '').trim();

    validRows.push({
      id: rawId || null,
      invoice_number: nomorNota || null,
      receipt_number: nomorNota || null,
      transaction_code: nomorNota || null,
      transaction_date: isoDate,
      type,
      category: kategori,
      category_badge_id: kategori,
      category_badge_en: kategori,
      product_name: produk || null,
      description,
      qty,
      unit_price: qty && qty > 0 ? Math.round(subtotalAmount / qty) : null,
      subtotal_amount: subtotalAmount,
      discount_amount: discountAmount,
      discount_label: String(r.label_diskon ?? r.discount_label ?? '').trim() || null,
      amount: totalVal,
      total_amount: totalVal,
      payment_method: paymentMethod,
      channel,
      customer_name: String(r.nama_pelanggan ?? r.customer_name ?? '').trim() || null,
      notes: catatan || null,
      status,
      cashier_name: String(r.kasir ?? r.cashier_name ?? '').trim() || null,
      payment_status: status === 'pending' ? 'Menunggu' : 'Lunas',
      is_demo_seed: false,
      menu_items: [],
      audit_trail: [],
    });
  });

  return { rows: validRows, skipped };
}

function parseMenuRows(rawRows, sheetLabel, errors, isId) {
  const validRows = [];
  let skipped = 0;

  rawRows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const r = normalizeRowKeys(raw);
    const hasAnyContent = Object.values(r).some(
      (val) => val !== null && val !== undefined && String(val).trim() !== '',
    );
    if (!hasAnyContent) return;

    const name = String(r.nama ?? r.name ?? '').trim();
    if (!name) {
      skipped += 1;
      errors.push(
        isId
          ? `${sheetLabel} baris ${rowNum}: kolom "nama" produk wajib diisi.`
          : `${sheetLabel} row ${rowNum}: product "nama" is required.`,
      );
      return;
    }

    const sellingPrice = Math.max(
      0,
      Math.round(parseNumericValue(r.harga_jual ?? r.selling_price, -1)),
    );
    if (sellingPrice < 0) {
      skipped += 1;
      errors.push(
        isId
          ? `${sheetLabel} baris ${rowNum}: "harga_jual" tidak valid.`
          : `${sheetLabel} row ${rowNum}: invalid "harga_jual".`,
      );
      return;
    }

    const category =
      String(r.kategori ?? r.category ?? '').trim() || `Penjualan ${name}`;
    const stock = Math.max(0, Math.round(parseNumericValue(r.stok ?? r.stock, 0)));
    const minStock = Math.max(0, Math.round(parseNumericValue(r.min_stok ?? r.min_stock, 10)));
    const buyPrice = Math.max(
      0,
      Math.round(parseNumericValue(r.buy_price ?? r.harga_beli ?? r.hpp, 0)),
    );
    const isActive = parseBooleanValue(r.status_aktif ?? r.is_active, true);
    const unit = String(r.satuan ?? r.unit ?? 'pcs').trim() || 'pcs';
    const imageUrl = String(r.image_url ?? '').trim() || null;

    validRows.push({
      id: String(r.id ?? '').trim() || null,
      name,
      category,
      categoryId: category,
      sellingPrice,
      buyPrice,
      hpp: buyPrice,
      previousHpp: buyPrice,
      stock,
      stockQty: stock,
      minStock,
      unit,
      trackStock: true,
      isActive,
      salesType: isActive ? 'ready' : 'inactive',
      description: String(r.deskripsi ?? r.description ?? '').trim(),
      imageUrl,
      catalogOrder: idx + 1,
    });
  });

  return { rows: validRows, skipped };
}

function parseIngredientRows(rawRows, sheetLabel, errors, isId) {
  const validRows = [];
  let skipped = 0;

  rawRows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const r = normalizeRowKeys(raw);
    const hasAnyContent = Object.values(r).some(
      (val) => val !== null && val !== undefined && String(val).trim() !== '',
    );
    if (!hasAnyContent) return;

    const name = String(r.nama ?? r.name ?? '').trim();
    if (!name) {
      skipped += 1;
      errors.push(
        isId
          ? `${sheetLabel} baris ${rowNum}: kolom "nama" bahan wajib diisi.`
          : `${sheetLabel} row ${rowNum}: ingredient "nama" is required.`,
      );
      return;
    }

    const type = normalizeIngredientType(r.tipe ?? r.type);
    const categoryId =
      String(r.kategori ?? r.category_id ?? '').trim() ||
      (type === 'packaging' ? 'kemasan_box' : 'bahan_baku_inti');
    const quantity = Math.max(0, parseNumericValue(r.stok ?? r.quantity, 0));
    const minStock = Math.max(0, parseNumericValue(r.min_stok ?? r.min_stock, 0));
    const unit = String(r.satuan ?? r.unit ?? 'pcs').trim() || 'pcs';
    const costPerUnit = Math.max(
      0,
      Math.round(parseNumericValue(r.harga_beli ?? r.cost_per_unit, 0)),
    );

    validRows.push({
      id: String(r.id ?? '').trim() || null,
      name,
      type,
      categoryId,
      quantity,
      minStock,
      maxStock: Math.max(quantity, minStock * 2),
      unit,
      costPerUnit,
      isActive: true,
      catalogOrder: idx + 1,
    });
  });

  return { rows: validRows, skipped };
}

function parseSettingsRows(rawRows) {
  const kvMap = {};
  for (const raw of rawRows) {
    const r = normalizeRowKeys(raw);
    const key = normalizeHeaderKey(r.parameter ?? r.key);
    if (!key) continue;
    kvMap[key] = r.nilai ?? r.value ?? '';
  }
  return {
    rows: Object.keys(kvMap),
    kvMap,
  };
}

export async function parseBackupFile(file, lang = 'ID') {
  const isId = lang === 'ID';
  if (!file) {
    throw new Error(isId ? 'Pilih file Excel (.xlsx) atau CSV terlebih dahulu.' : 'Select an Excel (.xlsx) or CSV file first.');
  }

  const fileName = String(file.name || '').trim();
  const extMatch = fileName.toLowerCase().match(/\.(xlsx|xls|csv)$/);
  if (!extMatch) {
    throw new Error(
      isId
        ? 'Format file tidak didukung. Gunakan file Excel (.xlsx) atau CSV hasil Unduh Backup.'
        : 'Unsupported file format. Please use an Excel (.xlsx) or CSV backup file.',
    );
  }
  const format = extMatch[1] === 'csv' ? 'csv' : 'xlsx';

  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

  const modules = {
    transactions: { rows: [], skipped: 0 },
    menus: { rows: [], skipped: 0 },
    ingredients: { rows: [], skipped: 0 },
    settings: { rows: [], kvMap: {} },
  };
  const errors = [];
  let recognizedSheetCount = 0;

  for (const sheetName of workbook.SheetNames || []) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (!matrix.length) continue;

    const headerRow = (matrix[0] || []).map(normalizeHeaderKey).filter(Boolean);
    const detected = detectSheetModule(sheetName, headerRow);
    if (!detected) continue;

    recognizedSheetCount += 1;
    const objectRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    if (detected === 'transactions') {
      const parsed = parseTransactionRows(objectRows, sheetName, errors, isId);
      modules.transactions.rows.push(...parsed.rows);
      modules.transactions.skipped += parsed.skipped;
    } else if (detected === 'menus') {
      const parsed = parseMenuRows(objectRows, sheetName, errors, isId);
      modules.menus.rows.push(...parsed.rows);
      modules.menus.skipped += parsed.skipped;
    } else if (detected === 'ingredients') {
      const parsed = parseIngredientRows(objectRows, sheetName, errors, isId);
      modules.ingredients.rows.push(...parsed.rows);
      modules.ingredients.skipped += parsed.skipped;
    } else if (detected === 'settings') {
      const parsed = parseSettingsRows(objectRows);
      modules.settings.rows = parsed.rows;
      modules.settings.kvMap = { ...modules.settings.kvMap, ...parsed.kvMap };
    }
  }

  const counts = {
    transactions: modules.transactions.rows.length,
    menus: modules.menus.rows.length,
    ingredients: modules.ingredients.rows.length,
    settings: modules.settings.rows.length > 0 ? 1 : 0,
  };

  const totalValid =
    counts.transactions + counts.menus + counts.ingredients + counts.settings;
  if (recognizedSheetCount === 0 || totalValid === 0) {
    throw new Error(
      isId
        ? 'Format kolom tidak sesuai. Gunakan file hasil Unduh Backup Excel atau Template Impor.'
        : 'Column format does not match. Please use an exported Excel Backup or Import Template.',
    );
  }

  return {
    fileName,
    format,
    modules,
    counts,
    errors,
    totalSkipped:
      modules.transactions.skipped +
      modules.menus.skipped +
      modules.ingredients.skipped,
  };
}

function applySettingsKvMap(currentSettings, kvMap) {
  const next = {
    ...currentSettings,
    profile: { ...(currentSettings.profile || {}) },
    owner: { ...(currentSettings.owner || {}) },
    pos: { ...(currentSettings.pos || {}) },
    receipt: { ...(currentSettings.receipt || {}) },
    bookkeeping: { ...(currentSettings.bookkeeping || {}) },
    discount: { ...(currentSettings.discount || {}) },
    system: { ...(currentSettings.system || {}) },
  };

  const importedStoreName =
    kvMap.nama_toko || kvMap.nama_resmi_toko || kvMap.nama_struk_header;
  if (importedStoreName) {
    const cleanName = String(importedStoreName).trim();
    next.profile.name = cleanName;
    next.profile.displayName = cleanName;
  }
  if (kvMap.kategori_usaha) next.profile.category = String(kvMap.kategori_usaha).trim();
  if (kvMap.status_operasional) next.profile.operationalStatus = String(kvMap.status_operasional).trim();
  if (kvMap.telepon !== undefined) next.profile.phone = String(kvMap.telepon).trim();
  if (kvMap.email_toko !== undefined) next.profile.email = String(kvMap.email_toko).trim();
  if (kvMap.instagram !== undefined) next.profile.instagram = String(kvMap.instagram).trim();
  if (kvMap.jam_buka !== undefined) next.profile.openingHoursText = String(kvMap.jam_buka).trim();
  if (kvMap.alamat !== undefined) next.profile.address = String(kvMap.alamat).trim();
  if (kvMap.kota !== undefined) next.profile.city = String(kvMap.kota).trim();
  if (kvMap.kode_pos !== undefined) next.profile.postalCode = String(kvMap.kode_pos).trim();
  if (kvMap.zona_waktu) next.profile.timezone = String(kvMap.zona_waktu).trim();

  if (kvMap.jam_operasional_json) {
    try {
      const parsedHours = JSON.parse(String(kvMap.jam_operasional_json));
      if (parsedHours && typeof parsedHours === 'object') {
        next.operatingHours = { ...(next.operatingHours || {}), ...parsedHours };
      }
    } catch {
      // Preserve existing hours if JSON cell was edited improperly
    }
  }

  if (kvMap.kas_awal_default !== undefined && kvMap.kas_awal_default !== '') {
    next.pos.defaultOpeningCash = Math.max(0, Math.round(parseNumericValue(kvMap.kas_awal_default, 500000)));
  }
  if (kvMap.diskon_kasir_aktif !== undefined && kvMap.diskon_kasir_aktif !== '') {
    const enabled = parseBooleanValue(kvMap.diskon_kasir_aktif, true);
    next.discountEnabled = enabled;
    next.discount.enabled = enabled;
    next.discount.discountEnabled = enabled;
  }
  if (kvMap.izinkan_diskon_manual_kasir !== undefined && kvMap.izinkan_diskon_manual_kasir !== '') {
    const allow = parseBooleanValue(kvMap.izinkan_diskon_manual_kasir, true);
    next.allowCashierManualDiscount = allow;
    next.discount.allowCashierManual = allow;
    next.discount.allowCashierManualDiscount = allow;
  }
  if (kvMap.maks_diskon_kasir_persen !== undefined && kvMap.maks_diskon_kasir_persen !== '') {
    const maxPct = Math.max(0, Math.min(100, parseNumericValue(kvMap.maks_diskon_kasir_persen, 20)));
    next.cashierMaxDiscountPercent = maxPct;
    next.discount.cashierMaxPercent = maxPct;
    next.discount.cashierMaxDiscountPercent = maxPct;
  }

  if (kvMap.prefix_nota_pemasukan) next.receipt.invoicePrefix = String(kvMap.prefix_nota_pemasukan).trim();
  if (kvMap.prefix_nota_pengeluaran) next.receipt.expensePrefix = String(kvMap.prefix_nota_pengeluaran).trim();
  if (kvMap.catatan_header_struk !== undefined) next.receipt.headerNote = String(kvMap.catatan_header_struk).trim();
  if (kvMap.catatan_footer_struk !== undefined) next.receipt.footerNote = String(kvMap.catatan_footer_struk).trim();

  const importedTarget =
    kvMap.target_omzet_bulanan !== undefined && kvMap.target_omzet_bulanan !== ''
      ? kvMap.target_omzet_bulanan
      : kvMap.target_omzet_harian;
  if (importedTarget !== undefined && importedTarget !== '') {
    const val = Math.max(0, Math.round(parseNumericValue(importedTarget, 8000000)));
    next.bookkeeping.monthlyRevenueTarget = val;
    next.bookkeeping.dailyRevenueTarget = val;
  }
  if (kvMap.target_margin_bersih_persen !== undefined && kvMap.target_margin_bersih_persen !== '') {
    next.bookkeeping.netMarginTargetPct = Math.max(1, Math.min(100, parseNumericValue(kvMap.target_margin_bersih_persen, 32)));
  }

  if (kvMap.nama_pemilik) next.owner.name = String(kvMap.nama_pemilik).trim();
  if (kvMap.jabatan_pemilik) {
    const rawTitle = String(kvMap.jabatan_pemilik).trim();
    next.owner.roleId = rawTitle.toLowerCase() === 'owner gerai' ? 'Pemilik Toko' : rawTitle;
  }
  if (kvMap.email_pemilik !== undefined) next.owner.email = String(kvMap.email_pemilik).trim();
  if (kvMap.telepon_pemilik !== undefined) next.owner.phone = String(kvMap.telepon_pemilik).trim();
  if (kvMap.bahasa_sistem) {
    next.system.lang = String(kvMap.bahasa_sistem).trim().toUpperCase() === 'EN' ? 'EN' : 'ID';
  }

  return next;
}

export async function importBackupToDatabase(
  parsedBackup,
  {
    mode = 'merge',
    selectedModules = {
      transactions: true,
      menus: true,
      ingredients: true,
      settings: true,
    },
    actorName,
    lang = 'ID',
    onProgress,
  } = {},
) {
  const isId = lang === 'ID';
  const client = requireSupabaseClient();
  const actor = actorName || getActiveActorName();
  const isReplace = mode === 'replace';

  const doMenus = Boolean(selectedModules.menus && parsedBackup.counts.menus > 0);
  const doIngredients = Boolean(
    selectedModules.ingredients && parsedBackup.counts.ingredients > 0,
  );
  const doTransactions = Boolean(
    selectedModules.transactions && parsedBackup.counts.transactions > 0,
  );
  const doSettings = Boolean(
    selectedModules.settings && parsedBackup.counts.settings > 0,
  );

  const totalOperations =
    (doMenus ? parsedBackup.counts.menus : 0) +
    (doIngredients ? parsedBackup.counts.ingredients : 0) +
    (doTransactions ? parsedBackup.counts.transactions : 0) +
    (doSettings ? 1 : 0);

  if (totalOperations === 0) {
    throw new Error(
      isId
        ? 'Pilih minimal satu bagian data untuk dipulihkan.'
        : 'Select at least one data section to restore.',
    );
  }

  let processedTotal = 0;
  const restoredCounts = {
    transactions: 0,
    menus: 0,
    ingredients: 0,
    settings: 0,
  };

  // 1. Restore Menu_Produk first so transaction references stay consistent
  if (doMenus) {
    if (onProgress) {
      onProgress({
        step: 'menus',
        processed: processedTotal,
        total: totalOperations,
        label: isId
          ? `Menyimpan ${parsedBackup.counts.menus} menu produk...`
          : `Saving ${parsedBackup.counts.menus} menu items...`,
      });
    }

    if (isReplace) {
      const { error: delErr } = await client
        .from('menu_items')
        .delete()
        .neq('id', '__never__');
      if (delErr) {
        throw new Error(
          formatSupabaseError(
            delErr,
            'Gagal mengosongkan menu lama sebelum pemulihan.',
            'Failed to clear existing menu items before restore.',
          ),
        );
      }
    }

    const existingMenus = isReplace
      ? []
      : await fetchAllTableRows(client, 'menu_items', { orderBy: 'id' });
    const menuIdByName = new Map(
      existingMenus.map((m) => [String(m.name || '').trim().toLowerCase(), m.id]),
    );

    const rowsWithId = [];
    const rowsNewAuto = [];
    for (const item of parsedBackup.modules.menus.rows) {
      const matchedId =
        item.id || menuIdByName.get(String(item.name || '').trim().toLowerCase()) || null;
      const dbRow = mapProductToDb({
        ...item,
        id: matchedId || 'AUTO',
        updatedBy: actor,
        createdBy: actor,
      });
      if (matchedId) {
        rowsWithId.push(dbRow);
      } else {
        rowsNewAuto.push(dbRow);
      }
    }

    if (rowsWithId.length > 0) {
      const { error } = await client
        .from('menu_items')
        .upsert(rowsWithId, { onConflict: 'id' });
      if (error) {
        throw new Error(
          formatSupabaseError(
            error,
            'Gagal memulihkan data menu produk.',
            'Failed to restore menu items.',
          ),
        );
      }
    }
    if (rowsNewAuto.length > 0) {
      const { error } = await client.from('menu_items').insert(rowsNewAuto);
      if (error) {
        throw new Error(
          formatSupabaseError(
            error,
            'Gagal menambahkan menu produk baru dari file impor.',
            'Failed to insert new menu items from import file.',
          ),
        );
      }
    }

    restoredCounts.menus = parsedBackup.modules.menus.rows.length;
    processedTotal += restoredCounts.menus;
    await yieldToUi();
  }

  // 2. Restore Bahan_Stok (public.inventory_items)
  if (doIngredients) {
    if (onProgress) {
      onProgress({
        step: 'ingredients',
        processed: processedTotal,
        total: totalOperations,
        label: isId
          ? `Menyimpan ${parsedBackup.counts.ingredients} bahan & stok...`
          : `Saving ${parsedBackup.counts.ingredients} ingredients...`,
      });
    }

    if (isReplace) {
      const { error: delErr } = await client
        .from('inventory_items')
        .delete()
        .neq('id', '__never__');
      if (delErr) {
        throw new Error(
          formatSupabaseError(
            delErr,
            'Gagal mengosongkan bahan stok lama sebelum pemulihan.',
            'Failed to clear existing ingredients before restore.',
          ),
        );
      }
    }

    const existingInv = isReplace
      ? []
      : await fetchAllTableRows(client, 'inventory_items', { orderBy: 'id' });
    const invIdByName = new Map(
      existingInv.map((i) => [String(i.name || '').trim().toLowerCase(), i.id]),
    );

    const invWithId = [];
    const invNewAuto = [];
    for (const item of parsedBackup.modules.ingredients.rows) {
      const matchedId =
        item.id || invIdByName.get(String(item.name || '').trim().toLowerCase()) || null;
      const dbRow = mapInventoryItemToDb({
        ...item,
        id: matchedId || 'AUTO',
        updatedBy: actor,
      });
      if (matchedId) {
        invWithId.push(dbRow);
      } else {
        invNewAuto.push(dbRow);
      }
    }

    if (invWithId.length > 0) {
      const { error } = await client
        .from('inventory_items')
        .upsert(invWithId, { onConflict: 'id' });
      if (error) {
        throw new Error(
          formatSupabaseError(
            error,
            'Gagal memulihkan data bahan & stok.',
            'Failed to restore ingredients.',
          ),
        );
      }
    }
    if (invNewAuto.length > 0) {
      const { error } = await client.from('inventory_items').insert(invNewAuto);
      if (error) {
        throw new Error(
          formatSupabaseError(
            error,
            'Gagal menambahkan bahan baru dari file impor.',
            'Failed to insert new ingredients.',
          ),
        );
      }
    }

    restoredCounts.ingredients = parsedBackup.modules.ingredients.rows.length;
    processedTotal += restoredCounts.ingredients;
    await yieldToUi();
  }

  // 3. Restore Transaksi in 200-row batches for reliability on 4,000+ rows
  if (doTransactions) {
    if (isReplace) {
      if (onProgress) {
        onProgress({
          step: 'transactions',
          processed: processedTotal,
          total: totalOperations,
          label: isId
            ? 'Membersihkan data transaksi lama...'
            : 'Clearing previous transactions...',
        });
      }
      const { error: delErr } = await client
        .from('transactions')
        .delete()
        .eq('is_demo_seed', false);
      if (delErr) {
        throw new Error(
          formatSupabaseError(
            delErr,
            'Gagal menghapus transaksi lama sebelum pemulihan.',
            'Failed to delete previous transactions before restore.',
          ),
        );
      }
    }

    // Resolve existing IDs by invoice_number for rows missing an explicit id in merge mode
    const rows = parsedBackup.modules.transactions.rows;
    const invoiceLookup = new Map();
    if (!isReplace) {
      const missingIdInvoices = Array.from(
        new Set(
          rows
            .filter((r) => !r.id && r.invoice_number)
            .map((r) => r.invoice_number),
        ),
      );
      for (let i = 0; i < missingIdInvoices.length; i += 200) {
        const chunk = missingIdInvoices.slice(i, i + 200);
        const { data: matched } = await client
          .from('transactions')
          .select('id,invoice_number')
          .in('invoice_number', chunk);
        for (const m of matched || []) {
          if (m.invoice_number && m.id) {
            invoiceLookup.set(m.invoice_number, m.id);
          }
        }
      }
    }

    let trxDone = 0;
    const totalTrx = rows.length;
    const batchSeed = Date.now();

    for (let offset = 0; offset < totalTrx; offset += UPSERT_BATCH_SIZE) {
      const slice = rows.slice(offset, offset + UPSERT_BATCH_SIZE);
      const batchWithId = [];
      const batchNew = [];

      slice.forEach((r, idx) => {
        const resolvedId =
          r.id || (r.invoice_number ? invoiceLookup.get(r.invoice_number) : null);
        const payload = {
          ...r,
          updated_by: actor,
        };
        if (resolvedId) {
          payload.id = resolvedId;
          batchWithId.push(payload);
        } else {
          // Assign deterministic unique ID so batch insert succeeds cleanly
          payload.id = `IMP-${batchSeed}-${offset + idx + 1}`;
          batchNew.push(payload);
        }
      });

      if (batchWithId.length > 0) {
        const { error } = await client
          .from('transactions')
          .upsert(batchWithId, { onConflict: 'id' });
        if (error) {
          throw new Error(
            formatSupabaseError(
              error,
              `Gagal menyimpan transaksi pada batch ${offset + 1}-${offset + slice.length}.`,
              `Failed to save transactions batch ${offset + 1}-${offset + slice.length}.`,
            ),
          );
        }
      }
      if (batchNew.length > 0) {
        const { error } = await client.from('transactions').insert(batchNew);
        if (error) {
          throw new Error(
            formatSupabaseError(
              error,
              `Gagal menambahkan transaksi baru pada batch ${offset + 1}-${offset + slice.length}.`,
              `Failed to insert new transactions batch ${offset + 1}-${offset + slice.length}.`,
            ),
          );
        }
      }

      trxDone += slice.length;
      processedTotal += slice.length;
      if (onProgress) {
        onProgress({
          step: 'transactions',
          processed: processedTotal,
          total: totalOperations,
          label: isId
            ? `Menyimpan transaksi ${trxDone.toLocaleString('id-ID')} / ${totalTrx.toLocaleString('id-ID')}...`
            : `Saving transactions ${trxDone.toLocaleString('en-US')} / ${totalTrx.toLocaleString('en-US')}...`,
        });
      }
      await yieldToUi();
    }

    restoredCounts.transactions = trxDone;
  }

  // 4. Restore Pengaturan_Toko (public.store_settings)
  if (doSettings) {
    if (onProgress) {
      onProgress({
        step: 'settings',
        processed: processedTotal,
        total: totalOperations,
        label: isId ? 'Memulihkan pengaturan toko...' : 'Restoring store settings...',
      });
    }
    const currentSettings = getOutletSettings();
    const mergedSettings = applySettingsKvMap(
      currentSettings,
      parsedBackup.modules.settings.kvMap,
    );
    const dbPayload = mapStoreSettingsToDb({
      ...mergedSettings,
      updatedBy: actor,
    });
    const { error } = await client
      .from('store_settings')
      .upsert(dbPayload, { onConflict: 'id' });
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal memulihkan pengaturan toko.',
          'Failed to restore store settings.',
        ),
      );
    }
    restoredCounts.settings = 1;
    processedTotal += 1;
  }

  // 5. Invalidate all app caches and refresh live data without requiring a hard reload
  if (onProgress) {
    onProgress({
      step: 'sync',
      processed: totalOperations,
      total: totalOperations,
      label: isId ? 'Menyinkronkan seluruh halaman...' : 'Syncing application data...',
    });
  }

  invalidateDashboardAnalyticsCache();
  invalidateTransactionPageCache();
  invalidateFinancialOverviewCache();

  const [, , refreshedSettings] = await Promise.all([
    fetchProducts().catch(() => null),
    fetchInventoryOverview().catch(() => null),
    fetchOutletSettings({ force: true }).catch(() => getOutletSettings()),
    fetchLatestDashboardTransactions().catch(() => null),
  ]);

  emitDataSync('reset');

  const modeLabelId = isReplace ? 'Mode Ganti Semua' : 'Mode Gabung';
  const modeLabelEn = isReplace ? 'Replace Mode' : 'Merge Mode';
  const formatTag = parsedBackup.format === 'csv' ? 'CSV' : 'Excel';
  const summaryIdCounts = formatSummaryCountsText(restoredCounts, 'ID');
  const summaryEnCounts = formatSummaryCountsText(restoredCounts, 'EN');

  await appendAuditLog({
    module: 'outlet_settings',
    category: 'system_backup',
    action: 'backup_restore',
    actor,
    target: 'store_backup',
    summaryId: `Data dipulihkan dari ${formatTag} (${modeLabelId}) — ${summaryIdCounts}`,
    summaryEn: `Data restored from ${formatTag} (${modeLabelEn}) — ${summaryEnCounts}`,
  });

  return {
    counts: restoredCounts,
    summaryText: isId ? summaryIdCounts : summaryEnCounts,
    settings: refreshedSettings || getOutletSettings(),
    auditLogs: getOutletSettingsAuditLogs(),
  };
}
