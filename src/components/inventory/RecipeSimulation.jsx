import React, { useMemo } from 'react';
import { Calculator, RefreshCw } from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { calculateLiveRecipeCost } from '../../services/recipeService';
import { ProductThumbnail } from '../dashboard/CulinaryIcons';

export default function RecipeSimulation({
  products,
  recipes,
  inventoryItems,
  selectedProductId,
  onSelectProductId,
  onSyncProductHpp,
  onOpenRecipeModal,
  lang,
  copy,
}) {
  const isId = lang === 'ID';

  const productsWithRecipe = useMemo(() => {
    const productIdsWithRecipe = new Set(recipes.map((r) => r.productId));
    return products.filter(
      (p) => p.isActive !== false && productIdsWithRecipe.has(p.id),
    );
  }, [products, recipes]);

  const activeProduct =
    productsWithRecipe.find((p) => p.id === selectedProductId) ||
    productsWithRecipe[0] ||
    products[0];

  const activeRecipe = useMemo(
    () => recipes.find((r) => r.productId === activeProduct?.id) || null,
    [recipes, activeProduct],
  );

  const costSummary = useMemo(() => {
    if (!activeRecipe || !activeProduct) return null;
    return calculateLiveRecipeCost(activeRecipe, activeProduct, inventoryItems);
  }, [activeRecipe, activeProduct, inventoryItems]);

  // Group ingredients into clean display rows (like Labu Kuning Kukus, Tepung & Mentega, etc.)
  const groupedLines = useMemo(() => {
    if (!costSummary) return [];
    const groups = [];
    const indexByKey = {};
    for (const ing of costSummary.ingredientsBreakdown) {
      const key = ing.groupKey || ing.id;
      const label = isId
        ? ing.groupLabelId || ing.displayName
        : ing.groupLabelEn || ing.displayName;
      if (indexByKey[key] === undefined) {
        indexByKey[key] = groups.length;
        groups.push({
          key,
          label,
          cost: ing.perUnitCost,
        });
      } else {
        groups[indexByKey[key]].cost += ing.perUnitCost;
      }
    }
    return groups;
  }, [costSummary, isId]);

  if (!activeProduct || !activeRecipe || !costSummary) {
    return null;
  }

  const formattedMargin = new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(costSummary.grossMarginPct);

  return (
    <section
      aria-labelledby="recipe-sim-heading"
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Calculator className="h-4 w-4" />
          </div>
          <h2
            id="recipe-sim-heading"
            className="text-sm font-extrabold text-[var(--app-text-primary)]"
          >
            {copy.simTitle}
          </h2>
        </div>

        <select
          aria-label={isId ? 'Pilih produk untuk simulasi HPP' : 'Select product for COGS simulation'}
          value={activeProduct.id}
          onChange={(e) => onSelectProductId(e.target.value)}
          className="h-8 max-w-[140px] rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-[11px] font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
        >
          {productsWithRecipe.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Selected Recipe Title & Margin Pill */}
      <div className="mb-3 border-b border-[var(--app-divider)] pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <ProductThumbnail
              iconKey={activeProduct.iconKey}
              product={activeProduct}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-[var(--app-text-primary)]">
                {activeRecipe.name}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
                {copy.simSubtitle}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-md border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--app-success-text)] tabular-nums">
            Margin {formattedMargin}%
          </span>
        </div>
      </div>

      {/* Cost Drift Alert when Ingredient Purchase Prices Change */}
      {costSummary.hasCostDrift && (
        <div className="mb-3 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-2.5 text-[11px] text-[var(--app-warning-text)]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold">
              {isId ? 'Harga bahan berubah!' : 'Ingredient cost updated!'}
            </span>
            <button
              type="button"
              onClick={() => onSyncProductHpp(activeProduct.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--app-primary)] px-2 py-1 text-[10px] font-bold text-white hover:bg-[var(--app-primary-hover)]"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>{isId ? 'Terapkan HPP' : 'Sync COGS'}</span>
            </button>
          </div>
          <p className="mt-1 tabular-nums">
            {isId ? 'HPP Tersimpan:' : 'Saved COGS:'}{' '}
            {formatRupiah(costSummary.savedHpp, true)} {'->'}{' '}
            {isId ? 'Terbaru:' : 'Latest:'}{' '}
            <span className="font-bold">
              {formatRupiah(costSummary.currentHpp, true)}
            </span>
          </p>
        </div>
      )}

      {/* Ingredient Composition Breakdown */}
      <ul className="space-y-2 text-xs">
        {groupedLines.map((line) => (
          <li
            key={line.key}
            className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--app-divider)] pb-1.5 last:border-none last:pb-0"
          >
            <span className="truncate font-medium text-[var(--app-text-secondary)]">
              {line.label}
            </span>
            <span className="shrink-0 font-bold text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(line.cost, true)}
            </span>
          </li>
        ))}
      </ul>

      {/* Total HPP & Selling Price */}
      <div className="mt-4 flex items-end justify-between gap-2 border-t border-[var(--app-divider)] pt-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.simTotalHpp} {String(activeRecipe.yieldUnit || 'PORSI').toUpperCase()}
          </p>
          <p className="mt-0.5 text-base font-extrabold text-[var(--app-primary-accent)] tabular-nums">
            {formatRupiah(costSummary.currentHpp, true)}
          </p>
        </div>

        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.simSellingPrice}
          </p>
          <p className="mt-0.5 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {formatRupiah(activeProduct.sellingPrice, true)}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onOpenRecipeModal(activeProduct)}
        className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-4 py-2 text-xs font-extrabold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
      >
        <span>{copy.simManageBtn}</span>
      </button>
    </section>
  );
}
