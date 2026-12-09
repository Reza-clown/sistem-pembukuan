import { supabase } from '../lib/supabaseClient';
import { mapTransactionFromDb } from '../lib/supabaseMappers';
import { loadTfModel, ModelError } from '../lib/tfModel';
import { dbState } from '../lib/workspaceSync';
import {
  buildFeatures,
  dailyQtyByProduct,
  estimateNota,
  HISTORY_DAYS,
  nbQuantile,
} from '../utils/demandForecast';
import { getWibDateKey } from '../utils/transactionValidation';

async function fetchRecentSales() {
  // +1 day of margin so the UTC cutoff never clips the first WIB day we need
  const sinceMs = Date.now() - (HISTORY_DAYS + 1) * 86_400_000;
  if (!supabase) {
    return (dbState.transactions || []).filter(
      (t) => new Date(t.transactionDate).getTime() >= sinceMs,
    );
  }
  const { data, error } = await supabase
    .from('transactions')
    .select('type, status, product_name, qty, menu_items, transaction_date')
    .eq('type', 'income')
    .neq('status', 'cancelled')
    .gte('transaction_date', new Date(sinceMs).toISOString());
  if (error) throw new ModelError('DATA_FETCH_FAILED', error);
  return (data || []).map(mapTransactionFromDb);
}

/** Predicted units per product for today (WIB), from the previous 14 days of sales. */
export async function fetchDemandForecast() {
  const [{ tf, meta, model }, transactions] = await Promise.all([
    loadTfModel('/model/demand'),
    fetchRecentSales().catch((err) => {
      throw err instanceof ModelError ? err : new ModelError('DATA_FETCH_FAILED', err);
    }),
  ]);
  const today = getWibDateKey();
  const totals = dailyQtyByProduct(transactions, getWibDateKey);

  let predicted;
  try {
    const X = buildFeatures(meta, totals, today);
    predicted = tf.tidy(() => model.predict(tf.tensor2d(X)).dataSync());
  } catch (err) {
    throw new ModelError('PREDICTION_FAILED', err);
  }
  if (!Array.from(predicted).every(Number.isFinite)) throw new ModelError('PREDICTION_FAILED');

  // soldToday updates live (the dashboard re-runs this on each transaction change); qty is fixed for the day.
  // low/high: the range real sales fell in on ~rangeCoverage of test days; absent if meta.json predates it.
  const items = meta.products.map((name, i) => {
    const qty = Math.max(0, predicted[i]);
    return {
      name,
      qty,
      soldToday: totals[`${today}|${name.toLowerCase()}`] || 0,
      ...(meta.dispersion > 0 && {
        low: nbQuantile(qty, meta.dispersion, meta.rangeQuantiles[0]),
        high: nbQuantile(qty, meta.dispersion, meta.rangeQuantiles[1]),
      }),
    };
  });
  const predictedUnits = items.reduce((sum, item) => sum + item.qty, 0);

  return {
    date: today,
    testMae: meta.testMae,
    rangeCoverage: meta.rangeCoverage,
    stockCoverage: meta.stockCoverage,
    hasHistory: Object.keys(totals).length > 0,
    items,
    nota: estimateNota(transactions, totals, getWibDateKey, today, predictedUnits),
  };
}
