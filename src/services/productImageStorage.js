import {
  createSafeUniqueFileName,
  extractImageIdFromPath,
  IDB_IMAGE_PATH_PREFIX,
  validateImageFile,
} from '../utils/productImageValidation';

export const PRODUCT_IMAGE_API_ENDPOINTS = {
  UPLOAD: '/api/v1/media/products',
  DELETE: '/api/v1/media/products/:id',
};

export const PRODUCT_IMAGE_UPDATED_EVENT = 'pumpkinut:product-image-updated';

const DB_NAME = 'pumpkinut_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'product_images';

let dbPromiseCache = null;
const objectUrlCache = new Map();

function dispatchImageUpdated(imageId, action) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(PRODUCT_IMAGE_UPDATED_EVENT, {
      detail: { imageId, action },
    }),
  );
}

function generateImageId() {
  const rand = Math.random().toString(16).slice(2, 8).padEnd(6, '0');
  return `IMG-${Date.now()}-${rand}`;
}

function openImageDb() {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.reject(
      new Error('Penyimpanan media perangkat (IndexedDB) tidak tersedia.'),
    );
  }
  if (dbPromiseCache) {
    return dbPromiseCache;
  }

  dbPromiseCache = new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromiseCache = null;
      };
      db.onclose = () => {
        dbPromiseCache = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromiseCache = null;
      reject(
        request.error ||
          new Error('Gagal membuka penyimpanan gambar perangkat.'),
      );
    };
  });

  return dbPromiseCache;
}

function runStoreRequest(mode, executor) {
  return openImageDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        let request;
        try {
          request = executor(store);
        } catch (err) {
          reject(err);
          return;
        }

        let resultValue;
        request.onsuccess = () => {
          resultValue = request.result;
        };
        request.onerror = () => {
          reject(request.error || new Error('Operasi penyimpanan gambar gagal.'));
        };
        tx.oncomplete = () => resolve(resultValue);
        tx.onerror = () => {
          reject(tx.error || new Error('Transaksi penyimpanan gambar gagal.'));
        };
        tx.onabort = () => {
          reject(tx.error || new Error('Transaksi penyimpanan gambar dibatalkan.'));
        };
      }),
  );
}

function cacheObjectUrl(imageId, blob) {
  if (!imageId || !blob || typeof URL === 'undefined') return '';
  const prevUrl = objectUrlCache.get(imageId);
  if (prevUrl) {
    URL.revokeObjectURL(prevUrl);
  }
  const nextUrl = URL.createObjectURL(blob);
  objectUrlCache.set(imageId, nextUrl);
  return nextUrl;
}

function revokeCachedObjectUrl(imageId) {
  if (!imageId) return;
  const cached = objectUrlCache.get(imageId);
  if (cached && typeof URL !== 'undefined') {
    URL.revokeObjectURL(cached);
  }
  objectUrlCache.delete(imageId);
}

/**
 * Persists a validated image Blob in IndexedDB.
 * Structured as an async adapter so backend multipart upload can replace it without UI changes.
 */
export async function saveImageFile(file, { lang = 'ID' } = {}) {
  const isId = lang === 'ID';
  const validation = await validateImageFile(file, lang);
  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  const imageId = generateImageId();
  const safeFileName = createSafeUniqueFileName(
    validation.fileName,
    validation.detectedMime,
  );
  const storedBlob = new Blob([file], { type: validation.detectedMime });
  const record = {
    id: imageId,
    blob: storedBlob,
    fileName: validation.fileName,
    safeFileName,
    mimeType: validation.detectedMime,
    size: validation.size,
    createdAt: new Date().toISOString(),
  };

  try {
    await runStoreRequest('readwrite', (store) => store.put(record));
  } catch {
    throw new Error(
      isId
        ? 'Gagal menyimpan file gambar di penyimpanan perangkat.'
        : 'Failed to save image file in device storage.',
    );
  }

  const previewUrl = cacheObjectUrl(imageId, storedBlob);
  dispatchImageUpdated(imageId, 'save');

  return {
    imageId,
    imagePath: `${IDB_IMAGE_PATH_PREFIX}${imageId}`,
    fileName: validation.fileName,
    safeFileName,
    mimeType: validation.detectedMime,
    size: validation.size,
    previewUrl,
  };
}

export async function getImageRecord(imageId) {
  if (!imageId) return null;
  try {
    const record = await runStoreRequest('readonly', (store) => store.get(imageId));
    return record || null;
  } catch {
    return null;
  }
}

export async function resolveImageUrl(imageId) {
  if (!imageId) return '';
  const cached = objectUrlCache.get(imageId);
  if (cached) return cached;

  const record = await getImageRecord(imageId);
  if (!record?.blob) return '';
  return cacheObjectUrl(imageId, record.blob);
}

export async function cloneStoredImage(sourceImageId) {
  if (!sourceImageId) return null;
  const sourceRecord = await getImageRecord(sourceImageId);
  if (!sourceRecord?.blob) return null;

  const newImageId = generateImageId();
  const safeFileName = createSafeUniqueFileName(
    sourceRecord.fileName || sourceRecord.safeFileName,
    sourceRecord.mimeType,
  );
  const clonedRecord = {
    id: newImageId,
    blob: sourceRecord.blob,
    fileName: sourceRecord.fileName || safeFileName,
    safeFileName,
    mimeType: sourceRecord.mimeType || sourceRecord.blob.type || 'image/jpeg',
    size: sourceRecord.size || sourceRecord.blob.size || 0,
    createdAt: new Date().toISOString(),
  };

  await runStoreRequest('readwrite', (store) => store.put(clonedRecord));
  cacheObjectUrl(newImageId, clonedRecord.blob);
  dispatchImageUpdated(newImageId, 'save');

  return {
    imageId: newImageId,
    imagePath: `${IDB_IMAGE_PATH_PREFIX}${newImageId}`,
    fileName: clonedRecord.fileName,
    safeFileName: clonedRecord.safeFileName,
    mimeType: clonedRecord.mimeType,
    size: clonedRecord.size,
  };
}

export async function deleteImage(imageId) {
  if (!imageId) return;
  try {
    await runStoreRequest('readwrite', (store) => store.delete(imageId));
  } finally {
    revokeCachedObjectUrl(imageId);
    dispatchImageUpdated(imageId, 'delete');
  }
}

export async function deleteImageIfUnreferenced(imageId, productsList = []) {
  if (!imageId) return { deleted: false };
  const isReferenced = productsList.some((product) => {
    if (!product) return false;
    return (
      product.imageId === imageId ||
      extractImageIdFromPath(product.imagePath) === imageId
    );
  });

  if (isReferenced) {
    return { deleted: false, reason: 'still_referenced' };
  }

  await deleteImage(imageId);
  return { deleted: true };
}

export async function listStoredImageIds() {
  try {
    const keys = await runStoreRequest('readonly', (store) => store.getAllKeys());
    return Array.isArray(keys) ? keys : [];
  } catch {
    return [];
  }
}

export async function cleanupOrphanImages(productsList = []) {
  const referencedIds = new Set();
  for (const product of productsList) {
    if (!product) continue;
    const id = product.imageId || extractImageIdFromPath(product.imagePath);
    if (id) referencedIds.add(id);
  }

  const storedIds = await listStoredImageIds();
  const deletedIds = [];
  for (const id of storedIds) {
    if (!referencedIds.has(id)) {
      await deleteImage(id);
      deletedIds.push(id);
    }
  }
  return deletedIds;
}
