import { INITIAL_CASH_FLOW_BASELINE } from '../constants/financialData';

export function calculateCashFlowStatement({
  plSummary,
  transactions = [],
  goodsReceipts = [],
  cashRegisterSummary = null,
  taxPaidInPeriod = null,
  periodScale = 1,
  isEmptySimulation = false,
}) {
  if (isEmptySimulation) {
    return {
      openingCashBalance: 0,
      operating: {
        salesCashReceived: 0,
        rawMaterialPayments: 0,
        payrollPayments: 0,
        opexPayments: 0,
        taxPaymentsOutflow: 0,
        netOperatingCashFlow: 0,
      },
      investing: {
        equipmentPurchases: 0,
        outletRenovation: 0,
        netInvestingCashFlow: 0,
      },
      financing: {
        ownerCapitalInjection: 0,
        loanRepayment: 0,
        ownerDrawings: 0,
        netFinancingCashFlow: 0,
      },
      totalCashInflow: 0,
      totalCashOutflow: 0,
      netCashChange: 0,
      closingCashBalance: 0,
      channels: {
        physicalDrawerCash: 0,
        bankBca: 0,
        bankMandiri: 0,
        qrisSettlement: 0,
      },
      weeklyTrend: [],
      accrualVsCashDiff: 0,
    };
  }

  let liveCashIncome = 0;
  let liveNonCashIncome = 0;
  let liveCashExpense = 0;
  let liveNonCashExpense = 0;

  for (const trx of transactions) {
    if (trx.isDemoSeed || trx.status === 'cancelled') continue;
    const amt = Math.max(0, Math.round(Number(trx.amount) || 0));
    if (trx.type === 'income') {
      if (trx.paymentMethod === 'cash') liveCashIncome += amt;
      else liveNonCashIncome += amt;
    } else {
      if (trx.paymentMethod === 'cash') liveCashExpense += amt;
      else liveNonCashExpense += amt;
    }
  }

  const openingCashBalance = Math.round(INITIAL_CASH_FLOW_BASELINE.openingCashBalance);

  const salesCashReceived =
    Math.round(INITIAL_CASH_FLOW_BASELINE.operating.salesCashReceived * periodScale) +
    liveCashIncome +
    liveNonCashIncome;

  const liveGoodsReceiptOutflow = (goodsReceipts || []).reduce(
    (sum, grn) =>
      grn.isDemoSeed
        ? sum
        : sum + Math.max(0, Math.round(Number(grn.totalAmount) || 0)),
    0,
  );

  const rawMaterialPayments =
    Math.round(INITIAL_CASH_FLOW_BASELINE.operating.rawMaterialPayments * periodScale) +
    Math.round((liveCashExpense + liveNonCashExpense) * 0.6) +
    liveGoodsReceiptOutflow;

  const payrollPayments = Math.round(
    INITIAL_CASH_FLOW_BASELINE.operating.payrollPayments * periodScale,
  );
  const opexPayments =
    Math.round(INITIAL_CASH_FLOW_BASELINE.operating.opexPayments * periodScale) +
    Math.round((liveCashExpense + liveNonCashExpense) * 0.4);

  const taxPaymentsOutflow =
    taxPaidInPeriod !== null && taxPaidInPeriod !== undefined
      ? Math.round(Number(taxPaidInPeriod) || 0)
      : Math.round(INITIAL_CASH_FLOW_BASELINE.operating.taxPaymentsOutflow * periodScale);

  const netOperatingCashFlow =
    salesCashReceived -
    rawMaterialPayments -
    payrollPayments -
    opexPayments -
    taxPaymentsOutflow;

  const equipmentPurchases = Math.round(
    INITIAL_CASH_FLOW_BASELINE.investing.equipmentPurchases * periodScale,
  );
  const outletRenovation = Math.round(
    INITIAL_CASH_FLOW_BASELINE.investing.outletRenovation * periodScale,
  );
  const netInvestingCashFlow = -(equipmentPurchases + outletRenovation);

  const ownerCapitalInjection = Math.round(
    INITIAL_CASH_FLOW_BASELINE.financing.ownerCapitalInjection * periodScale,
  );
  const loanRepayment = Math.round(
    INITIAL_CASH_FLOW_BASELINE.financing.loanRepayment * periodScale,
  );
  const ownerDrawings = Math.round(
    INITIAL_CASH_FLOW_BASELINE.financing.ownerDrawings * periodScale,
  );
  const netFinancingCashFlow =
    ownerCapitalInjection - loanRepayment - ownerDrawings;

  const totalCashInflow = salesCashReceived + ownerCapitalInjection;
  const totalCashOutflow =
    rawMaterialPayments +
    payrollPayments +
    opexPayments +
    taxPaymentsOutflow +
    equipmentPurchases +
    outletRenovation +
    loanRepayment +
    ownerDrawings;

  const netCashChange = totalCashInflow - totalCashOutflow;
  const closingCashBalance = openingCashBalance + netCashChange;

  const physicalDrawerCash =
    cashRegisterSummary?.isShiftOpened &&
    cashRegisterSummary?.physicalCashBalance !== null
      ? cashRegisterSummary.physicalCashBalance
      : 4820000;

  const remainingLiquid = Math.max(0, closingCashBalance - physicalDrawerCash);
  const baseChannelSum =
    INITIAL_CASH_FLOW_BASELINE.channelBalances.bankBca +
    INITIAL_CASH_FLOW_BASELINE.channelBalances.bankMandiri +
    INITIAL_CASH_FLOW_BASELINE.channelBalances.qrisSettlement;

  const bankBca = Math.round(
    remainingLiquid *
      (INITIAL_CASH_FLOW_BASELINE.channelBalances.bankBca / baseChannelSum),
  );
  const bankMandiri = Math.round(
    remainingLiquid *
      (INITIAL_CASH_FLOW_BASELINE.channelBalances.bankMandiri / baseChannelSum),
  );
  const qrisSettlement = Math.max(0, remainingLiquid - bankBca - bankMandiri);

  const weeklyTrend = [
    {
      labelId: 'Pekan 1',
      labelEn: 'Week 1',
      inflow: Math.round(totalCashInflow * 0.22),
      outflow: Math.round(totalCashOutflow * 0.24),
    },
    {
      labelId: 'Pekan 2',
      labelEn: 'Week 2',
      inflow: Math.round(totalCashInflow * 0.27),
      outflow: Math.round(totalCashOutflow * 0.23),
    },
    {
      labelId: 'Pekan 3',
      labelEn: 'Week 3',
      inflow: Math.round(totalCashInflow * 0.26),
      outflow: Math.round(totalCashOutflow * 0.28),
    },
    {
      labelId: 'Pekan 4',
      labelEn: 'Week 4',
      inflow: totalCashInflow - Math.round(totalCashInflow * 0.75),
      outflow: totalCashOutflow - Math.round(totalCashOutflow * 0.75),
    },
  ];

  const netProfitAfterTax = plSummary?.netProfitAfterTax ?? 55595000;

  return {
    openingCashBalance,
    operating: {
      salesCashReceived,
      rawMaterialPayments,
      payrollPayments,
      opexPayments,
      taxPaymentsOutflow,
      netOperatingCashFlow,
    },
    investing: {
      equipmentPurchases,
      outletRenovation,
      netInvestingCashFlow,
    },
    financing: {
      ownerCapitalInjection,
      loanRepayment,
      ownerDrawings,
      netFinancingCashFlow,
    },
    totalCashInflow,
    totalCashOutflow,
    netCashChange,
    closingCashBalance,
    channels: {
      physicalDrawerCash,
      bankBca,
      bankMandiri,
      qrisSettlement,
    },
    weeklyTrend,
    accrualVsCashDiff: closingCashBalance - netProfitAfterTax,
  };
}
