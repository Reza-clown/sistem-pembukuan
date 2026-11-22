export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
export const IMAGE_ACCEPT_ATTR =
  'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';
export const IDB_IMAGE_PATH_PREFIX = 'idb://product-images/';

const MIME_TO_EXTENSION = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function detectImageMimeFromMagicBytes(arrayBuffer) {
  if (!arrayBuffer) return null;
  const bytes = new Uint8Array(arrayBuffer);

  // JPEG: FF D8 FF
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

export async function validateImageFile(file, lang = 'ID') {
  const isId = lang === 'ID';

  if (
    !file ||
    typeof file !== 'object' ||
    typeof file.slice !== 'function' ||
    typeof file.size !== 'number'
  ) {
    return {
      isValid: false,
      error: isId ? 'File gambar tidak valid.' : 'Invalid image file.',
    };
  }

  if (file.size <= 0) {
    return {
      isValid: false,
      error: isId
        ? 'File gambar kosong tidak diperbolehkan.'
        : 'Empty image files are not allowed.',
    };
  }

  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return {
      isValid: false,
      error: isId
        ? 'Ukuran gambar maksimal 5 MB.'
        : 'Maximum image size is 5 MB.',
    };
  }

  const declaredMime = String(file.type || '').trim().toLowerCase();
  if (declaredMime && !ALLOWED_IMAGE_MIME_TYPES.includes(declaredMime)) {
    return {
      isValid: false,
      error: isId
        ? 'Format gambar tidak didukung. Gunakan JPG, JPEG, PNG, atau WEBP.'
        : 'Unsupported image format. Use JPG, JPEG, PNG, or WEBP.',
    };
  }

  let detectedMime = null;
  try {
    const headerBuffer = await file.slice(0, 12).arrayBuffer();
    detectedMime = detectImageMimeFromMagicBytes(headerBuffer);
  } catch {
    return {
      isValid: false,
      error: isId
        ? 'Gagal membaca file gambar. Silakan pilih gambar lain.'
        : 'Failed to read image file. Please select another image.',
    };
  }

  if (!detectedMime || (declaredMime && declaredMime !== detectedMime)) {
    return {
      isValid: false,
      error: isId
        ? 'Format gambar tidak didukung. Gunakan JPG, JPEG, PNG, atau WEBP.'
        : 'Unsupported image format. Use JPG, JPEG, PNG, or WEBP.',
    };
  }

  const safeOriginalName =
    String(file.name || '').trim() || `produk${MIME_TO_EXTENSION[detectedMime]}`;

  return {
    isValid: true,
    detectedMime,
    extension: MIME_TO_EXTENSION[detectedMime],
    size: file.size,
    fileName: safeOriginalName,
  };
}

export function validateProductImageUrl(rawUrl, lang = 'ID') {
  const isId = lang === 'ID';
  const trimmed = String(rawUrl ?? '').trim();

  if (!trimmed) {
    return { isValid: true, normalizedUrl: '' };
  }

  if (/\s/.test(trimmed)) {
    return {
      isValid: false,
      error: isId ? 'URL gambar tidak valid.' : 'Invalid image URL.',
    };
  }

  try {
    const parsed = new URL(trimmed);
    const hasSupportedProtocol =
      parsed.protocol === 'https:' || parsed.protocol === 'http:';
    const hasValidHost =
      parsed.hostname === 'localhost' || parsed.hostname.includes('.');

    if (!hasSupportedProtocol || !hasValidHost) {
      return {
        isValid: false,
        error: isId ? 'URL gambar tidak valid.' : 'Invalid image URL.',
      };
    }

    return {
      isValid: true,
      normalizedUrl: trimmed,
    };
  } catch {
    return {
      isValid: false,
      error: isId ? 'URL gambar tidak valid.' : 'Invalid image URL.',
    };
  }
}

export function createSafeUniqueFileName(originalName, mimeType) {
  const baseName = String(originalName ?? '')
    .split(/[\\/]/)
    .pop()
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);

  const slug = baseName || 'product-image';
  const randomSuffix = Math.random().toString(16).slice(2, 8).padEnd(6, '0');
  const ext = MIME_TO_EXTENSION[mimeType] || '.jpg';
  return `${slug}-${Date.now()}-${randomSuffix}${ext}`;
}

export function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '0 B';
  if (num < 1024) return `${Math.round(num)} B`;
  if (num < 1024 * 1024) return `${Math.round(num / 1024)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function extractImageIdFromPath(imagePath) {
  if (typeof imagePath !== 'string') return null;
  if (!imagePath.startsWith(IDB_IMAGE_PATH_PREFIX)) return null;
  const extracted = imagePath.slice(IDB_IMAGE_PATH_PREFIX.length).trim();
  return extracted || null;
}

export function getProductImageSource(product) {
  if (!product || typeof product !== 'object') {
    return { mode: 'none' };
  }

  const explicitSource = product.imageSource;
  const resolvedImageId =
    product.imageId || extractImageIdFromPath(product.imagePath);
  const resolvedUrl = String(product.photoUrl || '').trim();
  const pathUrl =
    !extractImageIdFromPath(product.imagePath) &&
    typeof product.imagePath === 'string'
      ? product.imagePath.trim()
      : '';

  if (explicitSource === 'upload' && resolvedImageId) {
    return {
      mode: 'upload',
      imageId: resolvedImageId,
      imagePath: product.imagePath || `${IDB_IMAGE_PATH_PREFIX}${resolvedImageId}`,
      meta: product.imageMeta || null,
    };
  }

  if (explicitSource === 'url' && (resolvedUrl || pathUrl)) {
    return {
      mode: 'url',
      url: resolvedUrl || pathUrl,
    };
  }

  if (explicitSource === 'none') {
    return { mode: 'none' };
  }

  // Backward-compatible resolution for legacy product records without imageSource.
  if (resolvedImageId) {
    return {
      mode: 'upload',
      imageId: resolvedImageId,
      imagePath: product.imagePath || `${IDB_IMAGE_PATH_PREFIX}${resolvedImageId}`,
      meta: product.imageMeta || null,
    };
  }

  if (resolvedUrl) {
    return {
      mode: 'url',
      url: resolvedUrl,
    };
  }

  return { mode: 'none' };
}
