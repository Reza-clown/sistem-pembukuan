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
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <Calculator className="h-4 w-4" />
          </div>
          <h2
            id="recipe-sim-heading"
            className="text-sm font-extrabold text-slate-900 dark:text-white"
          >
            {copy.simTitle}
          </h2>
        </div>

        <select
          aria-label={isId ? 'Pilih produk untuk simulasi HPP' : 'Select product for COGS simulation'}
          value={activeProduct.id}
          onChange={(e) => onSelectProductId(e.target.value)}
          className="h-8 max-w-[140px] rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          {productsWithRecipe.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Selected Recipe Title & Margin Pill */}
      <div className="mb-3 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <ProductThumbnail
              iconKey={activeProduct.iconKey}
              product={activeProduct}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                {activeRecipe.name}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {copy.simSubtitle}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-emerald-700 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
            Margin {formattedMargin}%
          </span>
        </div>
      </div>

      {/* Cost Drift Alert when Ingredient Purchase Prices Change */}
      {costSummary.hasCostDrift && (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-[11px] text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold">
              {isId ? 'Harga bahan berubah!' : 'Ingredient cost updated!'}
            </span>
            <button
              type="button"
              onClick={() => onSyncProductHpp(activeProduct.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#C24615] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#D9531E]"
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
            className="flex items-center justify-between gap-2 border-b border-dashed border-slate-100 pb-1.5 last:border-none last:pb-0 dark:border-slate-800"
          >
            <span className="truncate font-medium text-slate-600 dark:text-slate-300">
              {line.label}
            </span>
            <span className="shrink-0 font-bold text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(line.cost, true)}
            </span>
          </li>
        ))}
      </ul>

      {/* Total HPP & Selling Price */}
      <div className="mt-4 flex items-end justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.simTotalHpp} {String(activeRecipe.yieldUnit || 'PORSI').toUpperCase()}
          </p>
          <p className="mt-0.5 text-base font-extrabold text-[#C24615] tabular-nums dark:text-orange-400">
            {formatRupiah(costSummary.currentHpp, true)}
          </p>
        </div>

        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.simSellingPrice}
          </p>
          <p className="mt-0.5 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
            {formatRupiah(activeProduct.sellingPrice, true)}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onOpenRecipeModal(activeProduct)}
        className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#F3C5A8] bg-[#FFF8F2] px-4 py-2 text-xs font-extrabold text-[#C24615] transition-colors hover:bg-[#FFEFE5] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-950/70"
      >
        <span>{copy.simManageBtn}</span>
      </button>
    </section>
  );
}
