const idrFormatter = new Intl.NumberFormat('id-ID');

export function formatRupiah(value, withSpace = false) {
  const numeric = Math.max(0, Math.round(Number(value) || 0));
  const formatted = idrFormatter.format(numeric);
  return withSpace ? `Rp ${formatted}` : `Rp${formatted}`;
}

export function formatThousandDots(value, allowZero = false) {
  const numeric = Math.max(0, Math.round(Number(value) || 0));
  if (numeric === 0 && !allowZero) return '';
  return idrFormatter.format(numeric);
}

export function parseRupiahInput(rawValue) {
  const digitsOnly = String(rawValue ?? '').replace(/\D/g, '');
  if (!digitsOnly) return 0;
  const parsed = Number.parseInt(digitsOnly, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(parsed, 999999999);
}

export function formatSignedRupiah(value, type = 'income', withSpace = true) {
  const prefix = type === 'expense' ? '-' : '+';
  return `${prefix}${formatRupiah(value, withSpace)}`;
}
