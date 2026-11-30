import { TAX_SCHEME_OPTIONS } from '../constants/financialData';

/**
 * Normalizes outlet tax & charge settings from merged outlet_settings + tax_configs.
 */
export function resolveOutletTaxSettings(outletSettings = {}, taxConfig = {}) {
  const taxExtras = outletSettings?.taxExtras || {};
  const schemeOpt =
    TAX_SCHEME_OPTIONS.find(
      (o) =>
        o.id === taxConfig?.schemeId ||
        o.dbScheme === (outletSettings?.taxScheme || taxExtras?.taxScheme),
    ) || TAX_SCHEME_OPTIONS[0];

  const taxScheme =
    outletSettings?.taxScheme ||
    taxExtras?.taxScheme ||
    schemeOpt.dbScheme ||
    'PBJT';
  const rawRate =
    taxConfig?.ratePct ??
    outletSettings?.taxRate ??
    taxExtras?.taxRate ??
    schemeOpt.defaultRatePct ??
    10;
  const taxRate = Math.max(0, Number(rawRate) || 0);
  const taxEnabled =
    outletSettings?.taxEnabled !== undefined
      ? Boolean(outletSettings.taxEnabled)
      : taxExtras?.taxEnabled !== undefined
        ? Boolean(taxExtras.taxEnabled)
        : taxScheme !== 'NON_PAJAK' && schemeOpt.id !== 'non_taxable';

  const taxLabel =
    taxConfig?.shortCode ||
    outletSettings?.taxLabel ||
    taxExtras?.taxLabel ||
    schemeOpt.shortCode ||
    'PB1';
  const taxPriceMode =
    (outletSettings?.taxPriceMode || taxExtras?.taxMode || taxConfig?.taxMode) ===
    'inclusive'
      ? 'inclusive'
      : 'exclusive';
  const serviceChargeRate = Math.max(
    0,
    Number(
      outletSettings?.serviceChargeRate ??
        taxExtras?.serviceChargePct ??
        taxConfig?.serviceChargePct ??
        0,
    ) || 0,
  );
  const roundingMode =
    taxExtras?.roundingMode || taxConfig?.roundingMode || 'none';
  const npwpd = String(taxConfig?.npwpd ?? outletSettings?.npwpd ?? taxExtras?.npwpd ?? '').trim();
  const taxDueDay = Math.max(
    1,
    Math.min(
      28,
      Number.parseInt(
        taxConfig?.dueDayOfMonth ?? outletSettings?.taxDueDay ?? taxExtras?.taxDueDay ?? 15,
        10,
      ) || 15,
    ),
  );

  return {
    taxEnabled,
    schemeId: taxConfig?.schemeId || schemeOpt.id,
    taxScheme,
    taxLabel,
    taxRate: taxEnabled ? taxRate : 0,
    rawRate,
    taxPriceMode,
    serviceChargeRate,
    roundingMode,
    npwpd,
    taxDueDay,
  };
}

function applyBillRounding(value, roundingMode) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (roundingMode === 'nearest_100') return Math.round(value / 100) * 100;
  if (roundingMode === 'nearest_500') return Math.round(value / 500) * 500;
  return Math.round(value);
}

/**
 * Calculates deterministic transaction subtotal, service charge, tax, and total amounts
 * according to the outlet's inclusive/exclusive tax mode and active rate.
 */
export function calculateTransactionTaxBreakdown({
  baseAmount = 0,
  isTaxable = true,
  taxEnabled = true,
  taxRate = 10,
  taxLabel = 'PB1',
  taxScheme = 'PBJT',
  taxPriceMode = 'exclusive',
  serviceChargeRate = 0,
  roundingMode = 'none',
} = {}) {
  const cleanBase = Math.max(0, Math.round(Number(baseAmount) || 0));
  const effectiveServiceRate = Math.max(0, Number(serviceChargeRate) || 0);
  const effectiveTaxRate =
    taxEnabled && isTaxable ? Math.max(0, Number(taxRate) || 0) : 0;

  if (cleanBase <= 0) {
    return {
      isTaxable: Boolean(isTaxable && taxEnabled),
      subtotalAmount: 0,
      serviceChargeAmount: 0,
      taxAmount: 0,
      totalAmount: 0,
      taxRateApplied: effectiveTaxRate,
      taxSchemeApplied: effectiveTaxRate > 0 ? taxLabel || taxScheme : 'NON_PAJAK',
      taxPriceMode,
    };
  }

  const serviceChargeAmount = Math.round((cleanBase * effectiveServiceRate) / 100);

  if (taxPriceMode === 'inclusive') {
    const grossWithService = cleanBase + serviceChargeAmount;
    const taxAmount =
      effectiveTaxRate > 0
        ? Math.round((cleanBase * effectiveTaxRate) / (100 + effectiveTaxRate))
        : 0;
    const subtotalAmount = Math.max(0, cleanBase - taxAmount);
    const totalAmount = applyBillRounding(grossWithService, roundingMode);
    return {
      isTaxable: Boolean(isTaxable && taxEnabled),
      subtotalAmount,
      serviceChargeAmount,
      taxAmount,
      totalAmount,
      taxRateApplied: effectiveTaxRate,
      taxSchemeApplied: effectiveTaxRate > 0 ? taxLabel || taxScheme : 'NON_PAJAK',
      taxPriceMode: 'inclusive',
    };
  }

  const subtotalAmount = cleanBase;
  const taxableBase = subtotalAmount + serviceChargeAmount;
  const taxAmount =
    effectiveTaxRate > 0
      ? Math.round((taxableBase * effectiveTaxRate) / 100)
      : 0;
  const totalAmount = applyBillRounding(
    subtotalAmount + serviceChargeAmount + taxAmount,
    roundingMode,
  );

  return {
    isTaxable: Boolean(isTaxable && taxEnabled),
    subtotalAmount,
    serviceChargeAmount,
    taxAmount,
    totalAmount,
    taxRateApplied: effectiveTaxRate,
    taxSchemeApplied: effectiveTaxRate > 0 ? taxLabel || taxScheme : 'NON_PAJAK',
    taxPriceMode: 'exclusive',
  };
}
