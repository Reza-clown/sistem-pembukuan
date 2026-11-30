import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, Plus, Trash2 } from 'lucide-react';
import { useProductImageSrc } from '../../hooks/useProductImage';
import { formatRupiah, parseRupiahInput } from '../../utils/currency';
import {
  calculateGrossMargin,
  calculateIngredientCost,
  calculateRecipeHpp,
  getCompatibleRecipeUnits,
} from '../../utils/inventoryCalculations';
import {
  getProductImageSource,
  validateImageFile,
  validateProductImageUrl,
} from '../../utils/productImageValidation';
import { validateProductForm } from '../../utils/stockValidation';
import { ProductThumbnail } from '../dashboard/CulinaryIcons';
import InventoryModalShell from './InventoryModalShell';
import ProductImageField from './ProductImageField';

const ICON_OPTIONS = [
  { id: 'pie', labelId: 'Pie & Kue', labelEn: 'Pie & Cake' },
  { id: 'latte', labelId: 'Minuman Panas/Es', labelEn: 'Latte / Drink' },
  { id: 'rotiboy', labelId: 'Roti Panggang', labelEn: 'Baked Bread' },
  { id: 'croissant', labelId: 'Pastry Lapis', labelEn: 'Pastry' },
  { id: 'donut', labelId: 'Donat & Kue Basah', labelEn: 'Donut & Sweets' },
  { id: 'chips', labelId: 'Snack & Keripik', labelEn: 'Crispy Snack' },
  { id: 'box', labelId: 'Paket & Hamper', labelEn: 'Hamper Box' },
  { id: 'coldbrew', labelId: 'Cold Brew', labelEn: 'Cold Brew' },
];

export default function AddProductModal({
  editingProduct = null,
  existingProducts = [],
  inventoryItems = [],
  categories = [],
  onSave,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const isEdit = Boolean(editingProduct);
  const submitLockRef = useRef(false);
  const localPreviewUrlRef = useRef('');

  const initialImageSource = useMemo(
    () => getProductImageSource(editingProduct),
    [editingProduct],
  );
  const storedProductImage = useProductImageSrc(editingProduct);

  const menuCategories = useMemo(
    () => categories.filter((c) => c.group === 'menu'),
    [categories],
  );

  const activeInventory = useMemo(
    () => inventoryItems.filter((item) => item.isActive !== false),
    [inventoryItems],
  );
  const invMap = useMemo(
    () => Object.fromEntries(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems],
  );

  const [formData, setFormData] = useState(() => ({
    id: editingProduct?.id || undefined,
    name: editingProduct?.name || '',
    sku: editingProduct?.sku || '',
    categoryId: editingProduct?.categoryId || menuCategories[0]?.id || 'kue_pastry',
    description: editingProduct?.description || '',
    sellingPrice: editingProduct?.sellingPrice || 35000,
    hpp: editingProduct?.hpp || 0,
    salesType: editingProduct?.salesType || 'ready',
    iconKey: editingProduct?.iconKey || 'pie',
    yieldQuantity: 1,
    yieldUnit: 'Porsi',
    recipeIngredients: [],
  }));

  const [imageTab, setImageTab] = useState(() =>
    initialImageSource.mode === 'url' ? 'url' : 'upload',
  );
  const [activeImageSource, setActiveImageSource] = useState(
    () => initialImageSource.mode,
  );
  const [uploadDraft, setUploadDraft] = useState(() =>
    initialImageSource.mode === 'upload'
      ? {
          file: null,
          localPreviewUrl: '',
          existingImageId: initialImageSource.imageId,
          fileName:
            initialImageSource.meta?.fileName ||
            (isId ? 'Foto produk tersimpan' : 'Saved product photo'),
          fileSize: initialImageSource.meta?.size || 0,
          mimeType: initialImageSource.meta?.mimeType || '',
        }
      : {
          file: null,
          localPreviewUrl: '',
          existingImageId: null,
          fileName: '',
          fileSize: 0,
          mimeType: '',
        },
  );
  const [urlDraft, setUrlDraft] = useState(() =>
    initialImageSource.mode === 'url' ? initialImageSource.url : '',
  );
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [urlError, setUrlError] = useState('');

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (localPreviewUrlRef.current) {
        URL.revokeObjectURL(localPreviewUrlRef.current);
        localPreviewUrlRef.current = '';
      }
    };
  }, []);

  const effectiveUploadPreviewUrl = uploadDraft.file
    ? uploadDraft.localPreviewUrl
    : uploadDraft.existingImageId
      ? storedProductImage.src
      : '';

  const computedHpp = useMemo(() => {
    if (formData.recipeIngredients.length > 0) {
      return calculateRecipeHpp(
        {
          yieldQuantity: formData.yieldQuantity,
          ingredients: formData.recipeIngredients,
        },
        invMap,
      );
    }
    return Math.max(0, Number(formData.hpp) || 0);
  }, [
    formData.recipeIngredients,
    formData.yieldQuantity,
    formData.hpp,
    invMap,
  ]);

  const grossMargin = useMemo(
    () => calculateGrossMargin(formData.sellingPrice, computedHpp),
    [formData.sellingPrice, computedHpp],
  );

  const handleSelectImageFile = async (file) => {
    setUploadError('');
    setIsProcessingFile(true);
    try {
      const check = await validateImageFile(file, lang);
      if (!check.isValid) {
        setUploadError(check.error);
        return;
      }

      if (localPreviewUrlRef.current) {
        URL.revokeObjectURL(localPreviewUrlRef.current);
      }
      const nextPreviewUrl = URL.createObjectURL(file);
      localPreviewUrlRef.current = nextPreviewUrl;

      setUploadDraft({
        file,
        localPreviewUrl: nextPreviewUrl,
        existingImageId: null,
        fileName: check.fileName,
        fileSize: check.size,
        mimeType: check.detectedMime,
      });
      setActiveImageSource('upload');
      setSubmitError('');
    } finally {
      setIsProcessingFile(false);
    }
  };

  const handleRemoveUpload = () => {
    if (localPreviewUrlRef.current) {
      URL.revokeObjectURL(localPreviewUrlRef.current);
      localPreviewUrlRef.current = '';
    }
    setUploadDraft({
      file: null,
      localPreviewUrl: '',
      existingImageId: null,
      fileName: '',
      fileSize: 0,
      mimeType: '',
    });
    setUploadError('');
    if (activeImageSource === 'upload') {
      const trimmedUrl = urlDraft.trim();
      if (trimmedUrl && validateProductImageUrl(trimmedUrl, lang).isValid) {
        setActiveImageSource('url');
      } else {
        setActiveImageSource('none');
      }
    }
  };

  const handleChangeUrl = (nextUrl) => {
    setUrlDraft(nextUrl);
    setSubmitError('');
    const trimmed = String(nextUrl ?? '').trim();
    if (!trimmed) {
      setUrlError('');
      if (activeImageSource === 'url') {
        if (uploadDraft.file || uploadDraft.existingImageId) {
          setActiveImageSource('upload');
        } else {
          setActiveImageSource('none');
        }
      }
      return;
    }

    const check = validateProductImageUrl(trimmed, lang);
    setActiveImageSource('url');
    setUrlError(check.isValid ? '' : check.error);
  };

  const handleRemoveUrl = () => {
    setUrlDraft('');
    setUrlError('');
    if (activeImageSource === 'url') {
      if (uploadDraft.file || uploadDraft.existingImageId) {
        setActiveImageSource('upload');
      } else {
        setActiveImageSource('none');
      }
    }
  };

  const handleActivateSource = (source) => {
    if (source === 'upload' && (uploadDraft.file || uploadDraft.existingImageId)) {
      setActiveImageSource('upload');
    } else if (source === 'url' && urlDraft.trim()) {
      const check = validateProductImageUrl(urlDraft, lang);
      setUrlError(check.isValid ? '' : check.error);
      setActiveImageSource('url');
    }
  };

  const handleAddIngredientRow = () => {
    const firstItem = activeInventory[0];
    if (!firstItem) return;
    const allowedUnits = getCompatibleRecipeUnits(firstItem.unit);
    setFormData((prev) => ({
      ...prev,
      recipeIngredients: [
        ...prev.recipeIngredients,
        {
          inventoryItemId: firstItem.id,
          quantity: allowedUnits.includes('g') ? 100 : 1,
          unit: allowedUnits[0] || firstItem.unit,
        },
      ],
    }));
  };

  const handleUpdateIngredientRow = (idx, patch) => {
    setFormData((prev) => ({
      ...prev,
      recipeIngredients: prev.recipeIngredients.map((row, i) => {
        if (i !== idx) return row;
        const nextRow = { ...row, ...patch };
        if (patch.inventoryItemId) {
          const item = invMap[patch.inventoryItemId];
          const units = getCompatibleRecipeUnits(item?.unit);
          nextRow.unit = units[0] || item?.unit || 'g';
        }
        return nextRow;
      }),
    }));
  };

  const handleRemoveIngredientRow = (idx) => {
    setFormData((prev) => ({
      ...prev,
      recipeIngredients: prev.recipeIngredients.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || isProcessingFile || submitLockRef.current) return;

    let imagePayload;
    if (
      activeImageSource === 'upload' &&
      (uploadDraft.file || uploadDraft.existingImageId)
    ) {
      imagePayload = {
        imageSource: 'upload',
        imageFile: uploadDraft.file || null,
        imageId: uploadDraft.existingImageId || null,
        photoUrl: '',
      };
    } else if (activeImageSource === 'url' && urlDraft.trim()) {
      const urlCheck = validateProductImageUrl(urlDraft, lang);
      if (!urlCheck.isValid) {
        setImageTab('url');
        setUrlError(urlCheck.error);
        return;
      }
      imagePayload = {
        imageSource: 'url',
        photoUrl: urlCheck.normalizedUrl,
        imageId: null,
        imageFile: null,
      };
    } else {
      imagePayload = {
        imageSource: 'none',
        photoUrl: '',
        imageId: null,
        imageFile: null,
      };
    }

    const payload = {
      ...formData,
      ...imagePayload,
      hpp: computedHpp,
      lang,
    };

    const validation = validateProductForm(
      payload,
      existingProducts,
      inventoryItems,
      lang,
    );
    if (!validation.isValid) {
      setErrors(validation.errors);
      if (validation.errors.photoUrl) {
        setImageTab('url');
        setUrlError(validation.errors.photoUrl);
      }
      return;
    }

    setErrors({});
    setSubmitError('');
    setIsSubmitting(true);
    submitLockRef.current = true;
    try {
      await onSave(payload, isEdit);
      onClose();
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isId ? 'Gagal menyimpan produk menu.' : 'Failed to save menu product.'),
      );
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const selectedIconLabel = useMemo(() => {
    const found = ICON_OPTIONS.find((opt) => opt.id === formData.iconKey);
    if (!found) return formData.iconKey;
    return isId ? found.labelId : found.labelEn;
  }, [formData.iconKey, isId]);

  return (
    <InventoryModalShell
      titleId="add-product-modal-title"
      title={
        isEdit
          ? `Edit Menu: ${editingProduct.name}`
          : isId
            ? 'Tambah Menu Produk Baru'
            : 'Add New Menu Product'
      }
      subtitle={
        isId
          ? 'Atur harga jual, jenis ketersediaan, dan komposisi resep HPP produk gerai.'
          : 'Configure selling price, availability type, and recipe COGS for this outlet menu.'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="prd-name-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Nama Menu Produk' : 'Menu Product Name'} *
            </label>
            <input
              id="prd-name-input"
              type="text"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder={
                isId
                  ? 'Contoh: Pie Labu Madu Special'
                  : 'Example: Honey Pumpkin Pie Special'
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.name && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="prd-sku-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Kode SKU (Opsional / Otomatis)' : 'SKU Code (Optional / Auto)'}
            </label>
            <input
              id="prd-sku-input"
              type="text"
              value={formData.sku}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, sku: e.target.value.toUpperCase() }))
              }
              placeholder={
                isId
                  ? 'Otomatis dibuat saat disimpan (MNU-XXXX)'
                  : 'Auto-generated on save (MNU-XXXX)'
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-bold uppercase tabular-nums text-[var(--app-text-primary)] placeholder:font-medium placeholder:normal-case placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.sku && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.sku}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="prd-cat-select"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Kategori' : 'Category'} *
            </label>
            <select
              id="prd-cat-select"
              value={formData.categoryId}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, categoryId: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              {menuCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {isId ? cat.labelId : cat.labelEn}
                </option>
              ))}
            </select>
            {errors.categoryId && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.categoryId}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="prd-price-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Harga Jual Gerai (Rp)' : 'Selling Price (Rp)'} *
            </label>
            <input
              id="prd-price-input"
              type="text"
              inputMode="numeric"
              value={formData.sellingPrice ? String(formData.sellingPrice) : ''}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  sellingPrice: parseRupiahInput(e.target.value),
                }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-extrabold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.sellingPrice && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.sellingPrice}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="prd-sales-type"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Jenis Penjualan & Status' : 'Sales Type & Status'}
            </label>
            <select
              id="prd-sales-type"
              value={formData.salesType}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, salesType: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="ready">{isId ? 'Siap Saji (Aktif)' : 'Ready to Serve (Active)'}</option>
              <option value="preorder">Pre-order</option>
              <option value="inactive">{isId ? 'Tidak Aktif (Arsip)' : 'Inactive (Archived)'}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="prd-icon-select"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Ikon Tampilan Katalog' : 'Catalog Thumbnail Icon'}
            </label>
            <select
              id="prd-icon-select"
              value={formData.iconKey}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, iconKey: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              {ICON_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {isId ? opt.labelId : opt.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <div className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3">
              <ProductThumbnail iconKey={formData.iconKey} size="xs" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[var(--app-text-primary)]">
                  {selectedIconLabel}
                </p>
                <p className="truncate text-[10px] text-[var(--app-text-secondary)]">
                  {isId ? 'Ikon fallback tanpa foto' : 'Fallback icon without photo'}
                </p>
              </div>
            </div>
          </div>

          <ProductImageField
            activeTab={imageTab}
            onChangeTab={setImageTab}
            activeSource={activeImageSource}
            onActivateSource={handleActivateSource}
            uploadDraft={{
              ...uploadDraft,
              previewUrl: effectiveUploadPreviewUrl,
              isStored: Boolean(uploadDraft.existingImageId && !uploadDraft.file),
            }}
            urlDraft={urlDraft}
            onSelectFile={handleSelectImageFile}
            onRemoveUpload={handleRemoveUpload}
            onChangeUrl={handleChangeUrl}
            onRemoveUrl={handleRemoveUrl}
            isProcessingFile={isProcessingFile}
            isUploading={isSubmitting && activeImageSource === 'upload' && Boolean(uploadDraft.file)}
            uploadError={uploadError}
            urlError={urlError}
            fallbackIconKey={formData.iconKey}
            lang={lang}
          />

          <div className="sm:col-span-2">
            <label
              htmlFor="prd-desc-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Deskripsi Menu' : 'Menu Description'}
            </label>
            <textarea
              id="prd-desc-input"
              rows={2}
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder={
                isId
                  ? 'Catatan singkat rasa, ukuran porsi, atau kemasan produk...'
                  : 'Short description of portion size, ingredients, or packaging...'
              }
              className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>
        </div>

        {/* Inline Recipe & HPP Estimator */}
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-extrabold text-[var(--app-text-primary)]">
                {isId ? 'Resep Bahan Baku & Estimasi HPP' : 'Recipe Ingredients & Estimated COGS'}
              </h4>
              <p className="text-[11px] text-[var(--app-text-secondary)]">
                {isId
                  ? 'Tambahkan bahan dari inventaris agar HPP dan pemotongan stok POS terhitung otomatis.'
                  : 'Link ingredients from inventory to auto-calculate COGS and deduct POS stock.'}
              </p>
            </div>

            {!isEdit && (
              <button
                type="button"
                onClick={handleAddIngredientRow}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-1.5 text-xs font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Tambah Bahan' : 'Add Ingredient'}</span>
              </button>
            )}
          </div>

          {formData.recipeIngredients.length > 0 ? (
            <div className="mt-3 space-y-2">
              {formData.recipeIngredients.map((row, idx) => {
                const invItem = invMap[row.inventoryItemId];
                const units = getCompatibleRecipeUnits(invItem?.unit || 'g');
                const rowCost = calculateIngredientCost(row, invItem);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-2.5 sm:grid-cols-12 sm:items-center"
                  >
                    <select
                      aria-label={isId ? 'Pilih bahan' : 'Select ingredient'}
                      value={row.inventoryItemId}
                      onChange={(e) =>
                        handleUpdateIngredientRow(idx, {
                          inventoryItemId: e.target.value,
                        })
                      }
                      className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none sm:col-span-5"
                    >
                      {activeInventory.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({formatRupiah(item.costPerUnit, false)}/{item.unit})
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      aria-label={isId ? 'Takaran' : 'Quantity'}
                      value={row.quantity}
                      onChange={(e) =>
                        handleUpdateIngredientRow(idx, {
                          quantity: e.target.value,
                        })
                      }
                      className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-bold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none sm:col-span-2"
                    />

                    <select
                      aria-label={isId ? 'Satuan takaran' : 'Unit'}
                      value={row.unit}
                      onChange={(e) =>
                        handleUpdateIngredientRow(idx, { unit: e.target.value })
                      }
                      className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none sm:col-span-2"
                    >
                      {units.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>

                    <span className="text-right text-xs font-bold text-[var(--app-text-primary)] tabular-nums sm:col-span-2">
                      {formatRupiah(rowCost, true)}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleRemoveIngredientRow(idx)}
                      aria-label={isId ? 'Hapus baris bahan' : 'Remove ingredient'}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--app-danger-text)] hover:bg-[var(--app-danger-bg)] sm:col-span-1"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
              {errors.recipeIngredients && (
                <p className="text-xs font-semibold text-[var(--app-danger-text)]">
                  {errors.recipeIngredients}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-3">
              <label
                htmlFor="prd-manual-hpp"
                className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Estimasi HPP Manual (Rp)' : 'Manual Estimated COGS (Rp)'}
              </label>
              <input
                id="prd-manual-hpp"
                type="text"
                inputMode="numeric"
                value={formData.hpp ? String(formData.hpp) : ''}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    hpp: parseRupiahInput(e.target.value),
                  }))
                }
                placeholder="15000"
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-bold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              />
            </div>
          )}

          {/* Margin Summary Preview */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2.5 text-xs">
            <div>
              <span className="text-[var(--app-text-secondary)]">
                {isId ? 'Estimasi HPP:' : 'Est. COGS:'}{' '}
              </span>
              <span className="font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                {formatRupiah(computedHpp, true)}
              </span>
            </div>
            <div>
              <span className="text-[var(--app-text-secondary)]">
                {isId ? 'Laba Kotor:' : 'Gross Profit:'}{' '}
              </span>
              <span className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {formatRupiah(Math.max(0, formData.sellingPrice - computedHpp), true)}
              </span>
            </div>
            <span className="rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--app-success-text)] tabular-nums">
              Margin {grossMargin}%
            </span>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSubmitting || isProcessingFile}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>
              {isEdit
                ? isId
                  ? 'Simpan Perubahan Menu'
                  : 'Save Menu Changes'
                : isId
                  ? 'Simpan Menu ke Katalog'
                  : 'Save Menu to Catalog'}
            </span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}
