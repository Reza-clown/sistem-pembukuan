export function validateAdjustingJournalForm(payload, lang = 'ID') {
  const isId = lang === 'ID';
  const errors = {};

  if (!payload?.accountId) {
    errors.accountId = isId
      ? 'Pilih pos akun keuangan yang akan disesuaikan.'
      : 'Select a target financial account.';
  }

  if (payload?.direction !== 'increase' && payload?.direction !== 'decrease') {
    errors.direction = isId
      ? 'Pilih jenis penyesuaian (Tambah / Kurangi).'
      : 'Select adjustment direction (Increase / Decrease).';
  }

  const amount = Math.round(Number(payload?.amount) || 0);
  if (amount <= 0) {
    errors.amount = isId
      ? 'Nominal penyesuaian harus lebih besar dari Rp0.'
      : 'Adjustment amount must be greater than Rp0.';
  } else if (amount > 500000000) {
    errors.amount = isId
      ? 'Nominal penyesuaian melebihi batas maksimal Rp500.000.000.'
      : 'Adjustment amount exceeds maximum Rp500,000,000 limit.';
  }

  const reason = String(payload?.reason ?? '').trim();
  if (reason.length < 5) {
    errors.reason = isId
      ? 'Alasan koreksi jurnal wajib diisi minimal 5 karakter untuk jejak audit.'
      : 'Audit reason is required (minimum 5 characters).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateTaxConfigForm(payload, lang = 'ID') {
  const isId = lang === 'ID';
  const errors = {};

  const rate = Number(payload?.ratePct);
  if (!Number.isFinite(rate) || rate < 0 || rate > 50) {
    errors.ratePct = isId
      ? 'Tarif pajak harus berada di antara 0% hingga 50%.'
      : 'Tax rate must be between 0% and 50%.';
  }

  const dueDay = Number.parseInt(payload?.dueDayOfMonth, 10);
  if (!Number.isFinite(dueDay) || dueDay < 1 || dueDay > 28) {
    errors.dueDayOfMonth = isId
      ? 'Tanggal jatuh tempo bulanan harus antara tanggal 1 sampai 28.'
      : 'Monthly due day must be between 1 and 28.';
  }

  if (!String(payload?.taxNameId ?? '').trim()) {
    errors.taxNameId = isId
      ? 'Nama jenis pajak wajib diisi.'
      : 'Tax name is required.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateTaxPaymentForm(payload, lang = 'ID') {
  const isId = lang === 'ID';
  const errors = {};

  const amount = Math.round(Number(payload?.amountPaid) || 0);
  if (amount <= 0) {
    errors.amountPaid = isId
      ? 'Nominal setoran pajak harus lebih besar dari Rp0.'
      : 'Tax payment amount must be greater than Rp0.';
  }

  const ref = String(payload?.referenceNumber ?? '').trim();
  if (ref.length < 4) {
    errors.referenceNumber = isId
      ? 'Nomor bukti setor (SSPD / NTPN) wajib diisi minimal 4 karakter.'
      : 'Payment receipt reference (SSPD / NTPN) is required (min. 4 chars).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCustomDateRange(startDate, endDate, lang = 'ID') {
  const isId = lang === 'ID';
  if (!startDate || !endDate) {
    return {
      isValid: false,
      message: isId
        ? 'Tanggal mulai dan selesai wajib diisi.'
        : 'Start and end dates are required.',
    };
  }
  if (startDate > endDate) {
    return {
      isValid: false,
      message: isId
        ? 'Tanggal mulai tidak boleh lebih lambat dari tanggal selesai.'
        : 'Start date cannot be later than end date.',
    };
  }
  return { isValid: true, message: '' };
}
