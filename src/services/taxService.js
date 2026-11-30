import {
  FINANCIAL_API_ENDPOINTS,
  INITIAL_TAX_CONFIG,
  TAX_SCHEME_OPTIONS,
} from '../constants/financialData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapTaxConfigFromDb,
  mapTaxConfigToDb,
  mapTaxPaymentFromDb,
  mapTaxPaymentToDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { addSharedNotification, getRecentTransactions } from './transactionService';
import { formatRupiah } from '../utils/currency';
import { getActiveActorName } from '../utils/userIdentity';
import {
  formatWibTime,
  getCurrentIsoNowWib,
  getCurrentMonthPeriodKey,
} from '../utils/dateFormatter';
import { getFinancialPeriodBounds } from '../utils/profitLossCalculator';
import { getTransactionTimestampMs } from '../utils/transactionFilters';
import {
  validateTaxConfigForm,
  validateTaxPaymentForm,
} from '../utils/financialValidation';

export function getTaxConfig() {
  return dbState.taxConfig ? { ...INITIAL_TAX_CONFIG, ...dbState.taxConfig } : INITIAL_TAX_CONFIG;
}

export function getTaxPayments() {
  return Array.isArray(dbState.taxPayments) ? dbState.taxPayments : [];
}

export async function fetchTaxData() {
  const client = requireSupabaseClient();
  const outletId = dbState.activeOutletId || 'OUTLET-001';
  const [cfgRes, payRes] = await Promise.all([
    client.from('tax_configs').select('*').eq('outlet_id', outletId).maybeSingle(),
    client.from('tax_payments').select('*').order('payment_date', { ascending: false }),
  ]);

  const err = cfgRes.error || payRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat data pajak gerai dari database.',
        'Failed to load outlet tax data from database.',
      ),
    );
  }

  if (cfgRes.data) {
    dbState.taxConfig = mapTaxConfigFromDb(cfgRes.data);
  }
  dbState.taxPayments = (payRes.data || []).map(mapTaxPaymentFromDb);
  emitDataSync('tax');
  return { config: getTaxConfig(), payments: getTaxPayments() };
}

export function getTaxSummary({
  plSummary,
  periodKey = getCurrentMonthPeriodKey(),
  period = 'month',
  outletId = null,
  isEmptySimulation = false,
} = {}) {
  const settings = dbState.outletSettings || {};
  const rawCfg = getTaxConfig();
  const config = {
    ...rawCfg,
    npwpd: rawCfg.npwpd || settings.npwpd || settings.taxExtras?.npwpd || '',
    dueDayOfMonth:
      rawCfg.dueDayOfMonth || settings.taxDueDay || settings.taxExtras?.taxDueDay || 15,
    taxEnabled:
      settings.taxEnabled !== undefined
        ? Boolean(settings.taxEnabled)
        : settings.taxScheme !== 'NON_PAJAK',
  };
  const payments = isEmptySimulation ? [] : getTaxPayments();

  if (isEmptySimulation) {
    return {
      endpoint: FINANCIAL_API_ENDPOINTS.TAX_SUMMARY,
      config,
      payments: [],
      periodKey,
      taxableBase: 0,
      collectedTaxAmount: 0,
      estimatedTax: 0,
      assessedObligation: 0,
      paidAmount: 0,
      remainingObligation: 0,
      compliancePct: 0,
      complianceStatus: 'empty',
      dueDateLabelId: '-',
      dueDateLabelEn: '-',
      latestReceiptRef: '-',
    };
  }

  const targetOutletId = outletId || dbState.activeOutletId || 'OUTLET-001';
  const bounds = getFinancialPeriodBounds(period);
  const periodTransactions = getRecentTransactions().filter((trx) => {
    if (trx.status !== 'completed' || trx.type !== 'income') return false;
    if (targetOutletId && targetOutletId !== 'all' && trx.outletId && trx.outletId !== targetOutletId) {
      return false;
    }
    const ts = getTransactionTimestampMs(trx);
    return ts >= bounds.startMs && ts <= bounds.endMs;
  });

  const collectedTaxAmount = periodTransactions.reduce(
    (sum, trx) => sum + Math.max(0, Math.round(Number(trx.taxAmount) || 0)),
    0,
  );
  const actualTaxableSales = periodTransactions
    .filter((trx) => trx.isTaxable !== false)
    .reduce(
      (sum, trx) =>
        sum + Math.max(0, Math.round(Number(trx.subtotalAmount ?? trx.amount) || 0)),
      0,
    );

  const taxableBase =
    actualTaxableSales > 0
      ? actualTaxableSales
      : Math.max(0, Number(plSummary?.taxBaseAmount ?? plSummary?.netRevenue ?? 0));
  const ratePct =
    config.taxEnabled === false ? 0 : Math.max(0, Number(config.ratePct ?? 10));
  const estimatedTax =
    collectedTaxAmount > 0
      ? collectedTaxAmount
      : Math.round((taxableBase * ratePct) / 100);

  const periodPayments = payments.filter((p) => {
    if (period === 'last_month') {
      const [y, m] = periodKey.split('-').map((n) => Number.parseInt(n, 10));
      const prevM = m === 1 ? 12 : m - 1;
      const prevY = m === 1 ? y - 1 : y;
      return p.period === `${prevY}-${String(prevM).padStart(2, '0')}`;
    }
    return p.period === periodKey;
  });

  const paidAmount = periodPayments
    .filter((p) => p.status === 'verified')
    .reduce((sum, p) => sum + (Number(p.amountPaid) || 0), 0);

  // Only count as compliant when verified payment evidence exists for the assessed obligation.
  const remainingObligation = Math.max(0, estimatedTax - paidAmount);
  const compliancePct =
    estimatedTax <= 0
      ? 100
      : Math.min(100, Math.round((paidAmount / estimatedTax) * 100));

  let complianceStatus = 'pending';
  if (paidAmount > 0 && remainingObligation === 0) {
    complianceStatus = 'compliant';
  } else if (paidAmount > 0 && remainingObligation > 0) {
    complianceStatus = 'partial';
  }

  const [yStr, mStr] = periodKey.split('-');
  const year = Number.parseInt(yStr, 10) || 2026;
  const month = Number.parseInt(mStr, 10) || 11;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const monthNamesId = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const monthNamesEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dueDay = config.dueDayOfMonth || 15;

  return {
    endpoint: FINANCIAL_API_ENDPOINTS.TAX_SUMMARY,
    config,
    payments,
    periodPayments,
    periodKey,
    taxableBase,
    collectedTaxAmount,
    ratePct,
    estimatedTax,
    assessedObligation: estimatedTax,
    paidAmount,
    remainingObligation,
    compliancePct,
    complianceStatus,
    dueDateLabelId: `${dueDay} ${monthNamesId[nextMonth - 1]} ${nextYear}`,
    dueDateLabelEn: `${monthNamesEn[nextMonth - 1]} ${dueDay}, ${nextYear}`,
    latestReceiptRef: periodPayments[0]?.referenceNumber || '-',
    latestReportingRef: periodPayments[0]?.reportingRef || '-',
  };
}

export async function updateTaxConfig(
  payload,
  actorName = getActiveActorName(),
) {
  const client = requireSupabaseClient();
  const validation = validateTaxConfigForm(payload, payload.lang || 'ID');
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Konfigurasi pajak tidak valid.');
  }

  const current = getTaxConfig();
  const outletId = current.outletId || dbState.activeOutletId || 'OUTLET-001';
  const schemeMeta = TAX_SCHEME_OPTIONS.find((s) => s.id === payload.schemeId);
  const draft = {
    ...current,
    outletId,
    schemeId: payload.schemeId || current.schemeId,
    taxNameId: String(payload.taxNameId || schemeMeta?.labelId || current.taxNameId).trim(),
    taxNameEn: String(payload.taxNameEn || schemeMeta?.labelEn || current.taxNameEn).trim(),
    shortCode: String(payload.shortCode || current.shortCode).trim().toUpperCase(),
    ratePct: Number(payload.ratePct),
    taxBaseMode: payload.taxBaseMode || current.taxBaseMode,
    authorityId: String(payload.authorityId || schemeMeta?.authorityId || current.authorityId).trim(),
    authorityEn: String(payload.authorityEn || schemeMeta?.authorityEn || current.authorityEn).trim(),
    dueDayOfMonth: Number.parseInt(payload.dueDayOfMonth, 10) || 15,
    npwpd: String(payload.npwpd || current.npwpd).trim(),
    taxMode: payload.taxMode || current.taxMode || 'exclusive',
    serviceChargePct:
      payload.serviceChargePct !== undefined
        ? Math.max(0, Number(payload.serviceChargePct) || 0)
        : Number(current.serviceChargePct || 0),
    roundingMode: payload.roundingMode || current.roundingMode || 'none',
    updatedBy: actorName,
  };

  const { data, error } = await client
    .from('tax_configs')
    .upsert(mapTaxConfigToDb(draft), { onConflict: 'outlet_id' })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan konfigurasi pajak ke database.',
        'Failed to save tax configuration to database.',
      ),
    );
  }

  const nextConfig = mapTaxConfigFromDb(data);
  dbState.taxConfig = nextConfig;
  emitDataSync('tax');
  return { config: nextConfig, endpoint: FINANCIAL_API_ENDPOINTS.TAX_SUMMARY };
}

export async function recordTaxPayment(
  payload,
  actorName = getActiveActorName(),
) {
  const client = requireSupabaseClient();
  const validation = validateTaxPaymentForm(payload, payload.lang || 'ID');
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data pembayaran pajak belum lengkap.');
  }

  const config = getTaxConfig();
  const nowIso = getCurrentIsoNowWib();
  const cleanAmount = Math.round(Number(payload.amountPaid));
  const period = payload.period || getCurrentMonthPeriodKey();

  const draft = {
    id: `TAX-${period.replace('-', '')}-${Date.now().toString().slice(-3)}`,
    outletId: config.outletId || dbState.activeOutletId || 'OUTLET-001',
    period,
    schemeId: config.schemeId,
    taxTypeId: `${config.shortCode} (${config.taxNameId} ${config.ratePct}%)`,
    taxTypeEn: `${config.shortCode} (${config.taxNameEn} ${config.ratePct}%)`,
    taxBaseAmount: Math.round(Number(payload.taxBaseAmount) || 0),
    ratePct: config.ratePct,
    amountPaid: cleanAmount,
    paymentDate: nowIso,
    paymentMethodId: payload.paymentMethodLabel || 'Transfer Bank BCA (•••• 8821)',
    paymentMethodEn: payload.paymentMethodLabel || 'BCA Bank Transfer (•••• 8821)',
    referenceNumber: String(payload.referenceNumber).trim(),
    reportingRef: String(payload.reportingRef || `e-SPTPD-${period.replace('-', '')}`).trim(),
    status: 'verified',
    recordedBy: actorName,
    notesId: String(payload.notes || 'Setoran pajak tercatat dan terverifikasi bukti bayar.').trim(),
    notesEn: String(payload.notes || 'Tax payment recorded with verified receipt reference.').trim(),
  };

  const { data, error } = await client
    .from('tax_payments')
    .insert(mapTaxPaymentToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mencatat setoran pajak ke database.',
        'Failed to record tax payment in database.',
      ),
    );
  }

  const record = mapTaxPaymentFromDb(data);
  const current = getTaxPayments();
  const next = [record, ...current];
  dbState.taxPayments = next;
  emitDataSync('tax');

  addSharedNotification({
    id: `notif-tax-${record.id}`,
    titleId: `Setoran Pajak Tercatat: ${record.referenceNumber}`,
    titleEn: `Tax Payment Recorded: ${record.referenceNumber}`,
    descId: `${formatRupiah(cleanAmount, true)} untuk periode ${period} disetor oleh ${actorName}.`,
    descEn: `${formatRupiah(cleanAmount, true)} for period ${period} remitted by ${actorName}.`,
    timeId: `Baru saja (${formatWibTime(nowIso)})`,
    timeEn: `Just now (${formatWibTime(nowIso)})`,
    unread: true,
    type: 'success',
  });

  return {
    payment: record,
    payments: next,
    endpoint: FINANCIAL_API_ENDPOINTS.TAX_PAYMENTS,
  };
}
