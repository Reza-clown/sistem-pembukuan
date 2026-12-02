import { WEEKDAY_KEYS } from '../constants/outletSettingsData';
import { getWibDateParts } from './transactionValidation';
import { parseTimeToMinutes } from './dateFormatter';

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export function validateProfileAndHours(profile = {}, operatingHours = {}, lang = 'ID') {
  const isId = lang === 'ID';
  const errors = {};

  const name = String(profile.name ?? '').trim();
  if (name.length < 3) {
    errors.profileName = isId
      ? 'Nama resmi gerai wajib diisi minimal 3 karakter.'
      : 'Outlet legal name must be at least 3 characters.';
  }

  const displayName = String(profile.displayName ?? '').trim();
  if (displayName.length < 3) {
    errors.profileDisplayName = isId
      ? 'Nama tampilan struk & header wajib diisi minimal 3 karakter.'
      : 'Receipt display name must be at least 3 characters.';
  }

  const code = String(profile.code ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,12}$/.test(code)) {
    errors.profileCode = isId
      ? 'Kode gerai wajib 3-12 karakter huruf kapital, angka, atau tanda hubung (contoh: CPU-01).'
      : 'Outlet code must be 3-12 uppercase alphanumeric characters or hyphens (e.g. CPU-01).';
  }

  const phone = String(profile.phone ?? '').trim();
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) {
    errors.profilePhone = isId
      ? 'Nomor telepon atau WhatsApp gerai harus berisi 9 hingga 15 digit angka.'
      : 'Outlet phone or WhatsApp number must contain 9 to 15 digits.';
  }

  const email = String(profile.email ?? '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.profileEmail = isId
      ? 'Format email gerai tidak valid.'
      : 'Outlet email format is invalid.';
  }

  const address = String(profile.address ?? '').trim();
  if (address.length < 10) {
    errors.profileAddress = isId
      ? 'Alamat lengkap gerai wajib diisi minimal 10 karakter agar valid di struk transaksi.'
      : 'Full outlet address must be at least 10 characters for receipt printing.';
  }

  const postalCode = String(profile.postalCode ?? '').trim();
  if (postalCode && !/^\d{5}$/.test(postalCode)) {
    errors.profilePostalCode = isId
      ? 'Kode pos harus berupa 5 digit angka.'
      : 'Postal code must be 5 digits.';
  }

  for (const day of WEEKDAY_KEYS) {
    const slot = operatingHours[day.key];
    if (!slot || !slot.enabled) continue;
    const startMin = parseTimeToMinutes(slot.openTime);
    const endMin = parseTimeToMinutes(slot.closeTime);
    if (startMin === null || endMin === null || startMin >= endMin) {
      errors[`hours_${day.key}`] = isId
        ? `Jam buka ${day.labelId} harus lebih awal dari jam tutup.`
        : `${day.labelEn} opening time must be earlier than closing time.`;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validatePosAndReceipt(
  pos = {},
  receipt = {},
  langOrDiscount = 'ID',
  maybeLang = null,
) {
  const discount =
    typeof langOrDiscount === 'object' && langOrDiscount !== null
      ? langOrDiscount
      : {};
  const lang =
    typeof langOrDiscount === 'string'
      ? langOrDiscount
      : typeof maybeLang === 'string'
        ? maybeLang
        : 'ID';
  const isId = lang === 'ID';
  const errors = {};

  const drawers = Array.isArray(pos.drawers)
    ? pos.drawers.map((d) => String(d ?? '').trim()).filter(Boolean)
    : [];
  if (drawers.length === 0) {
    errors.posDrawers = isId
      ? 'Gerai harus memiliki minimal 1 laci kasir aktif.'
      : 'Outlet must have at least 1 active cash drawer.';
  }

  const openingCash = Number(pos.defaultOpeningCash);
  if (!Number.isFinite(openingCash) || openingCash < 0 || openingCash > 100000000) {
    errors.posOpeningCash = isId
      ? 'Saldo awal kas default harus di antara Rp0 hingga Rp100.000.000.'
      : 'Default opening float must be between Rp0 and Rp100,000,000.';
  }

  if (discount && typeof discount === 'object' && Object.keys(discount).length > 0) {
    const defType = discount.defaultType === 'fixed' ? 'fixed' : 'percent';
    const rawDefVal = discount.defaultValue ?? 0;
    const isEmptyDef = rawDefVal === '' || rawDefVal === null || rawDefVal === undefined;
    const defVal = Number(rawDefVal);
    if (
      isEmptyDef ||
      !Number.isFinite(defVal) ||
      defVal < 0 ||
      (defType === 'percent' && defVal > 100) ||
      (defType === 'fixed' && defVal > 100000000)
    ) {
      errors.discountDefaultValue = isId
        ? defType === 'percent'
          ? 'Diskon otomatis (%) harus di antara 0% hingga 100%.'
          : 'Diskon otomatis (Rp) harus bernilai Rp0 hingga Rp100.000.000.'
        : defType === 'percent'
          ? 'Auto discount (%) must be between 0% and 100%.'
          : 'Auto discount (Rp) must be between Rp0 and Rp100,000,000.';
    }

    const rawMaxPct = discount.cashierMaxPercent ?? discount.cashierMaxDiscountPercent;
    const isEmptyPct = rawMaxPct === '' || rawMaxPct === null || rawMaxPct === undefined;
    const maxPct = Number(rawMaxPct);
    if (isEmptyPct || !Number.isFinite(maxPct) || maxPct < 0 || maxPct > 100) {
      errors.discountMaxPercent = isId
        ? 'Maksimal diskon kasir (%) wajib diisi di antara 0% hingga 100%.'
        : 'Cashier max discount (%) must be between 0% and 100%.';
    }
  }

  const invPrefix = String(receipt.invoicePrefix ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{2,6}$/.test(invPrefix)) {
    errors.receiptInvoicePrefix = isId
      ? 'Prefix struk penjualan wajib 2-6 karakter huruf atau angka (contoh: INV).'
      : 'Sales receipt prefix must be 2-6 alphanumeric characters (e.g. INV).';
  }

  const expPrefix = String(receipt.expensePrefix ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{2,6}$/.test(expPrefix)) {
    errors.receiptExpensePrefix = isId
      ? 'Prefix slip pengeluaran wajib 2-6 karakter huruf atau angka (contoh: EXP).'
      : 'Expense slip prefix must be 2-6 alphanumeric characters (e.g. EXP).';
  }

  const footerNote = String(receipt.footerNote ?? '').trim();
  if (footerNote.length > 220) {
    errors.receiptFooterNote = isId
      ? 'Catatan kaki struk maksimal 220 karakter agar pas di kertas thermal.'
      : 'Receipt footer note may not exceed 220 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateTaxAndBookkeeping(
  bookkeepingOrUnused = {},
  bookkeepingArg = {},
  lang = 'ID',
) {
  const bookkeeping =
    bookkeepingArg && typeof bookkeepingArg === 'object' && 'dailyRevenueTarget' in bookkeepingArg
      ? bookkeepingArg
      : bookkeepingOrUnused;
  const resolvedLang = typeof lang === 'string' ? lang : 'ID';
  const isId = resolvedLang === 'ID';
  const errors = {};

  const dailyTarget = Number(bookkeeping.dailyRevenueTarget);
  if (!Number.isFinite(dailyTarget) || dailyTarget < 0) {
    errors.dailyRevenueTarget = isId
      ? 'Target omzet harian tidak boleh bernilai negatif.'
      : 'Daily revenue target cannot be negative.';
  }

  const marginTarget = Number(bookkeeping.netMarginTargetPct);
  if (!Number.isFinite(marginTarget) || marginTarget < 0 || marginTarget > 100) {
    errors.netMarginTargetPct = isId
      ? 'Target margin bersih harus antara 0% hingga 100%.'
      : 'Net profit margin target must be between 0% and 100%.';
  }

  const stockPct = Number(bookkeeping.lowStockThresholdPct);
  if (!Number.isFinite(stockPct) || stockPct < 1 || stockPct > 100) {
    errors.lowStockThresholdPct = isId
      ? 'Ambang peringatan stok menipis harus antara 1 hingga 100.'
      : 'Low stock alert threshold must be between 1 and 100.';
  }

  const closingDay = Number.parseInt(bookkeeping.closingDayOfMonth, 10);
  if (!Number.isFinite(closingDay) || closingDay < 1 || closingDay > 28) {
    errors.closingDayOfMonth = isId
      ? 'Tanggal tutup buku bulanan harus antara 1 sampai 28.'
      : 'Monthly closing day must be between 1 and 28.';
  }

  const shuReserve = Number(bookkeeping.shuReservePct);
  const shuDist = Number(bookkeeping.shuDistributionPct);
  if (
    !Number.isFinite(shuReserve) ||
    !Number.isFinite(shuDist) ||
    shuReserve < 0 ||
    shuDist < 0 ||
    Math.round(shuReserve + shuDist) !== 100
  ) {
    errors.shuSplit = isId
      ? 'Total porsi Cadangan Kas SHU dan Bagi Hasil Owner harus tepat 100%.'
      : 'SHU Reserve and Owner Distribution split must equal 100%.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateHardwareAndAlerts(hardware = {}, _notifications = {}, lang = 'ID') {
  const isId = lang === 'ID';
  const errors = {};

  if (!String(hardware.printerName ?? '').trim()) {
    errors.printerName = isId
      ? 'Nama model printer thermal wajib diisi.'
      : 'Thermal printer model name is required.';
  }

  if (hardware.printerConnection === 'lan') {
    const ip = String(hardware.printerIp ?? '').trim();
    if (!IPV4_REGEX.test(ip)) {
      errors.printerIp = isId
        ? 'Alamat IP printer jaringan tidak valid (contoh: 192.168.1.120).'
        : 'LAN printer IPv4 address is invalid (e.g. 192.168.1.120).';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateOwnerAndSystem(owner = {}, lang = 'ID') {
  const isId = lang === 'ID';
  const errors = {};

  const ownerName = String(owner.name ?? '').trim();
  if (ownerName.length < 2) {
    errors.ownerName = isId
      ? 'Nama pemilik atau penanggung jawab gerai wajib minimal 2 karakter.'
      : 'Owner display name must be at least 2 characters.';
  }

  const email = String(owner.email ?? '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.ownerEmail = isId
      ? 'Format email akun owner tidak valid.'
      : 'Owner account email format is invalid.';
  }

  const roleText = isId ? String(owner.roleId ?? '').trim() : String(owner.roleEn ?? '').trim();
  if (!roleText) {
    errors.ownerRole = isId
      ? 'Label peran akun wajib diisi.'
      : 'Account role label is required.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateBackupPayload(rawJson, lang = 'ID') {
  const isId = lang === 'ID';
  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    return {
      isValid: false,
      error: isId
        ? 'Format file JSON cadangan tidak valid.'
        : 'Invalid backup JSON file structure.',
    };
  }

  if (rawJson.app !== 'pumpkinut-finance' || !rawJson.entries || typeof rawJson.entries !== 'object') {
    return {
      isValid: false,
      error: isId
        ? 'File ini bukan arsip cadangan Pumpkinut Finance yang sah.'
        : 'This file is not a valid Pumpkinut Finance backup archive.',
    };
  }

  const keys = Object.keys(rawJson.entries);
  const validKeys = keys.filter((k) => k.startsWith('pumpkinut_'));
  if (validKeys.length === 0 || validKeys.length !== keys.length) {
    return {
      isValid: false,
      error: isId
        ? 'Isi cadangan tidak valid atau mengandung kunci penyimpanan yang tidak dikenal.'
        : 'Backup entries are empty or contain unrecognized storage keys.',
    };
  }

  return {
    isValid: true,
    error: '',
    summary: {
      keyCount: validKeys.length,
      exportedAt: rawJson.exportedAt || null,
      outletName: rawJson.outletName || 'Gerai Produksi Khas Cepu',
    },
  };
}

export function computeTodayScheduleSummary(
  operationalStatus = 'open',
  operatingHours = {},
  lang = 'ID',
) {
  const isId = lang === 'ID';
  const parts = getWibDateParts(new Date());
  const todayDate = new Date(`${parts.year}-${parts.month}-${parts.day}T12:00:00+07:00`);
  const dayIndex = todayDate.getDay();
  const mapByDayIdx = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const todayKey = mapByDayIdx[dayIndex] || 'mon';
  const todayMeta = WEEKDAY_KEYS.find((d) => d.key === todayKey) || WEEKDAY_KEYS[0];
  const slot = operatingHours[todayKey] || { enabled: true, openTime: '07:00', closeTime: '22:00' };

  if (operationalStatus === 'temp_closed') {
    return {
      isOpenToday: false,
      statusBadge: isId ? 'Tutup Sementara' : 'Temp Closed',
      detailText: isId ? 'Operasional dihentikan sementara' : 'Operations temporarily paused',
      tone: 'rose',
    };
  }

  if (!slot.enabled) {
    return {
      isOpenToday: false,
      statusBadge: isId ? 'Libur Rutin Hari Ini' : 'Closed Today',
      detailText: isId
        ? `${todayMeta.labelId} dijadwalkan libur`
        : `${todayMeta.labelEn} is scheduled closed`,
      tone: 'amber',
    };
  }

  const rangeText = `${slot.openTime} - ${slot.closeTime} WIB`;
  if (operationalStatus === 'preorder_only') {
    return {
      isOpenToday: true,
      statusBadge: isId ? 'Pre-Order Saja' : 'Pre-Order Only',
      detailText: `${isId ? todayMeta.labelId : todayMeta.labelEn}, ${rangeText}`,
      tone: 'amber',
    };
  }

  return {
    isOpenToday: true,
    statusBadge: isId ? 'Buka Normal' : 'Open',
    detailText: `${isId ? todayMeta.labelId : todayMeta.labelEn}, ${rangeText}`,
    tone: 'emerald',
  };
}
