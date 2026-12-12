import { requireSupabaseClient, supabase } from '../lib/supabaseClient';

export const PRODUCT_IMAGES_BUCKET = 'product-images';
export const ALLOWED_PRODUCT_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];
export const MAX_RAW_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_DIMENSION_PX = 640;
const COMPRESSION_QUALITY = 0.82;

const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

export function validateProductImageFile(file, lang = 'ID') {
  const isId = lang === 'ID';
  if (!file || typeof file !== 'object') {
    return {
      valid: false,
      error: isId ? 'File foto tidak valid.' : 'Invalid image file.',
    };
  }

  const mime = String(file.type || '').toLowerCase();
  const hasAllowedMime = ALLOWED_PRODUCT_IMAGE_TYPES.includes(mime);
  const hasAllowedExt = ALLOWED_EXTENSIONS.test(String(file.name || ''));

  if (!hasAllowedMime && !hasAllowedExt) {
    return {
      valid: false,
      error: isId
        ? 'Format tidak didukung. Pilih gambar JPG, PNG, atau WebP.'
        : 'Unsupported format. Please choose a JPG, PNG, or WebP image.',
    };
  }

  if (Number(file.size) > MAX_RAW_PRODUCT_IMAGE_BYTES) {
    return {
      valid: false,
      error: isId
        ? 'Ukuran file maksimal 5 MB sebelum kompresi.'
        : 'Maximum raw file size is 5 MB before compression.',
    };
  }

  return { valid: true, error: '' };
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob || null), mimeType, quality);
  });
}

function loadHtmlImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    img.src = src;
  });
}

export async function compressProductImage(file) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const srcWidth = img.naturalWidth || img.width || MAX_DIMENSION_PX;
    const srcHeight = img.naturalHeight || img.height || MAX_DIMENSION_PX;

    const longestSide = Math.max(srcWidth, srcHeight);
    const scale = longestSide > MAX_DIMENSION_PX ? MAX_DIMENSION_PX / longestSide : 1;
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung kompresi Canvas 2D.');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    // Prefer WebP; fall back to JPEG on older Safari/WebView environments
    let blob = await canvasToBlob(canvas, 'image/webp', COMPRESSION_QUALITY);
    let mimeType = 'image/webp';
    let extension = 'webp';

    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', COMPRESSION_QUALITY);
      mimeType = 'image/jpeg';
      extension = 'jpg';
    }

    if (!blob) {
      throw new Error('Gagal mengompres gambar produk.');
    }

    return { blob, mimeType, extension };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function buildStorageObjectPath(menuId, extension) {
  const slug = String(menuId || 'menu')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'menu';
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return `menu/${slug}-${suffix}.${extension}`;
}

export function extractStoragePathFromPublicUrl(publicUrl) {
  const raw = String(publicUrl || '').trim();
  if (!raw) return null;
  const marker = `/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/`;
  const idx = raw.indexOf(marker);
  if (idx === -1) return null;
  const afterMarker = raw.slice(idx + marker.length).split(/[?#]/)[0];
  if (!afterMarker) return null;
  try {
    return decodeURIComponent(afterMarker);
  } catch {
    return afterMarker;
  }
}

function formatStorageUploadError(error, lang = 'ID') {
  const isId = lang === 'ID';
  const rawMsg = String(error?.message || '').trim();
  const lower = rawMsg.toLowerCase();

  if (lower.includes('bucket not found') || lower.includes('not found')) {
    return isId
      ? `Bucket Storage "${PRODUCT_IMAGES_BUCKET}" belum tersedia di Supabase. Jalankan skrip SQL migrasi terlebih dahulu. (${rawMsg})`
      : `Storage bucket "${PRODUCT_IMAGES_BUCKET}" is not ready in Supabase. Run the SQL migration first. (${rawMsg})`;
  }
  if (
    lower.includes('row-level security') ||
    lower.includes('permission') ||
    lower.includes('unauthorized') ||
    error?.statusCode === '403' ||
    error?.status === 403
  ) {
    return isId
      ? `Akses unggah foto ditolak oleh policy Supabase Storage (khusus role Owner). (${rawMsg})`
      : `Photo upload denied by Supabase Storage policy (Owner role only). (${rawMsg})`;
  }
  if (lower.includes('payload too large') || lower.includes('exceeded')) {
    return isId
      ? `Ukuran gambar setelah kompresi masih melebihi batas bucket (2 MB). (${rawMsg})`
      : `Compressed image still exceeds the 2 MB bucket limit. (${rawMsg})`;
  }
  return rawMsg || (isId ? 'Gagal mengunggah foto ke Supabase Storage.' : 'Failed to upload photo to Supabase Storage.');
}

export async function uploadProductImage(file, { menuId, lang = 'ID' } = {}) {
  const validation = validateProductImageFile(file, lang);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const client = requireSupabaseClient();
  const { blob, mimeType, extension } = await compressProductImage(file);
  const path = buildStorageObjectPath(menuId, extension);

  const { error: uploadError } = await client.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(path, blob, {
      contentType: mimeType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(formatStorageUploadError(uploadError, lang));
  }

  const { data: urlData } = client.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(path);

  const publicUrl = String(urlData?.publicUrl || '').trim();
  if (!publicUrl) {
    throw new Error(
      lang === 'ID'
        ? 'Foto terunggah, tetapi URL publik Supabase Storage tidak ditemukan.'
        : 'Photo uploaded, but Supabase Storage public URL could not be resolved.',
    );
  }

  return { publicUrl, path };
}

export async function uploadQrisImage(file, { lang = 'ID' } = {}) {
  const validation = validateProductImageFile(file, lang);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const client = requireSupabaseClient();
  const { blob, mimeType, extension } = await compressProductImage(file);
  const path = `qris/store-qris-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${extension}`;

  const { error: uploadError } = await client.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(path, blob, {
      contentType: mimeType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(formatStorageUploadError(uploadError, lang));
  }

  const { data: urlData } = client.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(path);

  const publicUrl = String(urlData?.publicUrl || '').trim();
  if (!publicUrl) {
    throw new Error(
      lang === 'ID'
        ? 'Gambar QRIS terunggah, tetapi URL publik tidak ditemukan.'
        : 'QRIS image uploaded, but public URL could not be resolved.',
    );
  }

  return { publicUrl, path };
}

export async function removeProductImageByUrl(publicUrl) {
  const path = extractStoragePathFromPublicUrl(publicUrl);
  if (!path || !supabase) return;
  try {
    await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([path]);
  } catch {
    // Non-blocking cleanup so menu save/delete never fails if old object is already absent
  }
}
