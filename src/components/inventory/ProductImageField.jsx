import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ImageOff,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  formatFileSize,
  IMAGE_ACCEPT_ATTR,
} from '../../utils/productImageValidation';
import { ProductThumbnail } from '../dashboard/CulinaryIcons';

function getMimeShortLabel(mimeType, fileName) {
  if (mimeType === 'image/png') return 'PNG';
  if (mimeType === 'image/webp') return 'WEBP';
  if (mimeType === 'image/jpeg') return 'JPG';
  const ext = String(fileName || '').split('.').pop();
  return ext ? ext.toUpperCase() : 'IMG';
}

export default function ProductImageField({
  activeTab,
  onChangeTab,
  activeSource,
  onActivateSource,
  uploadDraft,
  urlDraft,
  onSelectFile,
  onRemoveUpload,
  onChangeUrl,
  onRemoveUrl,
  isProcessingFile = false,
  isUploading = false,
  uploadError = '',
  urlError = '',
  fallbackIconKey = 'pie',
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const fileInputRef = useRef(null);
  const urlInputRef = useRef(null);

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [brokenPreviewSrc, setBrokenPreviewSrc] = useState('');
  const [loadedPreviewSrc, setLoadedPreviewSrc] = useState('');

  const uploadPreviewUrl = uploadDraft?.previewUrl || '';
  const trimmedUrl = String(urlDraft ?? '').trim();
  const hasValidUrlPreview = Boolean(trimmedUrl && !urlError);
  const uploadBroken = Boolean(
    uploadPreviewUrl && brokenPreviewSrc === uploadPreviewUrl,
  );
  const urlBroken = Boolean(
    hasValidUrlPreview && brokenPreviewSrc === trimmedUrl,
  );
  const urlLoading = Boolean(
    hasValidUrlPreview && !urlBroken && loadedPreviewSrc !== trimmedUrl,
  );

  const handleOpenExplorer = () => {
    if (isProcessingFile || isUploading) return;
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (event) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = '';
    if (!selectedFile) return;
    setBrokenPreviewSrc('');
    onSelectFile(selectedFile);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDraggingOver) {
      setIsDraggingOver(true);
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsDraggingOver(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDraggingOver(false);
    if (isProcessingFile || isUploading) return;
    const droppedFile = event.dataTransfer?.files?.[0];
    if (!droppedFile) return;
    setBrokenPreviewSrc('');
    onSelectFile(droppedFile);
  };

  const fileFormatLabel = getMimeShortLabel(
    uploadDraft?.mimeType,
    uploadDraft?.fileName,
  );
  const formattedSize = uploadDraft?.fileSize
    ? formatFileSize(uploadDraft.fileSize)
    : '';

  return (
    <div className="sm:col-span-2">
      <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span
          id="prd-photo-section-label"
          className="text-xs font-bold text-[var(--app-text-primary)]"
        >
          {isId
            ? 'Foto Produk / Menu (Opsional)'
            : 'Product / Menu Photo (Optional)'}
        </span>

        {/* Segmented control keeps Upload and URL inputs separate without clearing each other */}
        <div
          role="tablist"
          aria-labelledby="prd-photo-section-label"
          className="inline-grid w-full grid-cols-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            id="prd-photo-tab-upload"
            aria-selected={activeTab === 'upload'}
            aria-controls="prd-photo-panel-upload"
            onClick={() => onChangeTab('upload')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              activeTab === 'upload'
                ? 'bg-[var(--app-card-bg)] text-[var(--app-primary-accent)] shadow-2xs'
                : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Upload Gambar' : 'Upload Image'}</span>
          </button>

          <button
            type="button"
            role="tab"
            id="prd-photo-tab-url"
            aria-selected={activeTab === 'url'}
            aria-controls="prd-photo-panel-url"
            onClick={() => onChangeTab('url')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              activeTab === 'url'
                ? 'bg-[var(--app-card-bg)] text-[var(--app-primary-accent)] shadow-2xs'
                : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Gunakan URL' : 'Use URL'}</span>
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        id="prd-photo-file-input"
        type="file"
        accept={IMAGE_ACCEPT_ATTR}
        onChange={handleFileInputChange}
        className="sr-only"
        aria-label={isId ? 'Pilih file gambar produk' : 'Choose product image file'}
      />

      {activeTab === 'upload' ? (
        <div
          id="prd-photo-panel-upload"
          role="tabpanel"
          aria-labelledby="prd-photo-tab-upload"
          className="space-y-2"
        >
          {activeSource === 'url' && trimmedUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3 py-2 text-[11px] font-medium text-[var(--app-warning-text)]">
              <span>
                {isId
                  ? 'Foto dari URL sedang aktif. Memilih gambar perangkat akan menggantinya saat disimpan.'
                  : 'URL photo is currently active. Uploading a file will replace it on save.'}
              </span>
              <button
                type="button"
                onClick={() => onChangeTab('url')}
                className="font-bold text-[var(--app-primary-accent)] underline hover:no-underline"
              >
                {isId ? 'Lihat URL' : 'View URL'}
              </button>
            </div>
          )}

          {uploadPreviewUrl ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`rounded-2xl border p-3 transition-colors ${
                isDraggingOver
                  ? 'border-[var(--app-primary-accent)] bg-[var(--app-primary-subtle)]'
                  : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]'
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)]">
                  {uploadBroken ? (
                    <div className="flex flex-col items-center justify-center p-2 text-center text-[var(--app-danger-text)]">
                      <ImageOff className="h-6 w-6" aria-hidden="true" />
                    </div>
                  ) : (
                    <img
                      src={uploadPreviewUrl}
                      alt={
                        isId
                          ? `Preview ${uploadDraft?.fileName || 'foto produk'}`
                          : `Preview ${uploadDraft?.fileName || 'product photo'}`
                      }
                      width={96}
                      height={96}
                      onError={() => setBrokenPreviewSrc(uploadPreviewUrl)}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                      {uploadDraft?.fileName ||
                        (isId ? 'Foto produk tersimpan' : 'Saved product photo')}
                    </p>
                    <span className="shrink-0 rounded-md border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-text-secondary)] tabular-nums">
                      {formattedSize
                        ? `${formattedSize} • ${fileFormatLabel}`
                        : fileFormatLabel}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                    {isUploading ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--app-primary-accent)]">
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        <span>
                          {isId
                            ? 'Menyimpan gambar ke penyimpanan...'
                            : 'Saving image to storage...'}
                        </span>
                      </span>
                    ) : activeSource === 'upload' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--app-success-text)]">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-current"
                        />
                        <span>
                          {uploadDraft?.isStored
                            ? isId
                              ? 'Tersimpan di perangkat'
                              : 'Stored on device'
                            : isId
                              ? 'Siap disimpan bersama menu'
                              : 'Ready to save with menu'}
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onActivateSource('upload')}
                        className="font-bold text-[var(--app-primary-accent)] underline hover:no-underline"
                      >
                        {isId
                          ? 'Gunakan gambar unggahan ini'
                          : 'Use this uploaded image'}
                      </button>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleOpenExplorer}
                      disabled={isProcessingFile || isUploading}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Ganti Gambar' : 'Replace Image'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setBrokenPreviewSrc('');
                        onRemoveUpload();
                      }}
                      disabled={isProcessingFile || isUploading}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-danger-text)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-danger-text)] disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Hapus Gambar' : 'Remove Image'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <button
                type="button"
                onClick={handleOpenExplorer}
                disabled={isProcessingFile || isUploading}
                className={`flex min-h-[132px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-4 text-center transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60 ${
                  isDraggingOver
                    ? 'border-[var(--app-primary-accent)] bg-[var(--app-primary-subtle)]'
                    : uploadError
                      ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)]'
                      : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] hover:border-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-primary-accent)] shadow-2xs"
                >
                  {isProcessingFile ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Upload className="h-5 w-5" />
                  )}
                </div>
                <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                  {isProcessingFile
                    ? isId
                      ? 'Memvalidasi gambar...'
                      : 'Validating image...'
                    : isId
                      ? 'Unggah foto produk'
                      : 'Upload product photo'}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
                  {isId
                    ? 'Klik untuk memilih gambar atau tarik file ke sini'
                    : 'Click to select an image or drag and drop here'}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-[var(--app-text-muted)]">
                  {isId
                    ? 'JPG, JPEG, PNG, WEBP (Maks. 5 MB)'
                    : 'JPG, JPEG, PNG, WEBP (Max 5 MB)'}
                </p>
              </button>
            </div>
          )}

          {(uploadError || uploadBroken) && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs font-semibold text-[var(--app-danger-text)]"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {uploadError ||
                  (isId
                    ? 'Gagal memuat gambar. Silakan pilih gambar lain.'
                    : 'Failed to load image. Please choose another image.')}
              </span>
            </p>
          )}
        </div>
      ) : (
        <div
          id="prd-photo-panel-url"
          role="tabpanel"
          aria-labelledby="prd-photo-tab-url"
          className="space-y-2.5"
        >
          {activeSource === 'upload' && uploadPreviewUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3 py-2 text-[11px] font-medium text-[var(--app-warning-text)]">
              <span>
                {isId
                  ? `Foto unggahan (${uploadDraft?.fileName || 'perangkat'}) sedang aktif. URL valid akan menggantinya saat disimpan.`
                  : `Uploaded file (${uploadDraft?.fileName || 'device'}) is active. A valid URL will replace it on save.`}
              </span>
              <button
                type="button"
                onClick={() => onChangeTab('upload')}
                className="font-bold text-[var(--app-primary-accent)] underline hover:no-underline"
              >
                {isId ? 'Lihat Upload' : 'View Upload'}
              </button>
            </div>
          )}

          <div>
            <label
              htmlFor="prd-photo-url"
              className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'URL Foto Produk' : 'Product Image URL'}
            </label>
            <input
              ref={urlInputRef}
              id="prd-photo-url"
              type="url"
              value={urlDraft}
              onChange={(e) => {
                setBrokenPreviewSrc('');
                onChangeUrl(e.target.value);
              }}
              placeholder="https://contoh.com/gambar-produk.jpg"
              aria-invalid={Boolean(urlError)}
              aria-describedby={urlError ? 'prd-photo-url-error' : undefined}
              className={`h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none ${
                urlError
                  ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger-text)]'
                  : 'border-[var(--app-border)] focus:border-[var(--app-primary-accent)]'
              }`}
            />
            {urlError && (
              <p
                id="prd-photo-url-error"
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--app-danger-text)]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{urlError}</span>
              </p>
            )}
          </div>

          {hasValidUrlPreview ? (
            <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)]">
                  {urlBroken ? (
                    <ImageOff
                      className="h-6 w-6 text-[var(--app-danger-text)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <>
                      {urlLoading && (
                        <Loader2
                          className="absolute h-5 w-5 animate-spin text-[var(--app-text-muted)]"
                          aria-hidden="true"
                        />
                      )}
                      <img
                        src={trimmedUrl}
                        alt={
                          isId
                            ? 'Preview foto produk dari URL'
                            : 'External URL product photo preview'
                        }
                        width={96}
                        height={96}
                        onLoad={() => {
                          setLoadedPreviewSrc(trimmedUrl);
                          if (brokenPreviewSrc === trimmedUrl) {
                            setBrokenPreviewSrc('');
                          }
                        }}
                        onError={() => {
                          setBrokenPreviewSrc(trimmedUrl);
                        }}
                        className="h-full w-full object-cover"
                      />
                    </>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[var(--app-text-primary)]">
                    {trimmedUrl}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                    {urlBroken ? (
                      <span className="font-semibold text-[var(--app-danger-text)]">
                        {isId
                          ? 'Gagal memuat gambar. Silakan pilih gambar lain.'
                          : 'Failed to load image. Please choose another image.'}
                      </span>
                    ) : activeSource === 'url' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--app-success-text)]">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-current"
                        />
                        <span>
                          {isId
                            ? 'Preview URL eksternal siap digunakan'
                            : 'External URL preview ready'}
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onActivateSource('url')}
                        className="font-bold text-[var(--app-primary-accent)] underline hover:no-underline"
                      >
                        {isId ? 'Gunakan URL ini' : 'Use this URL'}
                      </button>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => urlInputRef.current?.focus()}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Ganti Gambar' : 'Change Image'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setBrokenPreviewSrc('');
                        onRemoveUrl();
                      }}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-danger-text)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-danger-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Hapus Gambar' : 'Remove Image'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-[11px] text-[var(--app-text-secondary)]">
              <ProductThumbnail iconKey={fallbackIconKey} size="xs" />
              <span>
                {isId
                  ? 'Opsional. Jika dikosongkan, katalog akan menampilkan ikon kategori menu.'
                  : 'Optional. When left blank, the catalog displays the selected menu icon.'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
