// Run: node --test src/utils/
// The fixture and meta.json are written by the export cell in sentimen.ipynb.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { getModelErrorMessage, isRetryableModelError, loadTfModel, ModelError } from '../lib/tfModel.js';
import { encodeReview, joinNegations, MAX_REVIEW_CHARS, tokenize, validateReview } from './sentiment.js';

const fixtureUrl = new URL('./sentiment.fixture.json', import.meta.url);
const modelDir = new URL('../../public/model/sentiment/', import.meta.url);
const notExported = !existsSync(fixtureUrl) && 'run the sentimen.ipynb export cell first';

test('tokenize lowercases and splits on anything outside a-z0-9', () => {
  assert.deepEqual(tokenize('Brownies-nya ENAK!!  banget, 10/10'), ['brownies', 'nya', 'enak', 'banget', '10', '10']);
  assert.deepEqual(tokenize('🍫😋'), []);
});

test('validateReview rejects empty, too short and too long input', () => {
  assert.equal(validateReview(''), 'INPUT_EMPTY');
  assert.equal(validateReview('   '), 'INPUT_EMPTY');
  assert.equal(validateReview(null), 'INPUT_EMPTY');
  assert.equal(validateReview('enak'), 'INPUT_TOO_SHORT');
  assert.equal(validateReview('😋 !!!'), 'INPUT_TOO_SHORT');
  assert.equal(validateReview('a '.repeat(MAX_REVIEW_CHARS)), 'INPUT_TOO_LONG');
  assert.equal(validateReview('enak banget'), null);
});

test('encodeReview pads, truncates and counts unknown words', () => {
  const index = new Map([['enak', 2], ['banget', 3]]);
  assert.deepEqual(encodeReview('enak banget sekali', index, 5), { ids: [2, 3, 1, 0, 0], unknownRatio: 1 / 3 });
  assert.deepEqual(encodeReview('enak enak enak', index, 2).ids, [2, 2]);
});

test('joinNegations glues a negation word to the next word only', () => {
  const neg = ['tidak', 'tak'];
  assert.deepEqual(joinNegations(['sangat', 'bagus', 'tidak', 'jelek'], neg), ['sangat', 'bagus', 'tidak_jelek']);
  assert.deepEqual(joinNegations(['tidak', 'tak', 'enak'], neg), ['tidak_tak', 'enak']);
  assert.deepEqual(joinNegations(['enak', 'tidak'], neg), ['enak', 'tidak']);
  assert.deepEqual(joinNegations(['tidak', 'enak']), ['tidak', 'enak']);
});

test('model errors map to user messages; input errors are not retryable', () => {
  assert.equal(getModelErrorMessage(new ModelError('INPUT_EMPTY'), 'ID'), 'Tulis ulasannya dulu.');
  assert.match(getModelErrorMessage(new ModelError('MODEL_TIMEOUT'), 'EN'), /too long to load/);
  assert.match(getModelErrorMessage(new Error('boom'), 'ID'), /gagal memproses/); // unknown -> generic
  assert.equal(isRetryableModelError(new ModelError('INPUT_TOO_LONG')), false);
  assert.equal(isRetryableModelError(new ModelError('MODEL_LOAD_FAILED')), true);
});

test('a failed model load becomes MODEL_LOAD_FAILED and is not cached', async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return { ok: false, status: 404 };
  };
  try {
    for (let i = 0; i < 2; i += 1) {
      await assert.rejects(loadTfModel('/model/missing'), (err) => err.code === 'MODEL_LOAD_FAILED');
    }
    assert.equal(calls, 2); // second call retried instead of reusing the failure
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('tokenizer matches sentimen.ipynb and the TF.js model predicts what Python predicted', { skip: notExported }, async () => {
  const tf = await import('@tensorflow/tfjs');
  const fixture = JSON.parse(readFileSync(fixtureUrl, 'utf8'));
  const meta = JSON.parse(readFileSync(new URL('meta.json', modelDir), 'utf8'));
  const index = new Map(meta.vocab.map((w, i) => [w, i]));
  const ids = fixture.texts.map((t) => encodeReview(t, index, meta.maxLen, meta.negators).ids);
  assert.deepEqual(ids, fixture.ids);

  const { modelTopology, weightsManifest } = JSON.parse(readFileSync(new URL('model.json', modelDir), 'utf8'));
  const bin = readFileSync(new URL(weightsManifest[0].paths[0], modelDir));
  const model = await tf.loadLayersModel(
    tf.io.fromMemory({
      modelTopology,
      weightSpecs: weightsManifest.flatMap((g) => g.weights),
      weightData: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength),
    }),
  );
  const out = model.predict(tf.tensor2d(ids, [ids.length, meta.maxLen], 'int32')).arraySync();
  out.forEach((row, i) =>
    row.forEach((p, j) => assert.ok(Math.abs(p - fixture.probs[i][j]) < 1e-4, `${fixture.texts[i]} [${j}]: ${p} vs ${fixture.probs[i][j]}`)),
  );
});
