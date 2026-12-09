// Run: node --test src/utils/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateTransactionKpis, ledgerKpis, ledgerKpisFromDashboard } from './transactionFilters.js';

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
