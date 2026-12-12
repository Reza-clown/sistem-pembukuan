const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export function validateProfileAndHours(profile = {}, langOrHours = 'ID', maybeLang = null) {
  const lang =
    typeof langOrHours === 'string'
      ? langOrHours
      : typeof maybeLang === 'string'
        ? maybeLang
        : 'ID';
  const isId = lang === 'ID';
  const errors = {};

  const name = String(profile.name ?? profile.displayName ?? '').trim();
  if (name.length < 2) {
    errors.profileName = isId
      ? 'Nama toko wajib diisi minimal 2 karakter.'
      : 'Store name must be at least 2 characters.';
  }

  const phone = String(profile.phone ?? '').trim();
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) {
    errors.profilePhone = isId
      ? 'Nomor telepon atau WhatsApp toko harus berisi 9 hingga 15 digit angka.'
      : 'Store phone or WhatsApp number must contain 9 to 15 digits.';
  }

  const address = String(profile.address ?? '').trim();
  if (address.length < 5) {
    errors.profileAddress = isId
      ? 'Alamat toko wajib diisi minimal 5 karakter.'
      : 'Store address must be at least 5 characters.';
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

  const openingCash = Number(pos.defaultOpeningCash);
  if (!Number.isFinite(openingCash) || openingCash < 0 || openingCash > 100000000) {
    errors.posOpeningCash = isId
      ? 'Modal awal kas default harus di antara Rp 0 hingga Rp 100.000.000.'
      : 'Default opening float must be between Rp 0 and Rp 100,000,000.';
  }

  const discountEnabled =
    discount.enabled !== undefined
      ? discount.enabled !== false
      : discount.discountEnabled !== false;
  if (discountEnabled && discount && typeof discount === 'object' && Object.keys(discount).length > 0) {
    const rawMaxPct = discount.cashierMaxPercent ?? discount.cashierMaxDiscountPercent;
    const isEmptyPct = rawMaxPct === '' || rawMaxPct === null || rawMaxPct === undefined;
    const maxPct = Number(rawMaxPct);
    if (isEmptyPct || !Number.isFinite(maxPct) || maxPct < 0 || maxPct > 100) {
      errors.discountMaxPercent = isId
        ? 'Maksimal diskon kasir (%) wajib diisi di antara 0% hingga 100%.'
        : 'Cashier max discount (%) must be between 0% and 100%.';
    }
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
  bookkeepingOrLang = 'ID',
  maybeLang = 'ID',
) {
  const isLegacyThreeArgs =
    bookkeepingOrLang &&
    typeof bookkeepingOrLang === 'object' &&
    ('dailyRevenueTarget' in bookkeepingOrLang ||
      'monthlyRevenueTarget' in bookkeepingOrLang ||
      'netMarginTargetPct' in bookkeepingOrLang);

  const bookkeeping = isLegacyThreeArgs ? bookkeepingOrLang : bookkeepingOrUnused;
  const resolvedLang = isLegacyThreeArgs
    ? maybeLang
    : typeof bookkeepingOrLang === 'string'
      ? bookkeepingOrLang
      : 'ID';
  const isId = resolvedLang === 'ID';
  const errors = {};

  const targetVal = Number(
    bookkeeping?.monthlyRevenueTarget ?? bookkeeping?.dailyRevenueTarget,
  );
  if (!Number.isFinite(targetVal) || targetVal < 0) {
    errors.monthlyRevenueTarget = isId
      ? 'Target pendapatan bulanan tidak boleh bernilai negatif.'
      : 'Monthly revenue target cannot be negative.';
  }

  const rawMargin = bookkeeping?.netMarginTargetPct;
  const isEmptyMargin =
    rawMargin === '' || rawMargin === null || rawMargin === undefined;
  const marginTarget = Number(rawMargin);
  if (
    isEmptyMargin ||
    !Number.isFinite(marginTarget) ||
    marginTarget < 1 ||
    marginTarget > 100
  ) {
    errors.netMarginTargetPct = isId
      ? 'Target margin profit harus antara 1% hingga 100%.'
      : 'Net profit margin target must be between 1% and 100%.';
  }

  if (bookkeeping?.taxEnabled) {
    const rawTax = bookkeeping?.taxRate;
    const isEmptyTax = rawTax === '' || rawTax === null || rawTax === undefined;
    const taxRate = Number(rawTax);
    if (isEmptyTax || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
      errors.taxRate = isId
        ? 'Tarif pajak PPN harus di antara 0% hingga 100%.'
        : 'Tax rate (PPN) must be between 0% and 100%.';
    }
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
      ? 'Nama pemilik atau penanggung jawab toko wajib minimal 2 karakter.'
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
      outletName: rawJson.outletName || 'PumpkinutFood Khas Cepu',
    },
  };
}
