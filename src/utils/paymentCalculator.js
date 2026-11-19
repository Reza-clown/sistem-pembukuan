// All monetary values are integer Rupiah. Rates are basis points (1 bps = 0,01%)
// so fee math never touches floating-point fractions of a Rupiah.

export function toRupiahInt(value) {
  const numeric = Math.round(Number(value) || 0);
  return Number.isFinite(numeric) ? numeric : 0;
}

/**
 * MDR = Gross x rate. Rounded half-up to the nearest Rupiah, the same rule
 * applied to every channel so estimates stay comparable with provider reports.
 */
export function calculateMdr(grossAmount, rateBps) {
  const gross = Math.max(0, toRupiahInt(grossAmount));
  const bps = Math.max(0, toRupiahInt(rateBps));
  return Math.floor((gross * bps + 5000) / 10000);
}

export function calculateNetSettlement(grossAmount, mdrAmount = 0, otherFees = 0) {
  return (
    toRupiahInt(grossAmount) -
    Math.max(0, toRupiahInt(mdrAmount)) -
    Math.max(0, toRupiahInt(otherFees))
  );
}

/**
 * Returns the fee breakdown for one payment. When the provider already sent
 * the net amount (feeSource = provider_report) the stored figures are used
 * as-is, so MDR is never deducted twice.
 */
export function resolvePaymentFees(payment, account) {
  const gross = toRupiahInt(payment?.grossAmount);
  if (payment?.feeSource === 'provider_report') {
    return {
      gross,
      mdr: toRupiahInt(payment.mdrAmount),
      otherFee: toRupiahInt(payment.otherFee),
      net: toRupiahInt(payment.netAmount),
      isVerified: true,
      rateBps: account?.fees?.mdrRateBps ?? null,
    };
  }
  const rateBps = account?.fees?.mdrRateBps ?? 0;
  const mdr = calculateMdr(gross, rateBps);
  const otherFee = Math.max(0, toRupiahInt(payment?.otherFee));
  return {
    gross,
    mdr,
    otherFee,
    net: calculateNetSettlement(gross, mdr, otherFee),
    isVerified: false,
    rateBps,
  };
}

export function calculateEffectiveRateBps(totalFees, totalGross) {
  const gross = toRupiahInt(totalGross);
  if (gross <= 0) return 0;
  return Math.round((toRupiahInt(totalFees) * 10000) / gross);
}

export function formatRateBps(rateBps, lang = 'ID', digits = 2) {
  const pct = (Number(rateBps) || 0) / 100;
  return `${new Intl.NumberFormat(lang === 'ID' ? 'id-ID' : 'en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(pct)}%`;
}

export function parseRatePercentToBps(rawPercent) {
  const normalized = String(rawPercent ?? '')
    .trim()
    .replace(',', '.');
  if (!normalized) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0 || value > 10) return null;
  return Math.round(value * 100);
}

/**
 * Masks a bank account number for display: keeps the first group and the
 * last two digits. The raw number is discarded by callers right after this.
 */
export function maskAccountNumber(rawNumber) {
  const digits = String(rawNumber ?? '').replace(/\D/g, '');
  if (digits.length < 6) return digits ? `****${digits.slice(-2)}` : '';
  const head = digits.slice(0, 4);
  const tail = digits.slice(-2);
  return `${head}-****-${tail}`;
}

export function maskSecret(last4) {
  return last4 ? `••••••••${last4}` : '-';
}

export function sumBy(list, pick) {
  return list.reduce((acc, item) => acc + toRupiahInt(pick(item)), 0);
}
