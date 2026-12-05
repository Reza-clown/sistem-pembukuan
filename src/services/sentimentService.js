import { loadTfModel, ModelError } from '../lib/tfModel';
import { encodeReview, validateReview } from '../utils/sentiment';

const wordIndexCache = new WeakMap();

function getWordIndex(meta) {
  if (!wordIndexCache.has(meta)) {
    wordIndexCache.set(meta, new Map(meta.vocab.map((word, i) => [word, i])));
  }
  return wordIndexCache.get(meta);
}

/** Starts downloading the model early (e.g. when the review box gets focus). */
export const preloadSentimentModel = () => loadTfModel('/model/sentiment').catch(() => {});

/**
 * Classifies one customer review.
 * Resolves { label, confidence, probabilities, unknownRatio }; rejects with ModelError (INPUT_* or MODEL_*).
 */
export async function predictSentiment(text) {
  const invalid = validateReview(text);
  if (invalid) throw new ModelError(invalid);

  const { tf, meta, model } = await loadTfModel('/model/sentiment');
  const { ids, unknownRatio } = encodeReview(text, getWordIndex(meta), meta.maxLen, meta.negators);

  let probs;
  try {
    probs = tf.tidy(() => model.predict(tf.tensor2d([ids], [1, meta.maxLen], 'int32')).dataSync());
  } catch (err) {
    throw new ModelError('PREDICTION_FAILED', err);
  }
  if (!Array.from(probs).every(Number.isFinite)) throw new ModelError('PREDICTION_FAILED');

  const best = probs.indexOf(Math.max(...probs));
  return {
    label: meta.labels[best],
    confidence: probs[best],
    probabilities: Object.fromEntries(meta.labels.map((label, i) => [label, probs[i]])),
    unknownRatio,
    testMacroF1: meta.testMacroF1,
  };
}
