import { INVENTORY_OUTLET_CONTEXT } from '../constants/inventoryData';
import {
  SUPPLIER_API_ENDPOINTS,
  SUPPLIER_CATEGORIES,
} from '../constants/supplierData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapSupplierFromDb,
  mapSupplierToDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import {
  generateNextSupplierCode,
  validateSupplierForm,
} from '../utils/supplierValidation';
import {
  formatWibTimeOnly,
  toWibIsoString,
} from '../utils/transactionValidation';
import { pushSharedNotification } from './inventoryStorage';

export const SUPPLIERS_UPDATED_EVENT = 'pumpkinut:suppliers-updated';

function dispatchSuppliersUpdated(suppliers) {
  dbState.suppliers = suppliers;
  emitDataSync('suppliers');
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(SUPPLIERS_UPDATED_EVENT, { detail: suppliers }),
  );
}

export function normalizeSupplier(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const code = String(raw.code || raw.id || '').trim().toUpperCase();
  const category = SUPPLIER_CATEGORIES.some((c) => c.id === raw.category)
    ? raw.category
    : 'raw_material';
  return {
    ...raw,
    id: String(raw.id || code),
    code,
    outletId: raw.outletId || dbState.activeOutletId || INVENTORY_OUTLET_CONTEXT.outletId,
    name: String(raw.name ?? '').trim(),
    category,
    specialtyId: String(raw.specialtyId ?? '').trim(),
    specialtyEn: String(raw.specialtyEn ?? '').trim(),
    contactPerson: String(raw.contactPerson ?? '').trim(),
    phone: String(raw.phone ?? '').trim(),
    email: String(raw.email ?? '').trim().toLowerCase(),
    address: String(raw.address ?? '').trim(),
    city: String(raw.city ?? '').trim(),
    province: String(raw.province ?? '').trim(),
    npwp: String(raw.npwp ?? '').trim(),
    bankName: String(raw.bankName ?? '').trim(),
    bankAccountNumber: String(raw.bankAccountNumber ?? '').trim(),
    bankAccountHolder: String(raw.bankAccountHolder ?? '').trim(),
    notes: String(raw.notes ?? '').trim(),
    status: raw.status === 'inactive' ? 'inactive' : 'active',
    leadTimeDays: Math.max(1, Number(raw.leadTimeDays) || 2),
  };
}

export function getSuppliers() {
  return (Array.isArray(dbState.suppliers) ? dbState.suppliers : [])
    .map(normalizeSupplier)
    .filter(Boolean);
}

export function getActiveSuppliers() {
  return getSuppliers().filter((sup) => sup.status === 'active');
}

export function getSupplierById(supplierId) {
  if (!supplierId) return null;
  return getSuppliers().find((sup) => sup.id === supplierId) || null;
}

export async function fetchSuppliersOverview() {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('suppliers')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memuat daftar supplier dari database.',
        'Failed to load supplier list from database.',
      ),
    );
  }

  const normalized = (data || [])
    .map(mapSupplierFromDb)
    .map(normalizeSupplier)
    .filter(Boolean);
  dispatchSuppliersUpdated(normalized);

  return {
    sourceMode: 'supabase',
    endpoints: SUPPLIER_API_ENDPOINTS,
    suppliers: normalized,
    lastSyncedAt: toWibIsoString(),
  };
}

export async function createSupplier(
  payload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentSuppliers = getSuppliers();
  const cleanCode =
    String(payload.code ?? '').trim().toUpperCase() ||
    generateNextSupplierCode(currentSuppliers);

  const normalizedInput = {
    ...payload,
    code: cleanCode,
    status: payload.status === 'inactive' ? 'inactive' : 'active',
  };

  const validation = validateSupplierForm(
    normalizedInput,
    currentSuppliers,
    payload.lang || 'ID',
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    const err = new Error(firstMsg || 'Data supplier belum valid.');
    err.fieldErrors = validation.errors;
    throw err;
  }

  const nowIso = toWibIsoString();
  const existingIds = new Set(currentSuppliers.map((s) => s.id));
  const generatedId = existingIds.has(cleanCode)
    ? `SUP-${String(Date.now()).slice(-6)}`
    : cleanCode;
  const catMeta = SUPPLIER_CATEGORIES.find(
    (c) => c.id === normalizedInput.category,
  );

  const draft = normalizeSupplier({
    id: generatedId,
    code: cleanCode,
    outletId: payload.outletId || dbState.activeOutletId || INVENTORY_OUTLET_CONTEXT.outletId,
    name: String(normalizedInput.name).trim(),
    category: normalizedInput.category || 'raw_material',
    specialtyId:
      String(normalizedInput.specialtyId ?? '').trim() ||
      catMeta?.labelId ||
      'Bahan Baku',
    specialtyEn:
      String(normalizedInput.specialtyEn ?? '').trim() ||
      catMeta?.labelEn ||
      'Raw Materials',
    contactPerson: normalizedInput.contactPerson,
    phone: normalizedInput.phone,
    email: normalizedInput.email,
    address: normalizedInput.address,
    city: normalizedInput.city,
    province: normalizedInput.province,
    npwp: normalizedInput.npwp,
    bankName: normalizedInput.bankName,
    bankAccountNumber: normalizedInput.bankAccountNumber,
    bankAccountHolder: normalizedInput.bankAccountHolder,
    notes: normalizedInput.notes,
    status: normalizedInput.status,
    leadTimeDays: Math.max(1, Number(normalizedInput.leadTimeDays) || 2),
    createdBy: actor,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const { data, error } = await client
    .from('suppliers')
    .insert(mapSupplierToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan supplier baru ke database.',
        'Failed to save new supplier to database.',
      ),
    );
  }

  const created = normalizeSupplier(mapSupplierFromDb(data));
  const nextSuppliers = [created, ...currentSuppliers];
  dispatchSuppliersUpdated(nextSuppliers);

  pushSharedNotification({
    id: `notif-sup-${created.id}-${Date.now()}`,
    titleId: `Supplier Baru Ditambahkan: ${created.name}`,
    titleEn: `New Supplier Added: ${created.name}`,
    descId: `${created.code} (${catMeta?.labelId || created.category}) siap digunakan di form Purchase Order.`,
    descEn: `${created.code} (${catMeta?.labelEn || created.category}) is ready for Purchase Orders.`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    supplier: created,
    suppliers: nextSuppliers,
    endpoint: SUPPLIER_API_ENDPOINTS.CREATE,
  };
}

export async function updateSupplier(
  supplierId,
  payload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentSuppliers = getSuppliers();
  const target = currentSuppliers.find((s) => s.id === supplierId);
  if (!target) {
    throw new Error('Supplier tidak ditemukan di Master Supplier.');
  }

  const merged = {
    ...target,
    ...payload,
    id: target.id,
    code: String(payload.code ?? target.code).trim().toUpperCase(),
  };

  const validation = validateSupplierForm(
    merged,
    currentSuppliers,
    payload.lang || 'ID',
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    const err = new Error(firstMsg || 'Perubahan data supplier belum valid.');
    err.fieldErrors = validation.errors;
    throw err;
  }

  const nowIso = toWibIsoString();
  const draft = normalizeSupplier({
    ...merged,
    updatedAt: nowIso,
    updatedBy: actor,
  });

  const dbRow = mapSupplierToDb(draft);
  delete dbRow.id;

  const { data, error } = await client
    .from('suppliers')
    .update(dbRow)
    .eq('id', supplierId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui data supplier di database.',
        'Failed to update supplier in database.',
      ),
    );
  }

  const updated = normalizeSupplier(mapSupplierFromDb(data));
  const nextSuppliers = currentSuppliers.map((s) =>
    s.id === supplierId ? updated : s,
  );
  dispatchSuppliersUpdated(nextSuppliers);

  pushSharedNotification({
    id: `notif-sup-upd-${updated.id}-${Date.now()}`,
    titleId: `Data Supplier Diperbarui: ${updated.name}`,
    titleEn: `Supplier Updated: ${updated.name}`,
    descId: `Master data ${updated.code} diperbarui oleh ${actor}. Riwayat transaksi lama tetap terjaga.`,
    descEn: `Master profile ${updated.code} updated by ${actor}. Historical transactions stay intact.`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    supplier: updated,
    suppliers: nextSuppliers,
    endpoint: SUPPLIER_API_ENDPOINTS.UPDATE,
  };
}

export async function toggleSupplierStatus(
  supplierId,
  nextStatus,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentSuppliers = getSuppliers();
  const target = currentSuppliers.find((s) => s.id === supplierId);
  if (!target) {
    throw new Error('Supplier tidak ditemukan.');
  }

  const resolvedStatus = nextStatus === 'inactive' ? 'inactive' : 'active';
  const nowIso = toWibIsoString();

  const { data, error } = await client
    .from('suppliers')
    .update({ status: resolvedStatus, updated_by: actor })
    .eq('id', supplierId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mengubah status supplier di database.',
        'Failed to update supplier status in database.',
      ),
    );
  }

  const updated = normalizeSupplier(mapSupplierFromDb(data));
  const nextSuppliers = currentSuppliers.map((s) =>
    s.id === supplierId ? updated : s,
  );
  dispatchSuppliersUpdated(nextSuppliers);

  pushSharedNotification({
    id: `notif-sup-sts-${updated.id}-${Date.now()}`,
    titleId:
      resolvedStatus === 'active'
        ? `Supplier Diaktifkan: ${updated.name}`
        : `Supplier Dinonaktifkan: ${updated.name}`,
    titleEn:
      resolvedStatus === 'active'
        ? `Supplier Activated: ${updated.name}`
        : `Supplier Deactivated: ${updated.name}`,
    descId:
      resolvedStatus === 'active'
        ? `${updated.code} kini dapat dipilih kembali untuk PO baru.`
        : `${updated.code} diarsipkan dan tidak muncul di pilihan PO baru. Riwayat PO lama tetap aman.`,
    descEn:
      resolvedStatus === 'active'
        ? `${updated.code} can now be selected on new Purchase Orders.`
        : `${updated.code} is archived from new POs while keeping historical records intact.`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: resolvedStatus === 'active' ? 'success' : 'warning',
  });

  return {
    supplier: updated,
    suppliers: nextSuppliers,
    endpoint: SUPPLIER_API_ENDPOINTS.STATUS,
  };
}

export async function deleteSupplierIfUnused(
  supplierId,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentSuppliers = getSuppliers();
  const target = currentSuppliers.find((s) => s.id === supplierId);
  if (!target) {
    throw new Error('Supplier tidak ditemukan.');
  }

  const purchaseOrders = Array.isArray(dbState.purchaseOrders)
    ? dbState.purchaseOrders
    : [];
  const hasPoHistory = purchaseOrders.some(
    (po) => po.supplierId === supplierId,
  );
  if (hasPoHistory) {
    throw new Error(
      'Supplier yang sudah memiliki transaksi Purchase Order tidak boleh dihapus permanen. Gunakan fitur Nonaktifkan Supplier.',
    );
  }

  const inventoryItems = Array.isArray(dbState.inventoryItems)
    ? dbState.inventoryItems
    : [];
  const linkedItemCount = inventoryItems.filter(
    (item) => item.supplierId === supplierId,
  ).length;
  if (linkedItemCount > 0) {
    throw new Error(
      `Supplier masih terhubung dengan ${linkedItemCount} item inventaris. Pindahkan pemasok item atau gunakan Nonaktifkan Supplier.`,
    );
  }

  const { error } = await client
    .from('suppliers')
    .delete()
    .eq('id', supplierId);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menghapus supplier dari database. Pastikan supplier tidak dipakai pada PO atau bahan baku.',
        'Failed to delete supplier from database.',
      ),
    );
  }

  const nextSuppliers = currentSuppliers.filter((s) => s.id !== supplierId);
  dispatchSuppliersUpdated(nextSuppliers);

  const nowIso = toWibIsoString();
  pushSharedNotification({
    id: `notif-sup-del-${supplierId}-${Date.now()}`,
    titleId: `Supplier Dihapus: ${target.name}`,
    titleEn: `Supplier Removed: ${target.name}`,
    descId: `Data supplier ${target.code} (tanpa transaksi PO) dihapus oleh ${actor}.`,
    descEn: `Unused supplier ${target.code} deleted by ${actor}.`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    deletedId: supplierId,
    suppliers: nextSuppliers,
    endpoint: SUPPLIER_API_ENDPOINTS.DELETE,
  };
}

function escapeCsvCell(value) {
  const stringValue = String(value ?? '');
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

export function exportSuppliersCsv({ rows = [], lang = 'ID' }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(
      lang === 'ID'
        ? 'Tidak ada data supplier sesuai filter untuk diekspor.'
        : 'No filtered supplier records available to export.',
    );
  }

  const isId = lang === 'ID';
  const headers = isId
    ? [
        'Kode Supplier',
        'Nama Supplier',
        'Kategori',
        'Kontak Person',
        'Nomor Telepon',
        'Email',
        'Alamat Lengkap',
        'Kota/Kabupaten',
        'Provinsi',
        'NPWP',
        'Nama Bank',
        'Nomor Rekening',
        'Atas Nama Rekening',
        'Total PO',
        'Total Nilai Pembelian (IDR)',
        'Status',
      ]
    : [
        'Supplier Code',
        'Supplier Name',
        'Category',
        'Contact Person',
        'Phone Number',
        'Email',
        'Full Address',
        'City',
        'Province',
        'Tax ID (NPWP)',
        'Bank Name',
        'Account Number',
        'Account Holder',
        'Total PO',
        'Total Purchase Value (IDR)',
        'Status',
      ];

  const csvRows = [headers];
  for (const row of rows) {
    const catMeta = SUPPLIER_CATEGORIES.find((c) => c.id === row.category);
    csvRows.push([
      row.code,
      row.name,
      catMeta ? (isId ? catMeta.labelId : catMeta.labelEn) : row.category,
      row.contactPerson || '-',
      row.phone || '-',
      row.email || '-',
      row.address || '-',
      row.city || '-',
      row.province || '-',
      row.npwp || '-',
      row.bankName || '-',
      row.bankAccountNumber || '-',
      row.bankAccountHolder || '-',
      row.metrics?.totalPo ?? 0,
      row.metrics?.totalPurchaseValue ?? 0,
      row.status === 'active'
        ? isId
          ? 'Aktif'
          : 'Active'
        : isId
          ? 'Nonaktif'
          : 'Inactive',
    ]);
  }

  const csvContent = csvRows
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayWib = getWibDateKey(new Date());
  const filename = `PumpkinutFood_Master_Supplier_${todayWib}.csv`;

  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return {
    filename,
    exportedCount: rows.length,
  };
}
