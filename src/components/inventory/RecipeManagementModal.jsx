import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  History,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatRupiah, parseRupiahInput } from '../../utils/currency';
import {
  calculateGrossMargin,
  calculateIngredientCost,
  calculateRecipeHpp,
  calculateRecommendedSellingPrice,
  getCompatibleRecipeUnits,
} from '../../utils/inventoryCalculations';
import { validateRecipeForm } from '../../utils/stockValidation';
import { formatWibDateTimeDisplay } from '../../utils/transactionValidation';
import { ProductThumbnail } from '../dashboard/CulinaryIcons';
import InventoryModalShell from './InventoryModalShell';

export default function RecipeManagementModal({
  initialProduct = null,
  products = [],
  recipes = [],
  inventoryItems = [],
  onSaveRecipe,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const submitLockRef = useRef(false);

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive !== false),
    [products],
  );
  const activeInventory = useMemo(
    () => inventoryItems.filter((i) => i.isActive !== false),
    [inventoryItems],
  );
  const invMap = useMemo(
    () => Object.fromEntries(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems],
  );

  const initProduct = initialProduct || activeProducts[0];
  const findRecipeForProduct = (prodId) =>
    recipes.find((r) => r.productId === prodId) || null;

  const buildFormForProduct = (prod) => {
    const existing = findRecipeForProduct(prod?.id);
    return {
      id: existing?.id || undefined,
      productId: prod?.id || '',
      name: existing?.name || prod?.name || '',
      yieldQuantity: existing?.yieldQuantity || 1,
      yieldUnit: existing?.yieldUnit || 'Box',
      isActive: existing ? existing.isActive !== false : true,
      ingredients: existing?.ingredients?.length
        ? existing.ingredients.map((ing) => ({ ...ing }))
        : activeInventory[0]
          ? [
              {
                inventoryItemId: activeInventory[0].id,
                quantity: 100,
                unit: getCompatibleRecipeUnits(activeInventory[0].unit)[0],
              },
            ]
          : [],
      sellingPrice: prod?.sellingPrice || 0,
      applySellingPrice: false,
      revisionNote: '',
    };
  };

  const [formData, setFormData] = useState(() => buildFormForProduct(initProduct));
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === formData.productId) || initProduct,
    [products, formData.productId, initProduct],
  );
  const existingRecipe = useMemo(
    () => recipes.find((r) => r.productId === formData.productId) || null,
    [recipes, formData.productId],
  );

  const handleSelectProduct = (nextProdId) => {
    const nextProd = products.find((p) => p.id === nextProdId);
    setFormData(buildFormForProduct(nextProd));
    setErrors({});
    setSubmitError('');
  };

  const liveHpp = useMemo(
    () =>
      calculateRecipeHpp(
        {
          yieldQuantity: formData.yieldQuantity,
          ingredients: formData.ingredients,
        },
        invMap,
      ),
    [formData.yieldQuantity, formData.ingredients, invMap],
  );

  const previousHpp = Number(selectedProduct?.hpp) || 0;
  const hppDiff = liveHpp - previousHpp;
  const effectivePrice = formData.applySellingPrice
    ? Number(formData.sellingPrice) || 0
    : Number(selectedProduct?.sellingPrice) || 0;
  const estimatedMargin = calculateGrossMargin(effectivePrice, liveHpp);
  const recommendedPrice = calculateRecommendedSellingPrice(liveHpp, 55);

  const handleAddIngredient = () => {
    const used = new Set(formData.ingredients.map((i) => i.inventoryItemId));
    const candidate =
      activeInventory.find((i) => !used.has(i.id)) || activeInventory[0];
    if (!candidate) return;
    const units = getCompatibleRecipeUnits(candidate.unit);
    setFormData((prev) => ({
      ...prev,
      ingredients: [
        ...prev.ingredients,
        {
          inventoryItemId: candidate.id,
          quantity: units.includes('g') ? 50 : 1,
          unit: units[0] || candidate.unit,
        },
      ],
    }));
  };

  const handleUpdateIngredient = (idx, patch) => {
    setFormData((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((ing, i) => {
        if (i !== idx) return ing;
        const nextIng = { ...ing, ...patch };
        if (patch.inventoryItemId) {
          const item = invMap[patch.inventoryItemId];
          const units = getCompatibleRecipeUnits(item?.unit);
          nextIng.unit = units[0] || item?.unit || 'g';
          nextIng.displayName = item?.name;
          nextIng.groupLabelId = item?.name;
          nextIng.groupLabelEn = item?.name;
          delete nextIng.yieldFactor;
        }
        return nextIng;
      }),
    }));
  };

  const handleRemoveIngredient = (idx) => {
    setFormData((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const validation = validateRecipeForm(formData, invMap, lang);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitError('');
    setIsSubmitting(true);
    submitLockRef.current = true;
    try {
      await onSaveRecipe({ ...formData, lang });
      onClose();
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isId ? 'Gagal menyimpan resep HPP.' : 'Failed to save COGS recipe.'),
      );
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  return (
    <InventoryModalShell
      titleId="recipe-management-title"
      title={
        isId
          ? 'Kelola Resep & Kalkulasi HPP Otomatis'
          : 'Recipe Management & Live COGS Calculator'
      }
      subtitle={
        isId
          ? 'Atur takaran bahan baku, hasil produksi, dan pantau perubahan HPP tanpa mengubah harga jual secara sepihak.'
          : 'Configure ingredient quantities, batch yield, and COGS updates without silently altering selling prices.'
      }
      maxWidthClass="max-w-3xl"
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

        {/* Target Product & Yield Config */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label
              htmlFor="rcp-product-select"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Produk Menu Target' : 'Target Menu Product'}
            </label>
            <div className="flex items-center gap-2.5">
              <ProductThumbnail
                iconKey={selectedProduct?.iconKey}
                product={selectedProduct}
                size="sm"
              />
              <select
                id="rcp-product-select"
                value={formData.productId}
                onChange={(e) => handleSelectProduct(e.target.value)}
                className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              >
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (#{p.sku})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="rcp-yield-qty"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Hasil Produksi (Yield)' : 'Batch Yield'}
            </label>
            <input
              id="rcp-yield-qty"
              type="number"
              min="1"
              step="1"
              value={formData.yieldQuantity}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  yieldQuantity: e.target.value,
                }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-extrabold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.yieldQuantity && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.yieldQuantity}
              </p>
            )}
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="rcp-yield-unit"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Satuan Hasil' : 'Yield Unit'}
            </label>
            <input
              id="rcp-yield-unit"
              type="text"
              value={formData.yieldUnit}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, yieldUnit: e.target.value }))
              }
              placeholder="Box / Porsi / Cup"
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>
        </div>

        {/* Ingredients Table */}
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-extrabold text-[var(--app-text-primary)]">
                {isId ? 'Komposisi Bahan Baku & Kemasan' : 'Ingredients & Packaging'}
              </h4>
              <p className="text-[11px] text-[var(--app-text-secondary)]">
                {isId
                  ? 'Konversi gram/kg dan ml/L dihitung otomatis dari harga beli bahan terkini.'
                  : 'Gram/kg and ml/L conversions calculate automatically from latest material purchase cost.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddIngredient}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-1 text-xs font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Tambah Bahan' : 'Add Ingredient'}</span>
            </button>
          </div>

          <div className="space-y-2">
            {formData.ingredients.map((ing, idx) => {
              const invItem = invMap[ing.inventoryItemId];
              const units = invItem?.packMassGrams
                ? ['g', 'kg']
                : getCompatibleRecipeUnits(invItem?.unit || 'g');
              const cost = calculateIngredientCost(ing, invItem);

              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-2.5 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-5">
                    <select
                      aria-label={isId ? 'Bahan inventaris' : 'Inventory item'}
                      value={ing.inventoryItemId}
                      onChange={(e) =>
                        handleUpdateIngredient(idx, {
                          inventoryItemId: e.target.value,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                    >
                      {activeInventory.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({formatRupiah(item.costPerUnit, false)}/{item.unit})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      aria-label={isId ? 'Takaran bahan' : 'Ingredient qty'}
                      value={ing.quantity}
                      onChange={(e) =>
                        handleUpdateIngredient(idx, { quantity: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-bold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <select
                      aria-label={isId ? 'Satuan takaran' : 'Unit'}
                      value={ing.unit}
                      onChange={(e) =>
                        handleUpdateIngredient(idx, { unit: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                    >
                      {units.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="text-right text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums sm:col-span-2">
                    {formatRupiah(cost, true)}
                  </div>

                  <div className="flex justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => handleRemoveIngredient(idx)}
                      aria-label={isId ? 'Hapus bahan' : 'Remove ingredient'}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--app-danger-text)] hover:bg-[var(--app-danger-bg)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {errors.ingredients && (
            <p className="mt-2 text-xs font-semibold text-[var(--app-danger-text)]">
              {errors.ingredients}
            </p>
          )}
        </div>

        {/* HPP Comparison & Recommended Selling Price */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 sm:grid-cols-4">
          <div>
            <p className="text-[11px] font-bold text-[var(--app-text-secondary)]">
              {isId ? 'HPP Saat Ini (Baru)' : 'Current COGS'}
            </p>
            <p className="mt-1 text-base font-extrabold text-[var(--app-primary-accent)] tabular-nums">
              {formatRupiah(liveHpp, true)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-[var(--app-text-secondary)]">
              {isId ? 'HPP Sebelumnya' : 'Previous COGS'}
            </p>
            <p className="mt-1 text-base font-bold text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(previousHpp, true)}
            </p>
            {hppDiff !== 0 && (
              <p
                className={`text-[11px] font-bold tabular-nums ${
                  hppDiff > 0 ? 'text-[var(--app-danger-text)]' : 'text-[var(--app-success-text)]'
                }`}
              >
                {hppDiff > 0 ? '+' : '-'}
                {formatRupiah(Math.abs(hppDiff), true)}
              </p>
            )}
          </div>
          <div>
            <p className="text-[11px] font-bold text-[var(--app-text-secondary)]">
              {isId ? 'Estimasi Margin' : 'Est. Margin'}
            </p>
            <p className="mt-1 text-base font-extrabold text-[var(--app-success-text)] tabular-nums">
              {estimatedMargin}%
            </p>
            <p className="text-[11px] text-[var(--app-text-secondary)]">
              {isId ? 'Harga jual:' : 'Price:'} {formatRupiah(effectivePrice, true)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-[var(--app-text-secondary)]">
              {isId ? 'Rekomendasi Harga (55%)' : 'Recommended (55%)'}
            </p>
            <p className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(recommendedPrice, true)}
            </p>
          </div>
        </div>

        {/* Optional Explicit Selling Price Update */}
        <div className="flex flex-col gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--app-text-primary)]">
            <input
              type="checkbox"
              checked={formData.applySellingPrice}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  applySellingPrice: e.target.checked,
                  sellingPrice: prev.sellingPrice || recommendedPrice,
                }))
              }
              className="h-4 w-4 rounded accent-[var(--app-primary)]"
            />
            <span>
              {isId
                ? 'Sekalian perbarui harga jual produk ini (tidak diubah otomatis)'
                : 'Also update product selling price manually'}
            </span>
          </label>

          {formData.applySellingPrice && (
            <input
              type="text"
              inputMode="numeric"
              aria-label={isId ? 'Harga jual baru' : 'New selling price'}
              value={formData.sellingPrice ? String(formData.sellingPrice) : ''}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  sellingPrice: parseRupiahInput(e.target.value),
                }))
              }
              className="h-9 w-40 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-extrabold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="rcp-note-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Catatan Perubahan Resep' : 'Revision Note'}
            </label>
            <input
              id="rcp-note-input"
              type="text"
              value={formData.revisionNote}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, revisionNote: e.target.value }))
              }
              placeholder={
                isId
                  ? 'Contoh: Penyesuaian gramasi puree labu'
                  : 'Example: Adjusted puree weight'
              }
              className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <label className="flex min-h-[40px] items-center gap-2 text-xs font-bold text-[var(--app-text-primary)]">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, isActive: e.target.checked }))
                }
                className="h-4 w-4 rounded accent-[var(--app-primary)]"
              />
              <span>
                {isId
                  ? 'Aktifkan pemotongan stok otomatis saat terjual di POS'
                  : 'Enable automatic POS stock deduction on sale'}
              </span>
            </label>
          </div>
        </div>

        {/* Revision History */}
        {existingRecipe?.revisionHistory?.length > 0 && (
          <div className="rounded-xl border border-[var(--app-border)] p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--app-text-primary)]">
              <History className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
              <span>{isId ? 'Riwayat Perubahan Resep' : 'Recipe Revision History'}</span>
            </p>
            <ul className="max-h-28 space-y-1.5 overflow-y-auto text-[11px] text-[var(--app-text-secondary)]">
              {existingRecipe.revisionHistory.map((rev) => (
                <li
                  key={rev.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-1 last:border-none"
                >
                  <span>
                    <strong className="text-[var(--app-text-primary)]">
                      {rev.actor}
                    </strong>{' '}
                    • {isId ? rev.noteId : rev.noteEn}
                  </span>
                  <span className="tabular-nums text-[var(--app-text-muted)]">
                    {formatRupiah(rev.previousHpp, false)} {'->'}{' '}
                    {formatRupiah(rev.newHpp, false)} •{' '}
                    {formatWibDateTimeDisplay(rev.changedAt, lang)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
          >
            {isId ? 'Tutup' : 'Close'}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
          >
            {isSubmitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>{isId ? 'Simpan Resep & Hitung HPP' : 'Save Recipe & Update COGS'}</span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}
