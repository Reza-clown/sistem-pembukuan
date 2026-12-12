import { getWibDateParts } from './transactionValidation.js';

const MONTHS_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const MONTHS_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function pad2(num) {
  return String(num).padStart(2, '0');
}

function toWibDayStartMs(year, month, day) {
  return Date.parse(`${year}-${pad2(month)}-${pad2(day)}T00:00:00.000+07:00`);
}

function toWibDayEndMs(year, month, day) {
  return Date.parse(`${year}-${pad2(month)}-${pad2(day)}T23:59:59.999+07:00`);
}

function shiftCalendarDays(year, month, day, deltaDays) {
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

export function getDaysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function shiftMonth(year, month, deltaMonths) {
  const utc = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
  };
}

export function getWibTodayYmd(referenceDate = new Date()) {
  const parts = getWibDateParts(referenceDate);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

export function shiftWibYmd(ymd, deltaDays = 0) {
  const parsed = parseYmd(ymd);
  if (!parsed) return ymd;
  const shifted = shiftCalendarDays(parsed.year, parsed.month, parsed.day, deltaDays);
  return `${shifted.year}-${pad2(shifted.month)}-${pad2(shifted.day)}`;
}

export function getMonthBoundsYmd(year, month) {
  const y = Number(year) || 2026;
  const m = Math.max(1, Math.min(12, Number(month) || 1));
  const lastDay = getDaysInMonth(y, m);
  return {
    startDate: `${y}-${pad2(m)}-01`,
    endDate: `${y}-${pad2(m)}-${pad2(lastDay)}`,
  };
}

export function getYearBoundsYmd(year) {
  const y = Number(year) || 2026;
  return {
    startDate: `${y}-01-01`,
    endDate: `${y}-12-31`,
  };
}

function parseYmd(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split('-').map((v) => Number.parseInt(v, 10));
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { year: y, month: m, day: d };
}

export function getPeriodBounds(
  period = 'month',
  customStartDate = '',
  customEndDate = '',
  referenceDate = new Date(),
) {
  const parts = getWibDateParts(referenceDate);
  const year = Number.parseInt(parts.year, 10);
  const month = Number.parseInt(parts.month, 10);
  const day = Number.parseInt(parts.day, 10);

  if (period === 'today') {
    return {
      startMs: toWibDayStartMs(year, month, day),
      endMs: toWibDayEndMs(year, month, day),
      prevStartMs: toWibDayStartMs(
        ...Object.values(shiftCalendarDays(year, month, day, -1)),
      ),
      prevEndMs: toWibDayEndMs(
        ...Object.values(shiftCalendarDays(year, month, day, -1)),
      ),
    };
  }

  if (period === '7d') {
    const start = shiftCalendarDays(year, month, day, -6);
    const prevStart = shiftCalendarDays(year, month, day, -13);
    const prevEnd = shiftCalendarDays(year, month, day, -7);
    return {
      startMs: toWibDayStartMs(start.year, start.month, start.day),
      endMs: toWibDayEndMs(year, month, day),
      prevStartMs: toWibDayStartMs(prevStart.year, prevStart.month, prevStart.day),
      prevEndMs: toWibDayEndMs(prevEnd.year, prevEnd.month, prevEnd.day),
    };
  }

  if (period === '30d') {
    const start = shiftCalendarDays(year, month, day, -29);
    const prevStart = shiftCalendarDays(year, month, day, -59);
    const prevEnd = shiftCalendarDays(year, month, day, -30);
    return {
      startMs: toWibDayStartMs(start.year, start.month, start.day),
      endMs: toWibDayEndMs(year, month, day),
      prevStartMs: toWibDayStartMs(prevStart.year, prevStart.month, prevStart.day),
      prevEndMs: toWibDayEndMs(prevEnd.year, prevEnd.month, prevEnd.day),
    };
  }

  if (period === 'month') {
    const lastDay = getDaysInMonth(year, month);
    const prev = shiftMonth(year, month, -1);
    const prevLastDay = getDaysInMonth(prev.year, prev.month);
    return {
      startMs: toWibDayStartMs(year, month, 1),
      endMs: toWibDayEndMs(year, month, lastDay),
      prevStartMs: toWibDayStartMs(prev.year, prev.month, 1),
      prevEndMs: toWibDayEndMs(prev.year, prev.month, prevLastDay),
    };
  }

  if (period === 'last_month') {
    const target = shiftMonth(year, month, -1);
    const targetLastDay = getDaysInMonth(target.year, target.month);
    const prev = shiftMonth(year, month, -2);
    const prevLastDay = getDaysInMonth(prev.year, prev.month);
    return {
      startMs: toWibDayStartMs(target.year, target.month, 1),
      endMs: toWibDayEndMs(target.year, target.month, targetLastDay),
      prevStartMs: toWibDayStartMs(prev.year, prev.month, 1),
      prevEndMs: toWibDayEndMs(prev.year, prev.month, prevLastDay),
    };
  }

  if (period === 'year') {
    return {
      startMs: toWibDayStartMs(year, 1, 1),
      endMs: toWibDayEndMs(year, 12, 31),
      prevStartMs: toWibDayStartMs(year - 1, 1, 1),
      prevEndMs: toWibDayEndMs(year - 1, 12, 31),
    };
  }

  if (/^(year_)?(\d{4})$/.test(String(period))) {
    const targetYear = Number.parseInt(String(period).replace('year_', ''), 10);
    return {
      startMs: toWibDayStartMs(targetYear, 1, 1),
      endMs: toWibDayEndMs(targetYear, 12, 31),
      prevStartMs: toWibDayStartMs(targetYear - 1, 1, 1),
      prevEndMs: toWibDayEndMs(targetYear - 1, 12, 31),
    };
  }

  if (period === 'all') {
    return {
      startMs: Number.NEGATIVE_INFINITY,
      endMs: Number.POSITIVE_INFINITY,
      prevStartMs: null,
      prevEndMs: null,
    };
  }

  if (period === 'custom') {
    const parsedStart = parseYmd(customStartDate);
    const parsedEnd = parseYmd(customEndDate);

    if (parsedStart && parsedEnd) {
      const sMs = toWibDayStartMs(
        parsedStart.year,
        parsedStart.month,
        parsedStart.day,
      );
      const eMs = toWibDayEndMs(parsedEnd.year, parsedEnd.month, parsedEnd.day);
      const startMs = Math.min(sMs, eMs);
      const endMs = Math.max(sMs, eMs);
      const spanDays = Math.max(1, Math.round((endMs - startMs + 1) / MS_PER_DAY));
      return {
        startMs,
        endMs,
        prevStartMs: startMs - spanDays * MS_PER_DAY,
        prevEndMs: startMs - 1,
      };
    }

    if (parsedStart) {
      return {
        startMs: toWibDayStartMs(
          parsedStart.year,
          parsedStart.month,
          parsedStart.day,
        ),
        endMs: Number.POSITIVE_INFINITY,
        prevStartMs: null,
        prevEndMs: null,
      };
    }

    if (parsedEnd) {
      return {
        startMs: Number.NEGATIVE_INFINITY,
        endMs: toWibDayEndMs(parsedEnd.year, parsedEnd.month, parsedEnd.day),
        prevStartMs: null,
        prevEndMs: null,
      };
    }

    return {
      startMs: Number.NEGATIVE_INFINITY,
      endMs: Number.POSITIVE_INFINITY,
      prevStartMs: null,
      prevEndMs: null,
    };
  }

  return getPeriodBounds('month', '', '', referenceDate);
}

export function formatCompactDateRangeLabel(
  startDateStr = '',
  endDateStr = '',
  lang = 'ID',
) {
  const s = parseYmd(startDateStr);
  const e = parseYmd(endDateStr);
  const monthNames = lang === 'ID' ? MONTHS_SHORT_ID : MONTHS_SHORT_EN;

  if (!s && !e) return '';
  if (s && !e) {
    return `${s.day} ${monthNames[s.month - 1]} ${s.year}`;
  }
  if (!s && e) {
    return `${e.day} ${monthNames[e.month - 1]} ${e.year}`;
  }

  const sKey = `${s.year}-${pad2(s.month)}-${pad2(s.day)}`;
  const eKey = `${e.year}-${pad2(e.month)}-${pad2(e.day)}`;
  const [from, to] = sKey <= eKey ? [s, e] : [e, s];

  if (from.year === to.year && from.month === to.month && from.day === to.day) {
    return `${from.day} ${monthNames[from.month - 1]} ${from.year}`;
  }
  if (
    from.year === to.year &&
    from.month === 1 &&
    from.day === 1 &&
    to.month === 12 &&
    to.day === 31
  ) {
    return `${from.year}`;
  }
  if (
    from.year === to.year &&
    from.month === to.month &&
    from.day === 1 &&
    to.day === getDaysInMonth(from.year, from.month)
  ) {
    return `${monthNames[from.month - 1]} ${from.year}`;
  }
  if (from.year === to.year && from.month === to.month) {
    return `${from.day}–${to.day} ${monthNames[from.month - 1]} ${from.year}`;
  }
  if (from.year === to.year) {
    return `${from.day} ${monthNames[from.month - 1]}–${to.day} ${monthNames[to.month - 1]} ${from.year}`;
  }
  return `${from.day} ${monthNames[from.month - 1]} ${from.year}–${to.day} ${monthNames[to.month - 1]} ${to.year}`;
}

export function resolvePeriodDisplayLabel({
  period = 'all',
  customStartDate = '',
  customEndDate = '',
  lang = 'ID',
  referenceDate = new Date(),
} = {}) {
  const isId = lang === 'ID';
  const monthNames = isId ? MONTHS_SHORT_ID : MONTHS_SHORT_EN;
  const parts = getWibDateParts(referenceDate);
  const currYear = Number.parseInt(parts.year, 10) || 2026;
  const currMonth = Number.parseInt(parts.month, 10) || 1;
  const todayKey = `${currYear}-${pad2(currMonth)}-${pad2(parts.day)}`;

  if (period === 'all') {
    return isId ? 'Semua' : 'All';
  }
  if (period === 'today') {
    return isId ? 'Hari Ini' : 'Today';
  }
  if (period === '7d') {
    return isId ? '7 Hari' : '7 Days';
  }
  if (period === 'month') {
    return `${monthNames[currMonth - 1]} ${currYear}`;
  }
  if (period === 'year') {
    return `${currYear}`;
  }
  if (/^(year_)?(\d{4})$/.test(String(period))) {
    return String(period).replace('year_', '');
  }
  if (period === 'custom') {
    if (customStartDate && customEndDate && customStartDate === customEndDate) {
      if (customStartDate === todayKey) {
        return isId ? 'Hari Ini' : 'Today';
      }
      return formatCompactDateRangeLabel(customStartDate, customEndDate, lang);
    }
    const formatted = formatCompactDateRangeLabel(customStartDate, customEndDate, lang);
    return formatted || (isId ? 'Atur' : 'Custom');
  }
  return isId ? 'Semua' : 'All';
}

export function getPeriodDropdownOptions(lang = 'ID', referenceDate = new Date()) {
  const parts = getWibDateParts(referenceDate);
  const currYear = Number.parseInt(parts.year, 10) || 2026;
  const currMonth = Number.parseInt(parts.month, 10) || 1;
  const monthNames = lang === 'ID' ? MONTHS_SHORT_ID : MONTHS_SHORT_EN;

  if (lang === 'ID') {
    return [
      { id: 'all', label: 'Semua', comparisonLabel: 'seluruh data' },
      { id: 'today', label: 'Hari Ini', comparisonLabel: 'kemarin' },
      { id: 'month', label: `${monthNames[currMonth - 1]} ${currYear}`, comparisonLabel: 'bulan lalu' },
      { id: 'year', label: `${currYear}`, comparisonLabel: 'tahun lalu' },
      { id: 'custom', label: 'Atur', comparisonLabel: 'periode lalu' },
    ];
  }

  return [
    { id: 'all', label: 'All', comparisonLabel: 'all records' },
    { id: 'today', label: 'Today', comparisonLabel: 'yesterday' },
    { id: 'month', label: `${monthNames[currMonth - 1]} ${currYear}`, comparisonLabel: 'last month' },
    { id: 'year', label: `${currYear}`, comparisonLabel: 'last year' },
    { id: 'custom', label: 'Range', comparisonLabel: 'prior period' },
  ];
}

export function resolvePaymentMethodInfo(trx) {
  if (!trx) {
    return {
      filterKey: 'cash',
      labelId: 'Tunai',
      labelEn: 'Cash',
    };
  }
  const methodRaw = String(trx.paymentMethod || '').trim().toLowerCase();
  if (methodRaw === 'qris') {
    return {
      filterKey: 'qris',
      labelId: 'QRIS',
      labelEn: 'QRIS',
    };
  }
  if (methodRaw === 'tunai' || methodRaw === 'cash' || methodRaw === 'tunai (laci kasir)') {
    return {
      filterKey: 'cash',
      labelId: 'Tunai',
      labelEn: 'Cash',
    };
  }
  const paymentLabel = String(trx.paymentLabel || '');
  return {
    filterKey: 'transfer',
    labelId:
      paymentLabel && !/^tunai\s*\(laci kasir\)$/i.test(paymentLabel)
        ? paymentLabel
        : 'Transfer',
    labelEn: paymentLabel || 'Transfer',
  };
}

export function getTransactionTimestampMs(trx) {
  const raw = trx?.transactionDate || trx?.createdAt;
  if (!raw) return 0;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? 0 : ms;
}

export function matchesNonDateFilters(
  trx,
  { searchQuery = '', typeFilter = 'all', paymentFilter = 'all' },
  categoriesMap = {},
) {
  if (!trx) return false;
  if (typeFilter !== 'all' && trx.type !== typeFilter) {
    return false;
  }

  const paymentInfo = resolvePaymentMethodInfo(trx);
  if (paymentFilter !== 'all' && paymentInfo.filterKey !== paymentFilter) {
    return false;
  }

  const q = String(searchQuery || '').trim().toLowerCase();
  if (!q) return true;

  const catObj = categoriesMap[trx.category];
  const haystack = [
    trx.description,
    trx.id,
    trx.receiptNumber,
    trx.customerName,
    trx.sellerName,
    trx.cashierName,
    trx.notes,
    trx.categoryBadgeId,
    trx.categoryBadgeEn,
    catObj?.labelId,
    catObj?.labelEn,
    paymentInfo.labelId,
    paymentInfo.labelEn,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return haystack.includes(q);
}

export function filterTransactions(
  transactions = [],
  {
    searchQuery = '',
    typeFilter = 'all',
    period = 'month',
    customStartDate = '',
    customEndDate = '',
    paymentFilter = 'all',
  },
  categoriesMap = {},
  referenceDate = new Date(),
) {
  const bounds = getPeriodBounds(
    period,
    customStartDate,
    customEndDate,
    referenceDate,
  );

  return transactions.filter((trx) => {
    const ts = getTransactionTimestampMs(trx);
    if (ts < bounds.startMs || ts > bounds.endMs) {
      return false;
    }
    return matchesNonDateFilters(
      trx,
      { searchQuery, typeFilter, paymentFilter },
      categoriesMap,
    );
  });
}

export function sortTransactions(transactions = [], sortBy = 'newest') {
  const list = [...transactions];
  list.sort((a, b) => {
    const timeA = getTransactionTimestampMs(a);
    const timeB = getTransactionTimestampMs(b);
    const amountA = Math.round(Number(a.amount) || 0);
    const amountB = Math.round(Number(b.amount) || 0);

    if (sortBy === 'oldest') {
      if (timeA !== timeB) return timeA - timeB;
      return String(a.id).localeCompare(String(b.id));
    }
    if (sortBy === 'highest') {
      if (amountB !== amountA) return amountB - amountA;
      return timeB - timeA;
    }
    if (sortBy === 'lowest') {
      if (amountA !== amountB) return amountA - amountB;
      return timeB - timeA;
    }
    if (timeB !== timeA) return timeB - timeA;
    return String(b.id).localeCompare(String(a.id));
  });
  return list;
}

function summarizeActiveLedger(items) {
  let totalCount = 0;
  let incomeTotal = 0;
  let expenseTotal = 0;

  for (const trx of items) {
    if (trx.status === 'cancelled' || trx.status === 'draft') continue;
    totalCount += 1;
    const amount = Math.max(0, Math.round(Number(trx.amount) || 0));
    if (trx.type === 'expense') {
      expenseTotal += amount;
    } else {
      incomeTotal += amount;
    }
  }

  return ledgerKpis(totalCount, incomeTotal, expenseTotal);
}

/**
 * The KPI shape TransactionSummaryCards reads. Server totals (RPC or Supabase query) must go
 * through this too, or the cards get undefined fields and show Rp 0.
 */
export function ledgerKpis(totalCount, incomeTotal, expenseTotal, incomeChangePct = null) {
  const netSurplus = incomeTotal - expenseTotal;
  const marginPercent =
    incomeTotal > 0
      ? Number(((netSurplus / incomeTotal) * 100).toFixed(1))
      : 0;

  return {
    totalCount,
    incomeTotal,
    expenseTotal,
    netSurplus,
    marginPercent,
    countChangePct: null,
    incomeChangePct,
    expenseChangePct: null,
  };
}

/** Dashboard RPC kpi (totalIncome, totalTrxCount, ...) -> ledgerKpis shape. */
export function ledgerKpisFromDashboard(k) {
  return ledgerKpis(
    k.totalTrxCount || 0,
    k.totalIncome || 0,
    k.totalExpense || 0,
    k.previous?.incomeChangePercent ?? null,
  );
}

function computeDeltaPercent(currentValue, previousValue) {
  if (!Number.isFinite(previousValue) || previousValue <= 0) {
    return null;
  }
  return Number((((currentValue - previousValue) / previousValue) * 100).toFixed(1));
}

export function calculateTransactionKpis(
  allTransactions = [],
  filters = {},
  categoriesMap = {},
  referenceDate = new Date(),
) {
  const {
    searchQuery = '',
    typeFilter = 'all',
    period = 'month',
    customStartDate = '',
    customEndDate = '',
    paymentFilter = 'all',
  } = filters;

  const bounds = getPeriodBounds(
    period,
    customStartDate,
    customEndDate,
    referenceDate,
  );

  const currentFiltered = allTransactions.filter((trx) => {
    if (trx.status === 'draft') return false;
    const ts = getTransactionTimestampMs(trx);
    if (ts < bounds.startMs || ts > bounds.endMs) return false;
    return matchesNonDateFilters(
      trx,
      { searchQuery, typeFilter, paymentFilter },
      categoriesMap,
    );
  });

  const currentStats = summarizeActiveLedger(currentFiltered);
  const cancelledCount = currentFiltered.filter(
    (trx) => trx.status === 'cancelled',
  ).length;

  let prevStats = null;
  if (bounds.prevStartMs !== null && bounds.prevEndMs !== null) {
    const prevFiltered = allTransactions.filter((trx) => {
      if (trx.status === 'draft') return false;
      const ts = getTransactionTimestampMs(trx);
      if (ts < bounds.prevStartMs || ts > bounds.prevEndMs) return false;
      return matchesNonDateFilters(
        trx,
        { searchQuery, typeFilter, paymentFilter },
        categoriesMap,
      );
    });
    prevStats = summarizeActiveLedger(prevFiltered);
  }

  return {
    ...currentStats,
    cancelledCount,
    totalEntriesInFilter: currentFiltered.length,
    previousStats: prevStats,
    countChangePct: prevStats
      ? computeDeltaPercent(currentStats.totalCount, prevStats.totalCount)
      : null,
    incomeChangePct: prevStats
      ? computeDeltaPercent(currentStats.incomeTotal, prevStats.incomeTotal)
      : null,
    expenseChangePct: prevStats
      ? computeDeltaPercent(currentStats.expenseTotal, prevStats.expenseTotal)
      : null,
  };
}
