// Feature building for the TensorFlow.js demand model.
// Mirrors build_X in modelling.ipynb: change one, change the other (demandForecast.test.js checks parity).

export const HISTORY_DAYS = 14;

const key = (dateKey, product) => `${dateKey}|${String(product).trim().toLowerCase()}`;

export function addDays(dateKey, days) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Units sold per `YYYY-MM-DD|product` from app transactions (income, not cancelled). */
export function dailyQtyByProduct(transactions, toDateKey) {
  const totals = {};
  for (const trx of transactions) {
    if (trx.type !== 'income' || trx.status === 'cancelled') continue;
    const lines = trx.menuItems?.length
      ? trx.menuItems
      : [{ productName: trx.productName, quantity: trx.qty }];
    const day = toDateKey(trx.transactionDate);
    for (const line of lines) {
      if (!line.productName) continue;
      const k = key(day, line.productName);
      totals[k] = (totals[k] || 0) + (Number(line.quantity) || 0);
    }
  }
  return totals;
}

/**
 * Receipts (nota) for `today`: recorded so far, and expected = predicted units / past units per receipt.
 * shortcut: the model has no receipt-count output, so this scales the unit forecast; train a count head if it drifts.
 */
export function estimateNota(transactions, totals, toDateKey, today, predictedUnits) {
  let pastNota = 0;
  let todayNota = 0;
  for (const trx of transactions) {
    if (trx.type !== 'income' || trx.status === 'cancelled') continue;
    if (toDateKey(trx.transactionDate) === today) todayNota += 1;
    else pastNota += 1;
  }
  const pastUnits = Object.entries(totals)
    .filter(([k]) => !k.startsWith(`${today}|`))
    .reduce((sum, [, qty]) => sum + qty, 0);
  const predicted = pastNota > 0 && pastUnits > 0 ? Math.round((predictedUnits * pastNota) / pastUnits) : null;
  return { predicted, today: todayNota };
}

/**
 * Smallest n with P(X <= n) >= q, X ~ negative binomial with this mean and dispersion k
 * (variance = mean + mean^2 / k). Same as scipy.stats.nbinom(k, k / (k + mean)).ppf(q) in modelling.ipynb.
 */
export function nbQuantile(mean, k, q) {
  const p = k / (k + mean);
  let pmf = p ** k;
  let cdf = pmf;
  let n = 0;
  while (cdf < q && n < 10_000) {
    pmf *= ((n + k) / (n + 1)) * (1 - p);
    n += 1;
    cdf += pmf;
  }
  return n;
}

/** One feature row per meta.products entry, predicting `dateKey` from the days before it. */
export function buildFeatures(meta, totals, dateKey) {
  const date = new Date(`${dateKey}T00:00:00Z`);
  const dow = (date.getUTCDay() + 6) % 7; // pandas dayofweek: Monday = 0
  const month = date.getUTCMonth() + 1;
  const oneHot = (i, n) => Array.from({ length: n }, (_, j) => (j === i ? 1 : 0));

  return meta.products.map((product, p) => {
    const qtyDaysAgo = (n) => totals[key(addDays(dateKey, -n), product)] || 0;
    const roll7 = [1, 2, 3, 4, 5, 6, 7].reduce((sum, n) => sum + qtyDaysAgo(n), 0) / 7;
    const numeric = [qtyDaysAgo(1), qtyDaysAgo(7), qtyDaysAgo(14), roll7].map(
      (v, i) => (v - meta.mean[i]) / meta.std[i],
    );
    return [
      ...numeric,
      ...oneHot(dow, 7),
      Math.sin((2 * Math.PI * month) / 12),
      Math.cos((2 * Math.PI * month) / 12),
      ...oneHot(p, meta.products.length),
    ];
  });
}
