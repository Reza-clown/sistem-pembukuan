import {
  FINANCIAL_API_ENDPOINTS,
  INITIAL_TAX_CONFIG,
  INITIAL_TAX_PAYMENTS,
  TAX_SCHEME_OPTIONS,
} from '../constants/financialData';
import { addSharedNotification } from './transactionService';
import { formatRupiah } from '../utils/currency';
import {
  formatWibTime,
  getCurrentIsoNowWib,
  getCurrentMonthPeriodKey,
} from '../utils/dateFormatter';
import {
  validateTaxConfigForm,
  validateTaxPaymentForm,
} from '../utils/financialValidation';

const TAX_CONFIG_STORAGE_KEY = 'pumpkinut_tax_config_v1';
const TAX_PAYMENTS_STORAGE_KEY = 'pumpkinut_tax_payments_v1';

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors.
  }
}

export function getTaxConfig() {
  const stored = readJsonStorage(TAX_CONFIG_STORAGE_KEY, null);
  if (!stored || typeof stored !== 'object') {
    writeJsonStorage(TAX_CONFIG_STORAGE_KEY, INITIAL_TAX_CONFIG);
    return INITIAL_TAX_CONFIG;
  }
  const merged = { ...INITIAL_TAX_CONFIG, ...stored };
  if (
    merged.authorityId === 'Bapenda Kabupaten Sleman' ||
    merged.authorityEn === 'Sleman Regional Revenue Agency'
  ) {
    const migrated = {
      ...merged,
      outletId: 'OUTLET-001',
      authorityId: INITIAL_TAX_CONFIG.authorityId,
      authorityEn: INITIAL_TAX_CONFIG.authorityEn,
    };
    writeJsonStorage(TAX_CONFIG_STORAGE_KEY, migrated);
    return migrated;
  }
  return merged;
}

export function getTaxPayments() {
  const stored = readJsonStorage(TAX_PAYMENTS_STORAGE_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(TAX_PAYMENTS_STORAGE_KEY, INITIAL_TAX_PAYMENTS);
    return INITIAL_TAX_PAYMENTS;
  }
  let changed = false;
  const migrated = stored.map((payment) => {
    const ref = String(payment.reportingRef || '');
    const notesId = String(payment.notesId || '');
    if (!ref.includes('SLM') && !notesId.includes('Sleman')) return payment;
    changed = true;
    return {
      ...payment,
      reportingRef: ref.replace('SLM', 'BLA'),
      notesId: notesId.replace('Bapenda Sleman', 'Bapenda Blora'),
      notesEn: String(payment.notesEn || '').replace('Sleman Bapenda', 'Blora Bapenda'),
    };
  });
  if (changed) {
    writeJsonStorage(TAX_PAYMENTS_STORAGE_KEY, migrated);
  }
  return migrated;
}

export function getTaxSummary({
  plSummary,
  periodKey = getCurrentMonthPeriodKey(),
  period = 'month',
  isEmptySimulation = false,
} = {}) {
  const config = getTaxConfig();
  const payments = isEmptySimulation ? [] : getTaxPayments();

  if (isEmptySimulation) {
    return {
      endpoint: FINANCIAL_API_ENDPOINTS.TAX_SUMMARY,
      config,
      payments: [],
      periodKey,
      taxableBase: 0,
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

  const taxableBase = Math.max(0, Number(plSummary?.taxBaseAmount ?? plSummary?.netRevenue ?? 0));
  const ratePct = Math.max(0, Number(config.ratePct ?? 10));
  const estimatedTax = Math.round((taxableBase * ratePct) / 100);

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
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const validation = validateTaxConfigForm(payload, payload.lang || 'ID');
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Konfigurasi pajak tidak valid.');
  }

  const current = getTaxConfig();
  const schemeMeta = TAX_SCHEME_OPTIONS.find((s) => s.id === payload.schemeId);
  const nextConfig = {
    ...current,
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
    updatedAt: getCurrentIsoNowWib(),
  };

  writeJsonStorage(TAX_CONFIG_STORAGE_KEY, nextConfig);
  return { config: nextConfig, endpoint: FINANCIAL_API_ENDPOINTS.TAX_SUMMARY };
}

export async function recordTaxPayment(
  payload,
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 220));
  const validation = validateTaxPaymentForm(payload, payload.lang || 'ID');
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data pembayaran pajak belum lengkap.');
  }

  const config = getTaxConfig();
  const nowIso = getCurrentIsoNowWib();
  const cleanAmount = Math.round(Number(payload.amountPaid));
  const period = payload.period || getCurrentMonthPeriodKey();

  const record = {
    id: `TAX-${period.replace('-', '')}-${Date.now().toString().slice(-3)}`,
    outletId: config.outletId || 'OUTLET-001',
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

  const current = getTaxPayments();
  const next = [record, ...current];
  writeJsonStorage(TAX_PAYMENTS_STORAGE_KEY, next);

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
