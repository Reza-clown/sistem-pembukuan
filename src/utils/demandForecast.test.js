// Run: node --test src/utils/
// The fixture and meta.json are written by the export cell in modelling.ipynb.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { addDays, buildFeatures, dailyQtyByProduct, estimateNota, nbQuantile } from './demandForecast.js';

test('estimateNota scales predicted units by past units per receipt and counts today', () => {
  const sale = (date, qty, extra = {}) => ({
    type: 'income', transactionDate: date, productName: 'Brownies', qty, ...extra,
  });
  const trx = [
    sale('2026-10-01', 2), sale('2026-10-01', 4), // 2 past receipts, 6 units
    sale('2026-10-02', 1), sale('2026-10-02', 1), sale('2026-10-02', 1), // 3 today
    sale('2026-10-01', 9, { status: 'cancelled' }),
    { type: 'expense', transactionDate: '2026-10-02', qty: 5 },
  ];
  const toKey = (d) => d;
  const totals = dailyQtyByProduct(trx, toKey);
  assert.deepEqual(estimateNota(trx, totals, toKey, '2026-10-02', 9), { predicted: 3, today: 3 });
  assert.deepEqual(estimateNota([], {}, toKey, '2026-10-02', 9), { predicted: null, today: 0 });
});

const fixtureUrl = new URL('./demandForecast.fixture.json', import.meta.url);
const modelDir = new URL('../../public/model/demand/', import.meta.url);
const metaUrl = new URL('meta.json', modelDir);
const notExported = !existsSync(fixtureUrl) && 'run the notebook export cell first';

test('addDays crosses month and year boundaries', () => {
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
});

test('dailyQtyByProduct sums lines, skips expenses and cancelled sales', () => {
  const day = () => '2026-10-01';
  const totals = dailyQtyByProduct(
    [
      { type: 'income', productName: 'Opak', qty: 2, transactionDate: 'x' },
      { type: 'income', menuItems: [{ productName: 'opak ', quantity: 3 }, { productName: 'Stik', quantity: 1 }], transactionDate: 'x' },
      { type: 'income', status: 'cancelled', productName: 'Opak', qty: 9, transactionDate: 'x' },
      { type: 'expense', productName: 'Opak', qty: 9, transactionDate: 'x' },
    ],
    day,
  );
  assert.deepEqual(totals, { '2026-10-01|opak': 5, '2026-10-01|stik': 1 });
});

test('buildFeatures matches build_X from the notebook', { skip: notExported }, () => {
  const fixture = JSON.parse(readFileSync(fixtureUrl, 'utf8'));
  const meta = JSON.parse(readFileSync(metaUrl, 'utf8'));
  const X = buildFeatures(meta, fixture.totals, fixture.date);
  assert.equal(X.length, fixture.X.length);
  X.forEach((row, i) =>
    row.forEach((v, j) => assert.ok(Math.abs(v - fixture.X[i][j]) < 1e-4, `X[${i}][${j}]: ${v} vs ${fixture.X[i][j]}`)),
  );
});

test('nbQuantile: zero mean gives 0, range widens with the mean', () => {
  assert.equal(nbQuantile(0, 1.5, 0.9), 0);
  assert.ok(nbQuantile(2, 1.5, 0.1) <= nbQuantile(2, 1.5, 0.9));
  assert.ok(nbQuantile(10, 1.5, 0.9) > nbQuantile(2, 1.5, 0.9));
});

test('nbQuantile range matches scipy nbinom.ppf from the notebook', { skip: notExported }, () => {
  const fixture = JSON.parse(readFileSync(fixtureUrl, 'utf8'));
  const meta = JSON.parse(readFileSync(metaUrl, 'utf8'));
  const [qLow, qHigh] = meta.rangeQuantiles;
  const range = fixture.pred.map((p) => [nbQuantile(p, meta.dispersion, qLow), nbQuantile(p, meta.dispersion, qHigh)]);
  assert.deepEqual(range, fixture.range);
});

test('exported TF.js model predicts what Python predicted', { skip: notExported }, async () => {
  const tf = await import('@tensorflow/tfjs');
  const fixture = JSON.parse(readFileSync(fixtureUrl, 'utf8'));
  const meta = JSON.parse(readFileSync(metaUrl, 'utf8'));
  const { modelTopology, weightsManifest } = JSON.parse(readFileSync(new URL('model.json', modelDir), 'utf8'));
  const bin = readFileSync(new URL(weightsManifest[0].paths[0], modelDir));
  const model = await tf.loadLayersModel(
    tf.io.fromMemory({
      modelTopology,
      weightSpecs: weightsManifest.flatMap((group) => group.weights),
      weightData: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength),
    }),
  );
  const out = model.predict(tf.tensor2d(buildFeatures(meta, fixture.totals, fixture.date))).dataSync();
  fixture.pred.forEach((p, i) => assert.ok(Math.abs(out[i] - p) < 1e-3, `${meta.products[i]}: ${out[i]} vs ${p}`));
});
