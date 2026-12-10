import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ImagePlus, Loader2, Plus, Trash2 } from 'lucide-react';
import { getCategoryIcon } from '../../utils/categoryIcons';
import { formatRupiah, parseRupiahInput } from '../../utils/currency';
import {
  calculateGrossMargin,
  calculateIngredientCost,
  calculateRecipeHpp,
  getCompatibleRecipeUnits,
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
    size: 32,
    className:
      'h-8 w-8 text-[var(--app-primary)] dark:text-[var(--app-primary-accent)]',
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
  lang,
}) {
  const isId = lang === 'ID';
  const isEdit = Boolean(editingProduct);
  const submitLockRef = useRef(false);
  const fileInputRef = useRef(null);

  const [addedLocalCategories, setAddedLocalCategories] = useState([]);
  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatInput, setNewCatInput] = useState('');
  const [newCatError, setNewCatError] = useState('');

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

  const activeInventory = useMemo(
    () => inventoryItems.filter((item) => item.isActive !== false),
    [inventoryItems],
  );
  const invMap = useMemo(
    () => Object.fromEntries(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems],
  );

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
    hpp: editingProduct?.hpp || 0,
    salesType:
      editingProduct?.isActive === false
        ? 'inactive'
        : editingProduct?.salesType || 'ready',
    trackStock: editingProduct?.trackStock !== false,
    stockQty: Number(editingProduct?.stock ?? editingProduct?.stockQty ?? 0),
    minStock: Number(editingProduct?.minStock ?? 10),
    unit: editingProduct?.unit || 'pcs',
    imageUrl: editingProduct?.imageUrl || null,
    yieldQuantity: 1,
    yieldUnit: 'Porsi',
    recipeIngredients: [],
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
        err?.message ||
          (isId ? 'Gagal menambahkan kategori.' : 'Failed to add category.'),
      );
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const payload = {
      ...formData,
      sellingPrice: Number(formData.sellingPrice) || 0,
      hpp: computedHpp,
      trackStock: true,
      stock: Math.max(0, Math.round(Number(formData.stockQty) || 0)),
      stockQty: Math.max(0, Math.round(Number(formData.stockQty) || 0)),
      minStock: Math.max(0, Math.round(Number(formData.minStock) || 0)),
      unit: String(formData.unit || 'pcs').trim() || 'pcs',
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
        err?.message ||
          (isId ? 'Gagal menyimpan produk menu.' : 'Failed to save menu product.'),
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
        : isEdit
          ? isId
            ? 'Simpan Perubahan Menu'
            : 'Save Menu Changes'
          : isId
            ? 'Simpan Menu ke Katalog'
            : 'Save Menu to Catalog';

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
          ? 'Atur harga jual, kategori, ketersediaan, dan komposisi HPP produk toko.'
          : 'Configure selling price, category, availability, and recipe COGS for this store product.'
      }
      disableEscapeClose={isSubmitting}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] disabled:opacity-50"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            form="add-product-form"
            disabled={isSubmitting}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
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

        {/* Compact Horizontal Product Photo Block */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/55 p-3">
          <div
            className={`relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border ${
              activePreviewUrl
                ? 'border-[var(--app-border)] bg-[var(--app-card-bg)]'
                : 'border-[var(--app-primary-border)]/50 bg-[var(--app-primary-light)]/80'
            }`}
          >
            {activePreviewUrl ? (
              <img
                src={activePreviewUrl}
                alt={formData.name || (isId ? 'Pratinjau foto produk' : 'Product photo preview')}
                onError={() => setPreviewBroken(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              renderProductPreviewIcon(formData.name, formData.category)
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[var(--app-text-primary)]">
              {isId ? 'Foto Produk' : 'Product Photo'}{' '}
              <span className="font-medium text-[var(--app-text-muted)]">
                ({isId ? 'Opsional' : 'Optional'})
              </span>
            </p>

            {canManagePhoto && (
              <div className="mt-2 flex flex-wrap items-center gap-2.5">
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
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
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

                {hasPhoto && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    disabled={isSubmitting}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-[var(--app-danger-text)] transition-colors hover:bg-[var(--app-danger-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-danger)] disabled:opacity-50"
                  >
                    {isId ? 'Hapus Foto' : 'Remove Photo'}
                  </button>
                )}
              </div>
            )}

            <p className="mt-1.5 text-[11px] text-[var(--app-text-secondary)]">
              {isId
                ? 'Format JPG, PNG, atau WebP • Otomatis dikompres agar ringan.'
                : 'JPG, PNG, or WebP • Automatically compressed for fast POS loading.'}
            </p>

            {photoError && (
              <p
                role="alert"
                className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]"
              >
                {photoError}
              </p>
            )}
          </div>
        </div>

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
                  ? 'Contoh: Brownies, Eggroll, atau Stik'
                  : 'Example: Brownies, Eggroll, or Stik'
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
                    ? '+ Kategori Baru'
                    : '+ New Category'}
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
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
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
                  placeholder={isId ? 'Misal: Penjualan Kue Basah' : 'New category...'}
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

          <div>
            <label
              htmlFor="prd-price-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Harga Jual (Rp)' : 'Selling Price (Rp)'} *
            </label>
            <input
              id="prd-price-input"
              type="text"
              inputMode="numeric"
              value={formData.sellingPrice ? String(formData.sellingPrice) : ''}
              onChange={(e) => {
                const parsed = parseRupiahInput(e.target.value);
                setFormData((prev) => ({
                  ...prev,
                  sellingPrice: parsed > 0 ? parsed : '',
                }));
              }}
              placeholder={isId ? 'Contoh: 18500' : 'Example: 18500'}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-extrabold tabular-nums text-[var(--app-text-primary)] placeholder:font-semibold placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.sellingPrice && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.sellingPrice}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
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

          <div className="sm:col-span-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <div>
                <span className="block text-xs font-bold text-[var(--app-text-primary)]">
                  {isId ? 'Stok Produk Jadi Siap Jual' : 'Finished Product Stock'}
                </span>
                <span className="block text-[11px] text-[var(--app-text-secondary)]">
                  {isId
                    ? 'Stok produk otomatis berkurang per unit terjual dan terhubung ke indikator Dashboard.'
                    : 'Product stock deducts automatically per sold unit and syncs with Dashboard highlights.'}
                </span>
              </div>
              <span className="rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--app-success-text)]">
                {isId ? 'Aktif Otomatis' : 'Always Active'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="prd-stock-qty"
                  className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Stok Tersedia' : 'Available Stock'}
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
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-bold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prd-min-stock"
                  className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Batas Minimum Stok' : 'Minimum Stock Alert'}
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
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-bold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prd-stock-unit"
                  className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Satuan Produk' : 'Display Unit'}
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
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                >
                  <option value="pcs">pcs</option>
                  <option value="bks">bks</option>
                  <option value="box">box</option>
                  <option value="pack">pack</option>
                  <option value="porsi">porsi</option>
                </select>
              </div>
            </div>
          </div>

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
                  ? 'Catatan singkat rasa, berat bersih, atau kemasan produk (misal: Kemasan 200gr)...'
                  : 'Short description of flavor, net weight, or packaging (e.g., 200gr Pack)...'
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
      </form>
    </InventoryModalShell>
  );
}
