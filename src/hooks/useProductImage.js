import { useEffect, useMemo, useState } from 'react';
import {
  PRODUCT_IMAGE_UPDATED_EVENT,
  resolveImageUrl,
} from '../services/productImageStorage';
import { getProductImageSource } from '../utils/productImageValidation';

export function useProductImageSrc(productOrRef) {
  const source = useMemo(() => getProductImageSource(productOrRef), [productOrRef]);
  const targetImageId = source.mode === 'upload' ? source.imageId : null;

  const [resolvedUpload, setResolvedUpload] = useState({
    imageId: null,
    src: '',
    status: 'idle',
  });

  useEffect(() => {
    if (!targetImageId) return undefined;

    let cancelled = false;

    const loadImage = async () => {
      const url = await resolveImageUrl(targetImageId);
      if (cancelled) return;
      if (url) {
        setResolvedUpload({ imageId: targetImageId, src: url, status: 'ready' });
      } else {
        setResolvedUpload({ imageId: targetImageId, src: '', status: 'error' });
      }
    };

    loadImage();

    const handleStorageUpdate = (event) => {
      if (event?.detail?.imageId === targetImageId) {
        loadImage();
      }
    };
    window.addEventListener(PRODUCT_IMAGE_UPDATED_EVENT, handleStorageUpdate);

    return () => {
      cancelled = true;
      window.removeEventListener(PRODUCT_IMAGE_UPDATED_EVENT, handleStorageUpdate);
    };
  }, [targetImageId]);

  if (source.mode === 'url') {
    return {
      src: source.url,
      status: 'ready',
      mode: 'url',
      imageId: null,
      meta: null,
    };
  }

  if (source.mode === 'none') {
    return {
      src: '',
      status: 'idle',
      mode: 'none',
      imageId: null,
      meta: null,
    };
  }

  if (resolvedUpload.imageId === targetImageId) {
    return {
      src: resolvedUpload.src,
      status: resolvedUpload.status,
      mode: 'upload',
      imageId: targetImageId,
      meta: source.meta,
    };
  }

  return {
    src: '',
    status: 'loading',
    mode: 'upload',
    imageId: targetImageId,
    meta: source.meta,
  };
}
