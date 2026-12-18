import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ImagePlus,
  Loader2,
  X,
} from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import { getCategoryIcon } from '../../utils/categoryIcons';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import {
  calculateGrossMargin,
  calculateProductProfit,
} from '../../utils/inventoryCalculations';
import {
  removeProductImageByUrl,
  uploadProductImage,
  validateProductImageFile,
} from '../../utils/productImageUpload';
import { validateProductForm } from '../../utils/stockValidation';
import InventoryModalShell from './InventoryModalShell';

function renderProductPreviewIcon(name, category) {
  return React.createElement(getCategoryIcon(name || category, 'income'), {
    size: 28,
    className:
      'h-7 w-7 text-[var(--app-primary)] dark:text-[var(--app-primary-accent)]',
  });
}

const CORE_MENU_CATEGORIES = [
  { id: 'Penjualan Brownies', group: 'menu', labelId: 'Penjualan Brownies', labelEn: 'Brownies Sales' },
  { id: 'Penjualan Eggroll', group: 'menu', labelId: 'Penjualan Eggroll', labelEn: 'Eggroll Sales' },
  { id: 'Penjualan Kecimpring', group: 'menu', labelId: 'Penjualan Kecimpring', labelEn: 'Kecimpring Sales' },
  { id: 'Penjualan Opak', group: 'menu', labelId: 'Penjualan Opak', labelEn: 'Opak Sales' },
  { id: 'Penjualan Stik', group: 'menu', labelId: 'Penjualan Stik', labelEn: 'Stik Sales' },
];

export default function AddProductModal({
  editingProduct = null,
  existingProducts = [],
  inventoryItems = [],
  categories = [],
  canManagePhoto = true,
  onAddCategory,
  onSave,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const isEdit = Boolean(editingProduct);
  const submitLockRef = useRef(false);
  const fileInputRef = useRef(null);

  const [addedLocalCategories, setAddedLocalCategories] = useState([]);
  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatInput, setNewCatInput] = useState('');
  const [newCatError, setNewCatError] = useState('');
  const [showAdditional, setShowAdditional] = useState(false);

  const menuCategories = useMemo(() => {
    const merged = [...CORE_MENU_CATEGORIES];
    const seen = new Set(merged.map((c) => c.id.toLowerCase()));

    for (const c of categories) {
      if (c.group !== 'menu') continue;
      const cid = String(c.id || '').trim();
      if (!cid || seen.has(cid.toLowerCase())) continue;
      seen.add(cid.toLowerCase());
      merged.push(c);
    }

    for (const prod of existingProducts) {
      const rawCat = String(prod.category || prod.categoryId || '').trim();
      if (!rawCat || seen.has(rawCat.toLowerCase())) continue;
      seen.add(rawCat.toLowerCase());
      merged.push({ id: rawCat, group: 'menu', labelId: rawCat, labelEn: rawCat });
    }

    for (const c of addedLocalCategories) {
      if (!c?.id || seen.has(c.id.toLowerCase())) continue;
      seen.add(c.id.toLowerCase());
      merged.push(c);
    }

    return merged;
  }, [categories, existingProducts, addedLocalCategories]);

  const initialCategory =
    editingProduct?.category ||
    editingProduct?.categoryId ||
    menuCategories[0]?.id ||
    'Penjualan Brownies';

  const [formData, setFormData] = useState(() => ({
    id: editingProduct?.id || undefined,
    name: editingProduct?.name || '',
    category: initialCategory,
    categoryId: initialCategory,
    description: editingProduct?.description || '',
    sellingPrice:
      editingProduct && Number(editingProduct.sellingPrice) > 0
        ? Number(editingProduct.sellingPrice)
        : '',
    hpp:
      editingProduct && Number(editingProduct.buyPrice ?? editingProduct.hpp) > 0
        ? Number(editingProduct.buyPrice ?? editingProduct.hpp)
        : '',
    salesType:
      editingProduct?.isActive === false || editingProduct?.salesType === 'inactive'
        ? 'inactive'
        : editingProduct?.salesType || 'ready',
    trackStock: editingProduct?.trackStock !== false,
    stockQty: Number(editingProduct?.stock ?? editingProduct?.stockQty ?? 0),
    minStock: Number(editingProduct?.minStock ?? 10),
    unit: editingProduct?.unit || 'pcs',
    imageUrl: editingProduct?.imageUrl || null,
  }));

  const [pendingPhotoFile, setPendingPhotoFile] = useState(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [previewBroken, setPreviewBroken] = useState(false);

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitPhase, setSubmitPhase] = useState('idle');
  const isSubmitting = submitPhase !== 'idle';

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const activePreviewUrl = localPreviewUrl
    ? localPreviewUrl
    : !photoRemoved && formData.imageUrl && !previewBroken
      ? formData.imageUrl
      : null;

  const hasPhoto = Boolean(localPreviewUrl || (!photoRemoved && formData.imageUrl));
  const isProductActive = formData.salesType !== 'inactive';
  const activeStockUnit = String(formData.unit || 'pcs').trim() || 'pcs';
  const numericSellingPrice = Math.max(0, Math.round(Number(formData.sellingPrice) || 0));
  const numericHpp = Math.max(0, Math.round(Number(formData.hpp) || 0));
  const hasPriceInput = formData.sellingPrice !== '' || formData.hpp !== '';
  const productProfit = calculateProductProfit(numericSellingPrice, numericHpp);
  const productMarginPct = calculateGrossMargin(numericSellingPrice, numericHpp);
  const formattedMarginPct = isId
    ? String(productMarginPct).replace('.', ',')
    : String(productMarginPct);

  const handlePhotoFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !canManagePhoto) return;

    const validation = validateProductImageFile(file, lang);
    if (!validation.valid) {
      setPhotoError(validation.error);
      return;
    }

    setPhotoError('');
    setPreviewBroken(false);
    setPhotoRemoved(false);
    setPendingPhotoFile(file);
    setLocalPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const handleRemovePhoto = () => {
    if (!canManagePhoto || isSubmitting) return;
    setPhotoError('');
    setPreviewBroken(false);
    setPendingPhotoFile(null);
    setLocalPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setPhotoRemoved(true);
  };

  const handleAddInlineCategory = () => {
    const cleanName = String(newCatInput || '').trim();
    if (!cleanName) {
      setNewCatError(
        isId ? 'Nama kategori tidak boleh kosong.' : 'Category name is required.',
      );
      return;
    }
    const existingMatch = menuCategories.find(
      (c) =>
        c.id.toLowerCase() === cleanName.toLowerCase() ||
        String(c.labelId || '').toLowerCase() === cleanName.toLowerCase(),
    );
    if (existingMatch) {
      setFormData((prev) => ({
        ...prev,
        category: existingMatch.id,
        categoryId: existingMatch.id,
      }));
      setNewCatInput('');
      setNewCatOpen(false);
      setNewCatError('');
      return;
    }

    try {
      const created = onAddCategory
        ? onAddCategory(cleanName)
        : { id: cleanName, group: 'menu', labelId: cleanName, labelEn: cleanName };
      setAddedLocalCategories((prev) => [...prev, created]);
      setFormData((prev) => ({
        ...prev,
        category: created.id,
        categoryId: created.id,
      }));
      setNewCatInput('');
      setNewCatOpen(false);
      setNewCatError('');
    } catch (err) {
      setNewCatError(
        translateErrorMessage(err, {
          fallback: 'Gagal menambahkan kategori.',
          context: 'Add Product Category',
        }),
      );
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const resolvedBuyPrice = Math.max(0, Math.round(Number(formData.hpp) || 0));
    const payload = {
      ...formData,
      sellingPrice: Number(formData.sellingPrice) || 0,
      buyPrice: resolvedBuyPrice,
      hpp: resolvedBuyPrice,
      trackStock: true,
      stock: Math.max(0, Math.round(Number(formData.stockQty) || 0)),
      stockQty: Math.max(0, Math.round(Number(formData.stockQty) || 0)),
      minStock: Math.max(0, Math.round(Number(formData.minStock) || 0)),
      unit: activeStockUnit,
      isActive: formData.salesType !== 'inactive',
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
      if (validation.errors.salesType) {
        setShowAdditional(true);
      }
      return;
    }

    setErrors({});
    setSubmitError('');
    setPhotoError('');
    submitLockRef.current = true;

    const previousImageUrl = editingProduct?.imageUrl || null;
    let nextImageUrl = photoRemoved ? null : formData.imageUrl || null;
    let newlyUploadedUrl = null;

    try {
      if (pendingPhotoFile && canManagePhoto) {
        setSubmitPhase('uploading');
        const uploaded = await uploadProductImage(pendingPhotoFile, {
          menuId: formData.id || formData.name,
          lang,
        });
        nextImageUrl = uploaded.publicUrl;
        newlyUploadedUrl = uploaded.publicUrl;
      }

      setSubmitPhase('saving');
      await onSave({ ...payload, imageUrl: nextImageUrl }, isEdit);

      if (previousImageUrl && previousImageUrl !== nextImageUrl) {
        void removeProductImageByUrl(previousImageUrl);
      }
      onClose();
    } catch (err) {
      if (newlyUploadedUrl) {
        void removeProductImageByUrl(newlyUploadedUrl);
      }
      setSubmitError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyimpan produk.',
          context: 'Save Product',
        }),
      );
    } finally {
      setSubmitPhase('idle');
      submitLockRef.current = false;
    }
  };

  const submitButtonLabel =
    submitPhase === 'uploading'
      ? isId
        ? 'Mengunggah foto...'
        : 'Uploading photo...'
      : submitPhase === 'saving'
        ? isId
          ? 'Menyimpan...'
          : 'Saving...'
        : isId
          ? 'Simpan Produk'
          : 'Save Product';

  return (
    <InventoryModalShell
      titleId="add-product-modal-title"
      title={
        isEdit
          ? isId
            ? 'Edit Produk'
            : 'Edit Product'
          : isId
            ? 'Tambah Produk'
            : 'Add Product'
      }
      maxWidthClass="max-w-xl"
      disableEscapeClose={isSubmitting}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] disabled:opacity-50"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            form="add-product-form"
            disabled={isSubmitting}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
          >
            {isSubmitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>{submitButtonLabel}</span>
          </button>
        </div>
      }
      onClose={isSubmitting ? () => {} : onClose}
    >
      <form
        id="add-product-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Row 1: Compact Photo Box + Nama Produk & Kategori */}
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start">
          <div className="flex shrink-0 flex-row items-center gap-3 sm:w-28 sm:flex-col sm:items-stretch sm:gap-2">
            <div
              className={`relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border sm:h-24 sm:w-full ${
                activePreviewUrl
                  ? 'border-[var(--app-border)] bg-[var(--app-card-bg)]'
                  : 'border-[var(--app-primary-border)]/50 bg-[var(--app-primary-light)]/80'
              }`}
            >
              {activePreviewUrl ? (
                <>
                  <img
                    src={activePreviewUrl}
                    alt={formData.name || (isId ? 'Foto produk' : 'Product photo')}
                    onError={() => setPreviewBroken(true)}
                    className="h-full w-full object-cover"
                  />
                  {canManagePhoto && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      disabled={isSubmitting}
                      title={isId ? 'Hapus foto' : 'Remove photo'}
                      aria-label={isId ? 'Hapus foto' : 'Remove photo'}
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-[var(--app-danger)]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </>
              ) : (
                renderProductPreviewIcon(formData.name, formData.category)
              )}
            </div>

            {canManagePhoto && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoFileChange}
                  disabled={isSubmitting}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSubmitting}
                  className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] disabled:opacity-50"
                >
                  <ImagePlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {hasPhoto
                      ? isId
                        ? 'Ganti Foto'
                        : 'Change Photo'
                      : isId
                        ? 'Pilih Foto'
                        : 'Choose Photo'}
                  </span>
                </button>
                {photoError && (
                  <p
                    role="alert"
                    className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]"
                  >
                    {photoError}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <label
                htmlFor="prd-name-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Nama Produk' : 'Product Name'} *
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
                    ? 'Contoh: Brownies, Eggroll, atau Stik'
                    : 'Example: Brownies, Eggroll, or Stik'
                }
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="prd-cat-select"
                  className="text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Kategori' : 'Category'} *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setNewCatOpen((prev) => !prev);
                    setNewCatError('');
                  }}
                  className="text-[11px] font-bold text-[var(--app-primary-accent)] hover:underline"
                >
                  {newCatOpen
                    ? isId
                      ? 'Tutup'
                      : 'Close'
                    : isId
                      ? '+ Baru'
                      : '+ New'}
                </button>
              </div>
              <select
                id="prd-cat-select"
                value={formData.categoryId}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    category: e.target.value,
                    categoryId: e.target.value,
                  }))
                }
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              >
                {menuCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isId ? cat.labelId : cat.labelEn}
                  </option>
                ))}
              </select>
              {newCatOpen && (
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newCatInput}
                    onChange={(e) => {
                      setNewCatInput(e.target.value);
                      setNewCatError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddInlineCategory();
                      }
                    }}
                    placeholder={isId ? 'Nama kategori...' : 'Category name...'}
                    className="h-9 min-w-0 flex-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddInlineCategory}
                    className="h-9 shrink-0 rounded-xl bg-[var(--app-primary)] px-3 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
                  >
                    {isId ? 'Tambah' : 'Add'}
                  </button>
                </div>
              )}
              {newCatError && (
                <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                  {newCatError}
                </p>
              )}
              {errors.categoryId && (
                <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                  {errors.categoryId}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Harga Jual (Rp) & Harga Beli (Rp) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="prd-price-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Harga Jual (Rp)' : 'Selling Price (Rp)'} *
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--app-text-muted)]">
                Rp
              </span>
              <input
                id="prd-price-input"
                type="text"
                inputMode="numeric"
                value={formatThousandDots(formData.sellingPrice)}
                onChange={(e) => {
                  const parsed = parseRupiahInput(e.target.value);
                  setFormData((prev) => ({
                    ...prev,
                    sellingPrice: parsed > 0 ? parsed : '',
                  }));
                }}
                placeholder="18.500"
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-3 text-sm font-extrabold tabular-nums text-[var(--app-text-primary)] placeholder:font-semibold placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              />
            </div>
            {errors.sellingPrice && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.sellingPrice}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="prd-cost-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Harga Beli (Rp)' : 'Buy Price (Rp)'}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--app-text-muted)]">
                Rp
              </span>
              <input
                id="prd-cost-input"
                type="text"
                inputMode="numeric"
                value={formatThousandDots(formData.hpp)}
                onChange={(e) => {
                  const parsed = parseRupiahInput(e.target.value);
                  setFormData((prev) => ({
                    ...prev,
                    hpp: parsed > 0 ? parsed : '',
                  }));
                }}
                placeholder="15.000"
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-3 text-sm font-extrabold tabular-nums text-[var(--app-text-primary)] placeholder:font-semibold placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              />
            </div>
            {errors.hpp && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.hpp}
              </p>
            )}
          </div>
        </div>

        {/* Live Profit Preview (Harga Jual - Harga Beli) */}
        <div
          aria-live="polite"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
            !hasPriceInput
              ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70'
              : productProfit < 0
                ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)]'
                : productProfit > 0
                  ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)]'
                  : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70'
          }`}
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--app-text-primary)]">
              {isId
                ? `Profit per unit (${activeStockUnit})`
                : `Profit per unit (${activeStockUnit})`}
            </p>
            <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {isId
                ? 'Harga Jual − Harga Beli'
                : 'Selling Price − Buy Price'}
            </p>
          </div>
          <div className="flex items-center gap-2 text-right">
            <span
              className={`text-sm font-extrabold tabular-nums ${
                !hasPriceInput || productProfit === 0
                  ? 'text-[var(--app-text-primary)]'
                  : productProfit < 0
                    ? 'text-[var(--app-danger-text)]'
                    : 'text-[var(--app-success-text)]'
              }`}
            >
              {formatRupiah(productProfit)}
            </span>
            {numericSellingPrice > 0 && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                  productProfit < 0
                    ? 'border-[var(--app-danger-border)] bg-[var(--app-card-bg)] text-[var(--app-danger-text)]'
                    : 'border-[var(--app-success-border)] bg-[var(--app-card-bg)] text-[var(--app-success-text)]'
                }`}
              >
                {productProfit < 0
                  ? `${isId ? 'Rugi' : 'Loss'} ${formattedMarginPct}%`
                  : `Margin ${formattedMarginPct}%`}
              </span>
            )}
          </div>
        </div>

        {/* Row 3: Stok Awal/Stok | Stok Minimal | Satuan */}
        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label
              htmlFor="prd-stock-qty"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isEdit
                ? isId
                  ? 'Stok'
                  : 'Stock'
                : isId
                  ? 'Stok Awal'
                  : 'Initial Stock'}
            </label>
            <input
              id="prd-stock-qty"
              type="number"
              min="0"
              step="1"
              value={formData.stockQty}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  stockQty: Math.max(0, Math.round(Number(e.target.value) || 0)),
                }))
              }
              className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-bold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="prd-min-stock"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Stok Minimal' : 'Min Stock'}
            </label>
            <input
              id="prd-min-stock"
              type="number"
              min="0"
              step="1"
              value={formData.minStock}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  minStock: Math.max(0, Math.round(Number(e.target.value) || 0)),
                }))
              }
              className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-bold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="prd-stock-unit"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Satuan' : 'Unit'}
            </label>
            <select
              id="prd-stock-unit"
              value={formData.unit}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  unit: e.target.value,
                }))
              }
              className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="pcs">pcs</option>
              <option value="pack">pack</option>
              <option value="box">box</option>
              <option value="bks">bks</option>
              <option value="porsi">porsi</option>
            </select>
          </div>
        </div>

        {/* Collapsible Additional Details */}
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/55">
          <button
            type="button"
            onClick={() => setShowAdditional((prev) => !prev)}
            aria-expanded={showAdditional}
            className="flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs font-bold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-surface-secondary)]"
          >
            <span>{isId ? '+ Detail Tambahan' : '+ Additional Details'}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showAdditional ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {showAdditional && (
            <div className="space-y-3.5 border-t border-[var(--app-divider)] p-3.5">
              {/* Compact Active / Inactive Toggle */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-[var(--app-text-primary)]">
                  Status
                </span>
                <div
                  role="group"
                  aria-label={isId ? 'Status produk' : 'Product status'}
                  className="inline-flex rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-0.5"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        salesType:
                          editingProduct?.salesType === 'preorder'
                            ? 'preorder'
                            : 'ready',
                      }))
                    }
                    aria-pressed={isProductActive}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                      isProductActive
                        ? 'bg-[var(--app-primary)] text-white shadow-2xs'
                        : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                    }`}
                  >
                    {isId ? 'Aktif' : 'Active'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        salesType: 'inactive',
                      }))
                    }
                    aria-pressed={!isProductActive}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                      !isProductActive
                        ? 'bg-[var(--app-text-primary)] text-[var(--app-card-bg)] shadow-2xs'
                        : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                    }`}
                  >
                    {isId ? 'Nonaktif' : 'Inactive'}
                  </button>
                </div>
              </div>

              {/* Catatan Produk */}
              <div>
                <label
                  htmlFor="prd-desc-input"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Catatan Produk' : 'Product Notes'}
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
                      ? 'Varian rasa, kemasan, atau keterangan singkat...'
                      : 'Flavor notes, packaging, or short details...'
                  }
                  className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-2.5 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
      </form>
    </InventoryModalShell>
  );
}
