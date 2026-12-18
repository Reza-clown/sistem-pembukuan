import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProductLookup,
  calculateGrossMargin,
  calculateProductProfit,
  calculateTransactionProductProfit,
} from './inventoryCalculations.js';

test('calculateProductProfit returns sellingPrice minus hpp', () => {
  assert.equal(calculateProductProfit(18500, 15000), 3500);
  assert.equal(calculateProductProfit(10000, 12000), -2000);
  assert.equal(calculateProductProfit(18500, 0), 18500);
  assert.equal(calculateGrossMargin(20000, 15000), 25);
});

test('calculateTransactionProductProfit computes profit from multi-item POS lines and syncs catalog HPP', () => {
  const lookup = buildProductLookup([
    { id: 'MNU-0001', name: 'Brownies', hpp: 12000 },
    { id: 'MNU-0002', name: 'Eggroll', hpp: 10000 },
  ]);

  const trx = {
    type: 'income',
    status: 'completed',
    total_amount: 55000,
    menu_items: [
      { productId: 'MNU-0001', productName: 'Brownies', quantity: 2, costPrice: 11000 },
      { productId: 'MNU-0002', productName: 'Eggroll', quantity: 1, costPrice: 10000 },
    ],
  };

  // Catalog HPP (12000 * 2 + 10000 * 1 = 34000) supersedes stale snapshot 11000
  const result = calculateTransactionProductProfit(trx, lookup);
  assert.deepEqual(result, {
    profit: 21000,
    hppTotal: 34000,
    revenue: 55000,
  });
});

test('calculateTransactionProductProfit handles legacy single-item rows and ignores expenses/cancelled', () => {
  const lookup = buildProductLookup([
    { id: 'MNU-0003', name: 'Kecimpring', hpp: 8000 },
  ]);

  const legacy = {
    type: 'income',
    status: 'completed',
    amount: 36000,
    product_name: 'Kecimpring',
    qty: 3,
  };
  assert.deepEqual(calculateTransactionProductProfit(legacy, lookup), {
    profit: 12000,
    hppTotal: 24000,
    revenue: 36000,
  });

  assert.deepEqual(
    calculateTransactionProductProfit({ ...legacy, status: 'cancelled' }, lookup),
    { profit: 0, hppTotal: 0, revenue: 0 },
  );
  assert.deepEqual(
    calculateTransactionProductProfit({ ...legacy, type: 'expense' }, lookup),
    { profit: 0, hppTotal: 0, revenue: 0 },
  );
});
