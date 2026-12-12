// Run: node --test src/utils/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as XLSX from 'xlsx';
import {
  buildCsvBlob,
  buildExcelSheets,
  buildFinancialExportDataset,
  buildFinancialPdfBlob,
  buildTransactionHistoryCsvBlob,
  buildTransactionHistoryExcelSheets,
  buildTransactionHistoryExportDataset,
  buildTransactionHistoryPdfBlob,
  buildXlsxBlob,
} from '../services/exportService.js';
import {
  calculateTransactionKpis,
  formatCompactDateRangeLabel,
  getMonthBoundsYmd,
  getPeriodBounds,
  getPeriodDropdownOptions,
  getYearBoundsYmd,
  ledgerKpis,
  ledgerKpisFromDashboard,
  resolvePeriodDisplayLabel,
  shiftWibYmd,
} from './transactionFilters.js';
import { getFinancialPeriodOptions } from './profitLossCalculator.js';

// Every field TransactionSummaryCards reads. A missing one shows as "Rp 0" (the 7f6dc36 regression).
const CARD_FIELDS = [
  'totalCount', 'incomeTotal', 'expenseTotal', 'netSurplus', 'marginPercent',
  'countChangePct', 'incomeChangePct', 'expenseChangePct',
];

test('server KPIs from the dashboard RPC have every field the cards read', () => {
  const kpis = ledgerKpisFromDashboard({
    totalTrxCount: 14, totalIncome: 450000, totalExpense: 120000, previous: { incomeChangePercent: 12.5 },
  });
  for (const field of CARD_FIELDS) assert.ok(field in kpis, `missing ${field}`);
  assert.deepEqual(kpis, {
    totalCount: 14, incomeTotal: 450000, expenseTotal: 120000, netSurplus: 330000, marginPercent: 73.3,
    countChangePct: null, incomeChangePct: 12.5, expenseChangePct: null,
  });
});

test('ledgerKpis gives the same shape as the client-side calculation', () => {
  const client = calculateTransactionKpis([], { period: 'all' });
  for (const field of CARD_FIELDS) assert.ok(field in client, `client missing ${field}`);
  assert.equal(ledgerKpis(0, 0, 0).marginPercent, 0);
  assert.equal(ledgerKpis(1, 100, 150).netSurplus, -50);
});

test('period filter options are unified to 5 concise modes', () => {
  const ref = new Date('2026-12-10T10:00:00+07:00');
  const txOpts = getPeriodDropdownOptions('ID', ref);
  const finOpts = getFinancialPeriodOptions('ID', ref);

  const expected = [
    ['all', 'Semua'],
    ['today', 'Hari Ini'],
    ['month', 'Des 2026'],
    ['year', '2026'],
    ['custom', 'Atur'],
  ];

  assert.deepEqual(txOpts.map((o) => [o.id, o.label]), expected);
  assert.deepEqual(finOpts.map((o) => [o.id, o.label]), expected);
});

test('formatCompactDateRangeLabel formats full months, full years, and partial WIB ranges concisely', () => {
  assert.equal(formatCompactDateRangeLabel('2026-12-01', '2026-12-31', 'ID'), 'Des 2026');
  assert.equal(formatCompactDateRangeLabel('2026-11-01', '2026-11-30', 'ID'), 'Nov 2026');
  assert.equal(formatCompactDateRangeLabel('2026-01-01', '2026-12-31', 'ID'), '2026');
  assert.equal(formatCompactDateRangeLabel('2025-01-01', '2025-12-31', 'ID'), '2025');
  assert.equal(formatCompactDateRangeLabel('2026-12-01', '2026-12-10', 'ID'), '1–10 Des 2026');
  assert.equal(formatCompactDateRangeLabel('2026-12-10', '2026-12-10', 'ID'), '10 Des 2026');
  assert.equal(formatCompactDateRangeLabel('2026-11-25', '2026-12-10', 'ID'), '25 Nov–10 Des 2026');
  assert.equal(formatCompactDateRangeLabel('2025-12-25', '2026-01-05', 'ID'), '25 Des 2025–5 Jan 2026');
});

test('resolvePeriodDisplayLabel and WIB period helpers return exact labels and bounds', () => {
  const ref = new Date('2026-12-10T10:00:00+07:00');
  assert.equal(resolvePeriodDisplayLabel({ period: 'all', lang: 'ID', referenceDate: ref }), 'Semua');
  assert.equal(resolvePeriodDisplayLabel({ period: 'today', lang: 'ID', referenceDate: ref }), 'Hari Ini');
  assert.equal(resolvePeriodDisplayLabel({ period: 'month', lang: 'ID', referenceDate: ref }), 'Des 2026');
  assert.equal(resolvePeriodDisplayLabel({ period: 'year', lang: 'ID', referenceDate: ref }), '2026');
  assert.equal(
    resolvePeriodDisplayLabel({
      period: 'custom',
      customStartDate: '2026-12-10',
      customEndDate: '2026-12-10',
      lang: 'ID',
      referenceDate: ref,
    }),
    'Hari Ini',
  );
  assert.equal(
    resolvePeriodDisplayLabel({
      period: 'custom',
      customStartDate: '2026-12-08',
      customEndDate: '2026-12-08',
      lang: 'ID',
      referenceDate: ref,
    }),
    '8 Des 2026',
  );
  assert.equal(
    resolvePeriodDisplayLabel({
      period: 'custom',
      customStartDate: '2026-11-01',
      customEndDate: '2026-11-30',
      lang: 'ID',
      referenceDate: ref,
    }),
    'Nov 2026',
  );
  assert.equal(
    resolvePeriodDisplayLabel({
      period: 'custom',
      customStartDate: '2025-01-01',
      customEndDate: '2025-12-31',
      lang: 'ID',
      referenceDate: ref,
    }),
    '2025',
  );

  assert.deepEqual(getMonthBoundsYmd(2024, 2), { startDate: '2024-02-01', endDate: '2024-02-29' });
  assert.deepEqual(getYearBoundsYmd(2025), { startDate: '2025-01-01', endDate: '2025-12-31' });
  assert.equal(shiftWibYmd('2026-12-01', -1), '2026-11-30');

  const novBounds = getPeriodBounds('custom', '2026-11-01', '2026-11-30', ref);
  assert.equal(novBounds.startMs, new Date('2026-11-01T00:00:00.000+07:00').getTime());
  assert.equal(novBounds.endMs, new Date('2026-11-30T23:59:59.999+07:00').getTime());

  const year2025Bounds = getPeriodBounds('2025', '', '', ref);
  assert.equal(year2025Bounds.startMs, new Date('2025-01-01T00:00:00.000+07:00').getTime());
  assert.equal(year2025Bounds.endMs, new Date('2025-12-31T23:59:59.999+07:00').getTime());
});

const SAMPLE_ACCOUNTS = [
  {
    id: 'EXP-1',
    nameId: 'Kemasan',
    nameEn: 'Packaging',
    accountType: 'expense',
    categoryGroup: 'expense',
    categoryLabelId: 'Pengeluaran',
    categoryLabelEn: 'Expense',
    amount: 15886800,
    frequencyCount: 44,
  },
  {
    id: 'INC-1',
    nameId: 'Penjualan Produk',
    nameEn: 'Product Sales',
    accountType: 'income',
    categoryGroup: 'income',
    categoryLabelId: 'Pemasukan',
    categoryLabelEn: 'Income',
    amount: 176334900,
    frequencyCount: 4000,
  },
  {
    id: 'EXP-2',
    nameId: 'Bahan Baku',
    nameEn: 'Raw Materials',
    accountType: 'expense',
    categoryGroup: 'expense',
    categoryLabelId: 'Pengeluaran',
    categoryLabelEn: 'Expense',
    amount: 46915700,
    frequencyCount: 110,
  },
];

const SAMPLE_PRODUCTS = [
  {
    id: 'P-1',
    name: 'Abon Pumpkin',
    stock: 71,
    hpp: 10000,
    sellingPrice: 16000,
    isActive: true,
    trackStock: true,
  },
  {
    id: 'P-2',
    name: 'Keripik Pumpkin',
    stock: 50,
    hpp: 11900,
    sellingPrice: 16440,
    isActive: true,
    trackStock: true,
  },
  {
    id: 'P-3',
    name: 'Arsip Lama',
    stock: 99,
    hpp: 5000,
    sellingPrice: 9000,
    isActive: false,
    trackStock: true,
  },
];

test('buildFinancialExportDataset builds uniform metrics and sorts ledger', () => {
  const dataset = buildFinancialExportDataset({
    outletName: 'PumpkinutFood',
    periodLabel: 'Semua',
    accounts: SAMPLE_ACCOUNTS,
    summary: {
      netRevenue: 176334900,
      totalOpex: 62802500,
      completedOrdersCount: 4000,
    },
    products: SAMPLE_PRODUCTS,
    generatedAt: new Date('2026-12-11T09:00:00+07:00'),
    lang: 'ID',
  });

  assert.equal(dataset.summary.totalRevenue, 176334900);
  assert.equal(dataset.summary.totalExpense, 62802500);
  assert.equal(dataset.summary.profit, 113532400);
  assert.equal(dataset.ledgerRows[0].name, 'Penjualan Produk');
  assert.equal(dataset.ledgerRows[1].name, 'Bahan Baku');
  assert.equal(dataset.ledgerRows[2].name, 'Kemasan');
  assert.equal(dataset.inventory.totalStock, 121);
  assert.equal(dataset.inventory.activeProductsCount, 2);
  assert.equal(dataset.inventory.totalCostValue, 1305000);
  assert.equal(dataset.inventory.totalSellingValue, 1958000);
});

test('Excel .xlsx export produces 2 styled sheets with native numeric types and widths', async () => {
  const dataset = buildFinancialExportDataset({
    outletName: 'PumpkinutFood',
    periodLabel: 'Bulan Ini',
    accounts: SAMPLE_ACCOUNTS,
    products: SAMPLE_PRODUCTS,
    generatedAt: new Date('2026-12-11T09:00:00+07:00'),
    lang: 'ID',
  });

  const sheets = buildExcelSheets(dataset, 'ID');
  const blob = buildXlsxBlob(sheets);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const wb = XLSX.read(bytes, { type: 'array', cellStyles: true });

  assert.deepEqual(wb.SheetNames, ['Laporan Keuangan', 'Posisi Stok']);

  const sheet1 = wb.Sheets['Laporan Keuangan'];
  const sheet2 = wb.Sheets['Posisi Stok'];
  assert.ok(Array.isArray(sheet1['!cols']) && sheet1['!cols'].length >= 4);
  assert.ok(Array.isArray(sheet2['!cols']) && sheet2['!cols'].length >= 6);

  const s1Rows = XLSX.utils.sheet_to_json(sheet1, { header: 1 });
  const totalPendapatanRow = s1Rows.find((r) => r[0] === 'Total Pendapatan');
  const marginRow = s1Rows.find((r) => r[0] === 'Margin Profit (%)');
  assert.equal(totalPendapatanRow[1], 176334900);
  assert.equal(typeof totalPendapatanRow[1], 'number');
  assert.ok(Math.abs(marginRow[1] - 0.644) < 0.001);

  const s2Rows = XLSX.utils.sheet_to_json(sheet2, { header: 1 });
  const stockSummaryRow = s2Rows.find((r) => r[0] === 'Total Stok (Unit)');
  assert.equal(stockSummaryRow[1], 121);
  assert.equal(typeof stockSummaryRow[1], 'number');
  const s2Text = JSON.stringify(s2Rows);
  assert.ok(!s2Text.includes('Rp 121'));
});

test('PDF export renders 1-page vector layout without raw pipe/dash artifacts', async () => {
  const dataset = buildFinancialExportDataset({
    outletName: 'PumpkinutFood',
    periodLabel: 'Semua',
    accounts: SAMPLE_ACCOUNTS,
    products: SAMPLE_PRODUCTS,
    generatedAt: new Date('2026-12-11T09:00:00+07:00'),
    lang: 'ID',
  });

  const blob = buildFinancialPdfBlob(dataset, 'ID');
  const pdfText = Buffer.from(await blob.arrayBuffer()).toString('latin1');

  assert.ok(pdfText.startsWith('%PDF-1.4'));
  for (const required of [
    'PumpkinutFood',
    'Laporan Keuangan',
    'Total Pendapatan',
    'Pengeluaran',
    'Profit',
    '121 unit',
    'Halaman 1 dari 1',
  ]) {
    assert.ok(pdfText.includes(required), `Missing PDF text: ${required}`);
  }
  for (const forbidden of [
    '---',
    'Laporan_Keuangan',
    'Kontribusi',
    'Laba Kotor',
    'Arus Kas',
    'Shopee',
  ]) {
    assert.ok(!pdfText.includes(forbidden), `Forbidden PDF text: ${forbidden}`);
  }
});

test('CSV export includes UTF-8 BOM, clean numeric tables, and no raw borders', async () => {
  const dataset = buildFinancialExportDataset({
    outletName: 'PumpkinutFood',
    periodLabel: 'Semua',
    accounts: SAMPLE_ACCOUNTS,
    products: SAMPLE_PRODUCTS,
    generatedAt: new Date('2026-12-11T09:00:00+07:00'),
    lang: 'ID',
  });

  const blob = buildCsvBlob(dataset, 'ID');
  const buf = new Uint8Array(await blob.arrayBuffer());
  assert.equal(buf[0], 0xef);
  assert.equal(buf[1], 0xbb);
  assert.equal(buf[2], 0xbf);

  const text = Buffer.from(buf).toString('utf8');
  assert.ok(text.includes('Ringkasan Keuangan'));
  assert.ok(text.includes('Total Pendapatan,176334900'));
  assert.ok(text.includes('Total Stok,121,unit (2 produk aktif)'));
  assert.ok(!text.includes('Rp 121'));
  assert.ok(!text.includes('---'));
  assert.ok(!text.includes('|'));
  assert.ok(!text.includes('Kontribusi'));
});

const SAMPLE_TRANSACTIONS = [
  {
    id: 'TRX-101',
    type: 'expense',
    status: 'completed',
    category: 'Pengeluaran Seller',
    sellerId: 'SELLER-1',
    sellerName: 'Bahan Baku',
    paymentMethod: 'Transfer',
    receiptNumber: 'NOTA-BB-01',
    description: 'Beli Tepung Labu',
    notes: 'Tepung 25kg Nota #101',
    finalAmount: 1250000,
    transactionDate: '2026-12-10T04:00:00Z',
  },
  {
    id: 'TRX-102',
    type: 'expense',
    status: 'completed',
    category: 'Pengeluaran Seller',
    sellerId: 'SELLER-2',
    sellerName: 'Kemasan',
    paymentMethod: 'Tunai',
    receiptNumber: 'NOTA-KM-02',
    description: 'Beli Pouch Standing',
    notes: 'Pouch 500 pcs',
    finalAmount: 450000,
    transactionDate: '2026-12-09T04:00:00Z',
  },
  {
    id: 'TRX-103',
    type: 'income',
    status: 'completed',
    category: 'Penjualan Produk',
    paymentMethod: 'QRIS',
    receiptNumber: 'INV-9001',
    description: 'Penjualan Kasir',
    finalAmount: 350000,
    transactionDate: '2026-12-10T05:00:00Z',
  },
  {
    id: 'TRX-DRAFT',
    type: 'expense',
    status: 'draft',
    category: 'Pengeluaran Seller',
    sellerId: 'SELLER-1',
    sellerName: 'Bahan Baku',
    paymentMethod: 'Tunai',
    receiptNumber: 'DRAFT-01',
    description: 'Draft Tidak Dihitung',
    finalAmount: 9999999,
    transactionDate: '2026-12-10T06:00:00Z',
  },
];

test('expense category export hides misleading Profit and stock when disabled', async () => {
  const dataset = buildFinancialExportDataset({
    outletName: 'PumpkinutFood',
    periodLabel: 'Bulan Ini',
    accounts: SAMPLE_ACCOUNTS,
    products: SAMPLE_PRODUCTS,
    transactions: SAMPLE_TRANSACTIONS,
    categoryType: 'expense',
    accountId: 'all',
    includeInventory: false,
    generatedAt: new Date('2026-12-11T09:00:00+07:00'),
    lang: 'ID',
  });

  assert.equal(dataset.scopeMode, 'expense');
  assert.equal(dataset.categoryLabel, 'Pengeluaran Seller (Semua Seller)');
  assert.equal(dataset.categorySlug, 'Pengeluaran-Seller');
  assert.equal(dataset.ledgerRows.length, 2);
  assert.equal(dataset.transactionRows.length, 2);
  assert.equal(dataset.includeInventory, false);

  const sheets = buildExcelSheets(dataset, 'ID');
  assert.deepEqual(
    sheets.map((s) => s.name),
    ['Laporan Keuangan', 'Rincian Transaksi'],
  );

  const pdfText = Buffer.from(
    await buildFinancialPdfBlob(dataset, 'ID').arrayBuffer(),
  ).toString('latin1');
  assert.ok(pdfText.includes('Total Pengeluaran'));
  assert.ok(pdfText.includes('Kategori: Pengeluaran Seller \\(Semua Seller\\)'));
  assert.ok(pdfText.includes('Rincian Pengeluaran Seller'));
  assert.ok(pdfText.includes('Tepung 25kg Nota #101'));
  assert.ok(!pdfText.includes('Margin Profit'));
  assert.ok(!pdfText.includes('Total Pendapatan'));
  assert.ok(!pdfText.includes('Posisi Stok (Realtime)'));
});

test('specific seller expense export includes Rincian Transaksi sheet, PDF rows, and CSV rows', async () => {
  const dataset = buildFinancialExportDataset({
    outletName: 'PumpkinutFood',
    periodLabel: '7 Hari',
    accounts: SAMPLE_ACCOUNTS,
    products: SAMPLE_PRODUCTS,
    transactions: SAMPLE_TRANSACTIONS,
    categoryType: 'expense',
    accountId: 'EXP-2',
    includeInventory: false,
    generatedAt: new Date('2026-12-11T09:00:00+07:00'),
    lang: 'ID',
  });

  assert.equal(dataset.isSpecificAccount, true);
  assert.equal(dataset.categoryLabel, 'Bahan Baku');
  assert.equal(dataset.transactionRows.length, 1);
  assert.equal(dataset.transactionRows[0].paymentMethod, 'Transfer');
  assert.equal(dataset.transactionRows[0].note, 'Tepung 25kg Nota #101');
  assert.equal(dataset.transactionRows[0].signedAmount, -1250000);

  const wb = XLSX.read(
    new Uint8Array(await buildXlsxBlob(buildExcelSheets(dataset, 'ID')).arrayBuffer()),
    { type: 'array' },
  );
  assert.deepEqual(wb.SheetNames, ['Laporan Keuangan', 'Rincian Transaksi']);
  const trxSheetRows = XLSX.utils.sheet_to_json(wb.Sheets['Rincian Transaksi'], {
    header: 1,
  });
  const matchedTrxRow = trxSheetRows.find((r) => String(r[3] || '').includes('Tepung 25kg'));
  assert.ok(matchedTrxRow);
  assert.equal(matchedTrxRow[1], 'Bahan Baku');
  assert.equal(matchedTrxRow[2], 'Transfer');
  assert.equal(matchedTrxRow[4], -1250000);

  const pdfText = Buffer.from(
    await buildFinancialPdfBlob(dataset, 'ID').arrayBuffer(),
  ).toString('latin1');
  assert.ok(pdfText.includes('Kategori: Bahan Baku'));
  assert.ok(pdfText.includes('Rincian Pengeluaran Seller \\(Bahan Baku\\)'));
  assert.ok(pdfText.includes('Tepung 25kg Nota #101'));
  assert.ok(!pdfText.includes('DRAFT-01'));
  assert.ok(!pdfText.includes('Pouch 500 pcs'));

  const csvText = Buffer.from(await buildCsvBlob(dataset, 'ID').arrayBuffer()).toString('utf8');
  assert.ok(csvText.includes('Rincian Pengeluaran Seller'));
  assert.ok(csvText.includes('Tepung 25kg Nota #101'));
  assert.ok(!csvText.includes('DRAFT-01'));
});

test('income category export omits expense Rp 0 and includes only income metrics', async () => {
  const dataset = buildFinancialExportDataset({
    outletName: 'PumpkinutFood',
    periodLabel: 'Hari Ini',
    accounts: SAMPLE_ACCOUNTS,
    products: SAMPLE_PRODUCTS,
    categoryType: 'income',
    accountId: 'all',
    includeInventory: false,
    generatedAt: new Date('2026-12-11T09:00:00+07:00'),
    lang: 'ID',
  });

  const csvText = Buffer.from(await buildCsvBlob(dataset, 'ID').arrayBuffer()).toString('utf8');
  assert.ok(csvText.includes('Kategori,Pemasukan (Semua Pos)'));
  assert.ok(csvText.includes('Total Pendapatan,176334900'));
  assert.ok(!csvText.includes('Pengeluaran,0'));
  assert.ok(!csvText.includes('Profit,'));
});

test('buildTransactionHistoryExportDataset filters completed only and builds PDF/Excel/CSV uniformly', async () => {
  const sampleTransactions = [
    {
      id: 'trx-1',
      receiptNumber: 'INV-001',
      transactionDate: '2026-12-11T03:00:00.000Z',
      type: 'income',
      status: 'completed',
      amount: 120000,
      customerId: 'cust-1',
      paymentMethod: 'QRIS',
      salesChannel: 'WhatsApp',
      notes: 'Paket Kue, "Spesial"',
    },
    {
      id: 'trx-2',
      receiptNumber: 'EXP-001',
      transactionDate: '2026-12-11T04:00:00.000Z',
      type: 'expense',
      status: 'completed',
      amount: 45000,
      sellerId: 'sel-1',
      paymentMethod: 'Tunai',
      notes: 'Belanja tepung',
    },
    {
      id: 'trx-3',
      receiptNumber: 'INV-002',
      transactionDate: '2026-12-11T05:00:00.000Z',
      type: 'income',
      status: 'completed',
      amount: 80000,
      customerName: 'Pelanggan Umum',
      paymentMethod: 'Transfer Bank BCA',
      salesChannel: 'Toko Fisik',
      notes: 'Order langsung',
    },
    {
      id: 'trx-draft',
      receiptNumber: 'DRF-001',
      transactionDate: '2026-12-11T05:30:00.000Z',
      type: 'income',
      status: 'draft',
      amount: 999000,
    },
    {
      id: 'trx-void',
      receiptNumber: 'INV-VOID',
      transactionDate: '2026-12-11T05:45:00.000Z',
      type: 'income',
      status: 'cancelled',
      amount: 500000,
    },
  ];

  const dataset = buildTransactionHistoryExportDataset({
    outletName: 'PumpkinutFood',
    periodLabel: 'Hari Ini',
    categoryType: 'all',
    paymentFilter: 'all',
    transactions: sampleTransactions,
    customerMap: { 'cust-1': { id: 'cust-1', name: 'Ibu Sari' } },
    sellerMap: { 'sel-1': { id: 'sel-1', name: 'Toko Gandum' } },
  });

  assert.equal(dataset.summary.totalCount, 3);
  assert.equal(dataset.summary.incomeTotal, 120000 + 80000);
  assert.equal(dataset.summary.expenseTotal, 45000);
  assert.equal(dataset.summary.netAmount, 155000);
  assert.equal(dataset.rows[0].partyName, 'Ibu Sari');
  assert.equal(dataset.rows[0].categoryName, 'Penjualan Produk');
  assert.equal(dataset.rows[1].partyName, 'Toko Gandum');
  assert.equal(dataset.rows[1].categoryName, 'Pengeluaran Seller');

  // Payment breakdown across Tunai, QRIS, Transfer
  const byPay = Object.fromEntries(dataset.paymentSummary.map((p) => [p.id, p]));
  assert.equal(byPay.qris.count, 1);
  assert.equal(byPay.qris.displayTotal, 120000);
  assert.equal(byPay.cash.count, 1);
  assert.equal(byPay.cash.displayTotal, -45000);
  assert.equal(byPay.transfer.count, 1);
  assert.equal(byPay.transfer.displayTotal, 80000);

  // Excel 2-sheet workbook validation
  const sheets = buildTransactionHistoryExcelSheets(dataset, 'ID');
  assert.equal(sheets.length, 2);
  assert.deepEqual(
    sheets.map((s) => s.name),
    ['Ringkasan', 'Riwayat Transaksi'],
  );
  const xlsxBlob = buildXlsxBlob(sheets);
  const wb = XLSX.read(new Uint8Array(await xlsxBlob.arrayBuffer()), {
    type: 'array',
    cellStyles: true,
  });
  assert.deepEqual(wb.SheetNames, ['Ringkasan', 'Riwayat Transaksi']);
  const ringkasanRows = XLSX.utils.sheet_to_json(wb.Sheets.Ringkasan, { header: 1 });
  const ringkasanText = JSON.stringify(ringkasanRows);
  assert.ok(ringkasanText.includes('Total Pendapatan'));
  assert.ok(ringkasanText.includes('Total Pengeluaran'));
  assert.ok(!ringkasanText.includes('Pemasukan'));
  assert.ok(!ringkasanText.includes('Profit'));

  const historySheet = wb.Sheets['Riwayat Transaksi'];
  assert.equal(historySheet.B2.v, 'INV-001');
  assert.equal(typeof historySheet.H2.v, 'number');
  assert.equal(historySheet.H2.v, 120000);
  assert.equal(historySheet.H3.v, -45000);
  assert.ok(Array.isArray(historySheet['!cols']) && historySheet['!cols'].length === 8);

  // CSV UTF-8 BOM & RFC4180 quoting validation
  const csvBytes = new Uint8Array(await buildTransactionHistoryCsvBlob(dataset, 'ID').arrayBuffer());
  assert.deepEqual(Array.from(csvBytes.slice(0, 3)), [0xef, 0xbb, 0xbf]);
  const csvText = new TextDecoder().decode(csvBytes);
  assert.ok(csvText.includes('Tanggal & Jam,No. Nota,Kategori,Pelanggan / Seller,Pembayaran,Channel,Catatan,Nominal (Rp)'));
  assert.ok(csvText.includes('"Paket Kue, ""Spesial"""'));
  assert.ok(!csvText.includes('DRF-001'));
  assert.ok(!csvText.includes('INV-VOID'));

  // Multi-page PDF A4 Landscape validation (35 rows forces >= 2 pages)
  const manyRows = Array.from({ length: 35 }, (_, idx) => ({
    id: `trx-m-${idx}`,
    receiptNumber: `INV-${String(idx + 1).padStart(3, '0')}`,
    transactionDate: '2026-12-11T03:00:00.000Z',
    type: 'income',
    status: 'completed',
    amount: 25000,
    paymentMethod: 'QRIS',
    salesChannel: 'Toko Fisik',
    customerName: 'Pelanggan Umum',
  }));
  const largeDataset = buildTransactionHistoryExportDataset({
    periodLabel: 'Bulan Ini',
    categoryType: 'income',
    paymentFilter: 'qris',
    transactions: manyRows,
  });
  const pdfText = await buildTransactionHistoryPdfBlob(largeDataset, 'ID').text();
  assert.ok(pdfText.includes('/MediaBox [0 0 842 595]'));
  assert.ok(pdfText.includes('Halaman 1 dari 2'));
  assert.ok(pdfText.includes('Halaman 2 dari 2'));
  assert.equal((pdfText.match(/No\. Nota/g) || []).length >= 2, true);
  assert.ok(!pdfText.includes('---'));
  assert.ok(!pdfText.includes('Shopee'));
  assert.ok(!pdfText.includes('Laba Kotor'));
  assert.ok(!pdfText.includes('Arus Kas'));
  assert.ok(!pdfText.includes('Kontribusi'));
});
