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
          className="text-xs font-bold text-slate-700 dark:text-slate-200"
        >
          {isId
            ? 'Foto Produk / Menu (Opsional)'
            : 'Product / Menu Photo (Optional)'}
        </span>

        {/* Segmented control keeps Upload and URL inputs separate without clearing each other */}
        <div
          role="tablist"
          aria-labelledby="prd-photo-section-label"
          className="inline-grid w-full grid-cols-2 rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-700 dark:bg-slate-900 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            id="prd-photo-tab-upload"
            aria-selected={activeTab === 'upload'}
            aria-controls="prd-photo-panel-upload"
            onClick={() => onChangeTab('upload')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
              activeTab === 'upload'
                ? 'bg-white text-[#C24615] shadow-2xs dark:bg-slate-800 dark:text-orange-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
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
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
              activeTab === 'url'
                ? 'bg-white text-[#C24615] shadow-2xs dark:bg-slate-800 dark:text-orange-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                {isId
                  ? 'Foto dari URL sedang aktif. Memilih gambar perangkat akan menggantinya saat disimpan.'
                  : 'URL photo is currently active. Uploading a file will replace it on save.'}
              </span>
              <button
                type="button"
                onClick={() => onChangeTab('url')}
                className="font-bold text-[#C24615] underline hover:no-underline dark:text-orange-300"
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
              className={`rounded-2xl border bg-[#F8FAFC] p-3 transition-colors dark:bg-slate-900/60 ${
                isDraggingOver
                  ? 'border-[#C24615] bg-orange-50/50 dark:border-orange-400 dark:bg-orange-950/20'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                  {uploadBroken ? (
                    <div className="flex flex-col items-center justify-center p-2 text-center text-rose-600 dark:text-rose-400">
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
                    <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                      {uploadDraft?.fileName ||
                        (isId ? 'Foto produk tersimpan' : 'Saved product photo')}
                    </p>
                    <span className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {formattedSize
                        ? `${formattedSize} • ${fileFormatLabel}`
                        : fileFormatLabel}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                    {isUploading ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#C24615] dark:text-orange-300">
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
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-emerald-500"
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
                        className="font-bold text-[#C24615] underline hover:no-underline dark:text-orange-300"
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
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-rose-600 disabled:opacity-50 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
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
                className={`flex min-h-[132px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-4 text-center transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-60 ${
                  isDraggingOver
                    ? 'border-[#C24615] bg-orange-50/50 dark:border-orange-400 dark:bg-orange-950/25'
                    : uploadError
                      ? 'border-rose-300 bg-rose-50/30 hover:border-rose-400 dark:border-rose-700 dark:bg-rose-950/20'
                      : 'border-slate-300 bg-[#F8FAFC] hover:border-[#C24615]/70 hover:bg-orange-50/25 dark:border-slate-700 dark:bg-slate-900/60 dark:hover:border-orange-400/70 dark:hover:bg-slate-900'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#C24615] shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-orange-300"
                >
                  {isProcessingFile ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Upload className="h-5 w-5" />
                  )}
                </div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isProcessingFile
                    ? isId
                      ? 'Memvalidasi gambar...'
                      : 'Validating image...'
                    : isId
                      ? 'Unggah foto produk'
                      : 'Upload product photo'}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {isId
                    ? 'Klik untuk memilih gambar atau tarik file ke sini'
                    : 'Click to select an image or drag and drop here'}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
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
              className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400"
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                {isId
                  ? `Foto unggahan (${uploadDraft?.fileName || 'perangkat'}) sedang aktif. URL valid akan menggantinya saat disimpan.`
                  : `Uploaded file (${uploadDraft?.fileName || 'device'}) is active. A valid URL will replace it on save.`}
              </span>
              <button
                type="button"
                onClick={() => onChangeTab('upload')}
                className="font-bold text-[#C24615] underline hover:no-underline dark:text-orange-300"
              >
                {isId ? 'Lihat Upload' : 'View Upload'}
              </button>
            </div>
          )}

          <div>
            <label
              htmlFor="prd-photo-url"
              className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300"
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
              className={`h-11 w-full rounded-xl border bg-[#F8FAFC] px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 ${
                urlError
                  ? 'border-rose-500 focus:border-rose-500 dark:border-rose-500'
                  : 'border-slate-200 focus:border-[#C24615] dark:border-slate-700 dark:focus:border-orange-400'
              }`}
            />
            {urlError && (
              <p
                id="prd-photo-url-error"
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{urlError}</span>
              </p>
            )}
          </div>

          {hasValidUrlPreview ? (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3 dark:border-slate-700 dark:bg-slate-900/60">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                  {urlBroken ? (
                    <ImageOff
                      className="h-6 w-6 text-rose-500"
                      aria-hidden="true"
                    />
                  ) : (
                    <>
                      {urlLoading && (
                        <Loader2
                          className="absolute h-5 w-5 animate-spin text-slate-400"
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
                  <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {trimmedUrl}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                    {urlBroken ? (
                      <span className="font-semibold text-rose-600 dark:text-rose-400">
                        {isId
                          ? 'Gagal memuat gambar. Silakan pilih gambar lain.'
                          : 'Failed to load image. Please choose another image.'}
                      </span>
                    ) : activeSource === 'url' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-emerald-500"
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
                        className="font-bold text-[#C24615] underline hover:no-underline dark:text-orange-300"
                      >
                        {isId ? 'Gunakan URL ini' : 'Use this URL'}
                      </button>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => urlInputRef.current?.focus()}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-rose-600 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Hapus Gambar' : 'Remove Image'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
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
