// Tokenizer for the TF.js sentiment model.
// Mirrors tokenize/encode in sentimen.ipynb: change one, change the other (sentiment.test.js checks parity).

export const MAX_REVIEW_CHARS = 1000;
const PAD = 0;
const UNK = 1;

export function tokenize(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}

/** Returns an error code (see docs/API_CONTRACT.md) or null when the review is usable. */
export function validateReview(text) {
  if (typeof text !== 'string' || !text.trim()) return 'INPUT_EMPTY';
  if (text.length > MAX_REVIEW_CHARS) return 'INPUT_TOO_LONG';
  if (tokenize(text).length < 2) return 'INPUT_TOO_SHORT';
  return null;
}

/** Glues each negation word to the next word ("tidak enak" -> "tidak_enak") so the model sees the pair as one token (same as sentimen.ipynb). */
export function joinNegations(words, negators = []) {
  const out = [];
  for (const w of words) {
    if (out.length && negators.includes(out.at(-1))) out[out.length - 1] += `_${w}`;
    else out.push(w);
  }
  return out;
}

/** Token ids padded/truncated to maxLen, plus the share of words the model has never seen. */
export function encodeReview(text, wordIndex, maxLen, negators = []) {
  const words = joinNegations(tokenize(text), negators);
  const ids = words.slice(0, maxLen).map((w) => wordIndex.get(w) ?? UNK);
  const unknownRatio = words.length ? ids.filter((id) => id === UNK).length / ids.length : 1;
  while (ids.length < maxLen) ids.push(PAD);
  return { ids, unknownRatio };
}
