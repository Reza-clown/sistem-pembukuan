// Shared loader + error contract for the in-browser TF.js models (see docs/API_CONTRACT.md).

export const MODEL_LOAD_TIMEOUT_MS = 20_000;

export class ModelError extends Error {
  constructor(code, cause) {
    super(code);
    this.name = 'ModelError';
    this.code = code;
    this.cause = cause;
  }
}

const MESSAGES = {
  ID: {
    INPUT_EMPTY: 'Tulis ulasannya dulu.',
    INPUT_TOO_SHORT: 'Ulasan terlalu pendek. Tulis minimal 2 kata.',
    INPUT_TOO_LONG: 'Ulasan terlalu panjang. Maksimal 1000 karakter.',
    MODEL_TIMEOUT: 'Model AI terlalu lama dimuat. Periksa koneksi internet lalu coba lagi.',
    MODEL_LOAD_FAILED: 'Model AI gagal dimuat. Coba lagi beberapa saat lagi.',
    DATA_FETCH_FAILED: 'Data penjualan gagal diambil dari database. Coba lagi.',
    PREDICTION_FAILED: 'Model AI gagal memproses data. Coba lagi.',
  },
  EN: {
    INPUT_EMPTY: 'Write the review first.',
    INPUT_TOO_SHORT: 'The review is too short. Write at least 2 words.',
    INPUT_TOO_LONG: 'The review is too long. Maximum 1000 characters.',
    MODEL_TIMEOUT: 'The AI model took too long to load. Check your connection and try again.',
    MODEL_LOAD_FAILED: 'The AI model failed to load. Try again in a moment.',
    DATA_FETCH_FAILED: 'Sales data could not be loaded from the database. Try again.',
    PREDICTION_FAILED: 'The AI model could not process the data. Try again.',
  },
};

export function getModelErrorMessage(err, lang = 'ID') {
  const table = MESSAGES[lang] || MESSAGES.ID;
  return table[err?.code] || table.PREDICTION_FAILED;
}

/** Errors the user can fix by retrying (vs. fixing their input). */
export const isRetryableModelError = (err) => !String(err?.code || '').startsWith('INPUT_');

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new ModelError('MODEL_TIMEOUT')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const cache = new Map();

/** Loads `${dir}/model.json` + `${dir}/meta.json` once; a failed load is not cached so retry works. */
export function loadTfModel(dir) {
  if (!cache.has(dir)) {
    const load = (async () => {
      // TF.js is imported lazily so it lands in its own chunk and only loads with a model.
      const [tf, meta] = await Promise.all([
        import('@tensorflow/tfjs'),
        fetch(`${dir}/meta.json`).then((res) => {
          if (!res.ok) throw new Error(`${dir}/meta.json HTTP ${res.status}`);
          return res.json();
        }),
      ]);
      const model = await tf.loadLayersModel(`${dir}/model.json`);
      return { tf, meta, model };
    })();
    const guarded = withTimeout(load, MODEL_LOAD_TIMEOUT_MS).catch((err) => {
      cache.delete(dir);
      throw err instanceof ModelError ? err : new ModelError('MODEL_LOAD_FAILED', err);
    });
    cache.set(dir, guarded);
  }
  return cache.get(dir);
}
