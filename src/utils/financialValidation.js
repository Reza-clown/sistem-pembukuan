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
