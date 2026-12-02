import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calculator,
  History,
  Pencil,
  SlidersHorizontal,
  UtensilsCrossed,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import {
  calculateGrossMargin,
  calculateItemAssetValue,
} from '../../utils/inventoryCalculations';
import { calculateLiveRecipeCost } from '../../services/recipeService';
import { formatWibDateTimeDisplay, getWibDateKey } from '../../utils/transactionValidation';
import { ItemInitialBadge } from '../dashboard/CulinaryIcons';
import InventoryModalShell from './InventoryModalShell';

const MOVEMENT_LABELS = {
  in: { id: 'Stok Masuk', en: 'Stock In', badge: 'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]' },
  return: { id: 'Retur Masuk', en: 'Return In', badge: 'border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]' },
  void_reversal: { id: 'Reversal Void', en: 'Void Reversal', badge: 'border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]' },
  out: { id: 'Stok Keluar', en: 'Stock Out', badge: 'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]' },
  production_out: { id: 'Pemakaian Produksi', en: 'Production Usage', badge: 'border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]' },
  waste: { id: 'Waste / Rusak', en: 'Waste / Spoiled', badge: 'border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]' },
  adjustment: { id: 'Penyesuaian', en: 'Adjustment', badge: 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]' },
};

export default function InventoryItemModal({
  mode = 'detail', // 'detail' | 'report'
  selectedRow = null,
  products = [],
  inventoryItems = [],
  recipes = [],
  stockMovements = [],
  categories = [],
  permissions = {
    canEditCatalog: true,
    canAdjustStock: true,
    canArchive: true,
  },
  onEditItem,
  onManageRecipe,
  onAdjustStock,
  onToggleStatus,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [referenceTodayKey] = useState(() => getWibDateKey(new Date()));
  const [periodFilter, setPeriodFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [itemFilter, setItemFilter] = useState(
    selectedRow?.id ? selectedRow.id : 'all',
  );
  const [mutationTypeFilter, setMutationTypeFilter] = useState('all');

  const trackedItemMap = useMemo(() => {
    const entries = {};
    for (const p of products) {
      entries[p.id] = { id: p.id, name: p.name, categoryId: p.categoryId, kind: 'menu' };
    }
    for (const i of inventoryItems) {
      entries[i.id] = { id: i.id, name: i.name, categoryId: i.categoryId, kind: i.kind || 'raw_material' };
    }
    return entries;
  }, [products, inventoryItems]);

  // Detail View Calculations
  const productRecipe = useMemo(() => {
    if (selectedRow?.kind !== 'menu') return null;
    return recipes.find((r) => r.productId === selectedRow.id) || null;
  }, [selectedRow, recipes]);

  const recipeBreakdown = useMemo(() => {
    if (selectedRow?.kind !== 'menu' || !productRecipe) return null;
    return calculateLiveRecipeCost(productRecipe, selectedRow.raw, inventoryItems);
  }, [selectedRow, productRecipe, inventoryItems]);

  const itemMovements = useMemo(() => {
    if (!selectedRow) return [];
    if (selectedRow.kind === 'menu') {
      return stockMovements.filter(
        (m) =>
          m.menuItemId === selectedRow.id ||
          (m.itemType === 'menu' && m.itemId === selectedRow.id),
      );
    }
    return stockMovements.filter(
      (m) => m.inventoryItemId === selectedRow.id || m.itemId === selectedRow.id,
    );
  }, [selectedRow, stockMovements]);

  // Report View Filtering
  const filteredMovements = useMemo(() => {
    const todayDate = new Date(`${referenceTodayKey}T23:59:59+07:00`);
    return stockMovements.filter((mov) => {
      const targetId = mov.menuItemId || mov.inventoryItemId || mov.itemId;
      const linkedItem = trackedItemMap[targetId];
      if (categoryFilter !== 'all' && linkedItem?.categoryId !== categoryFilter) {
        return false;
      }
      if (itemFilter !== 'all' && targetId !== itemFilter) {
        return false;
      }
      if (mutationTypeFilter !== 'all' && mov.type !== mutationTypeFilter) {
        return false;
      }
      if (periodFilter !== 'all') {
        const movDate = new Date(mov.createdAt);
        const diffDays = (todayDate.getTime() - movDate.getTime()) / (1000 * 60 * 60 * 24);
        if (periodFilter === 'today' && getWibDateKey(movDate) !== referenceTodayKey) {
          return false;
        }
        if (periodFilter === '7d' && diffDays > 7) {
          return false;
        }
        if (periodFilter === '30d' && diffDays > 30) {
          return false;
        }
      }
      return true;
    });
  }, [
    stockMovements,
    trackedItemMap,
    categoryFilter,
    itemFilter,
    mutationTypeFilter,
    periodFilter,
    referenceTodayKey,
  ]);

  const movementSummary = useMemo(() => {
    let totalIn = 0;
    let totalOutProd = 0;
    let totalWasteReturn = 0;
    let totalOpnameAdj = 0;
    for (const m of filteredMovements) {
      const q = Number(m.quantity) || 0;
      if (m.type === 'in' || m.type === 'purchase_in') totalIn += q;
      else if (m.type === 'out' || m.type === 'production_out') totalOutProd += q;
      else if (m.type === 'waste' || m.type === 'return' || m.type === 'void_reversal') {
        totalWasteReturn += q;
      } else {
        totalOpnameAdj += q;
      }
    }
    return {
      totalIn: Number(totalIn.toFixed(2)),
      totalOutProd: Number(totalOutProd.toFixed(2)),
      totalWasteReturn: Number(totalWasteReturn.toFixed(2)),
      totalOpnameAdj: Number(totalOpnameAdj.toFixed(2)),
    };
  }, [filteredMovements]);

  if (mode === 'report') {
    const allFilterableItems = [
      ...products.map((p) => ({
        id: p.id,
        name: `${p.name} (${isId ? 'Menu' : 'Menu'})`,
      })),
      ...inventoryItems.map((i) => ({ id: i.id, name: i.name })),
    ];
    return (
      <InventoryModalShell
        titleId="stock-report-modal-title"
        title={
          isId
            ? 'Laporan Inventaris & Riwayat Mutasi Stok'
            : 'Inventory Valuation & Stock Movement Audit Report'
        }
        subtitle={
          isId
            ? 'Audit lengkap stok masuk, pemakaian produksi, retur, waste, dan stok opname gerai.'
            : 'Full audit trail across stock receipts, production usage, waste, returns, and opname counts.'
        }
        maxWidthClass="max-w-4xl"
        onClose={onClose}
      >
        <div className="space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <select
              aria-label={isId ? 'Filter periode' : 'Filter period'}
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="all">{isId ? 'Semua Periode' : 'All Periods'}</option>
              <option value="today">{isId ? 'Hari Ini' : 'Today'}</option>
              <option value="7d">{isId ? '7 Hari Terakhir' : 'Last 7 Days'}</option>
              <option value="30d">{isId ? '30 Hari Terakhir' : 'Last 30 Days'}</option>
            </select>

            <select
              aria-label={isId ? 'Filter kategori bahan' : 'Filter category'}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="all">{isId ? 'Semua Kategori' : 'All Categories'}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {isId ? c.labelId : c.labelEn}
                </option>
              ))}
            </select>

            <select
              aria-label={isId ? 'Filter item' : 'Filter item'}
              value={itemFilter}
              onChange={(e) => setItemFilter(e.target.value)}
              className="h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="all">{isId ? 'Semua Item (Menu & Bahan)' : 'All Items'}</option>
              {allFilterableItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>

            <select
              aria-label={isId ? 'Filter jenis mutasi' : 'Filter mutation type'}
              value={mutationTypeFilter}
              onChange={(e) => setMutationTypeFilter(e.target.value)}
              className="h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="all">{isId ? 'Semua Tipe Mutasi' : 'All Types'}</option>
              {Object.entries(MOVEMENT_LABELS).map(([key, meta]) => (
                <option key={key} value={key}>
                  {isId ? meta.id : meta.en}
                </option>
              ))}
            </select>
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3">
              <p className="text-[11px] font-bold text-[var(--app-success-text)]">
                {isId ? 'Total Mutasi Masuk' : 'Stock In'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                +{movementSummary.totalIn}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] p-3">
              <p className="text-[11px] font-bold text-[var(--app-primary-accent)]">
                {isId ? 'Pemakaian Produksi' : 'Production Out'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                -{movementSummary.totalOutProd}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3">
              <p className="text-[11px] font-bold text-[var(--app-danger-text)]">
                {isId ? 'Waste & Retur' : 'Waste & Return'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {movementSummary.totalWasteReturn}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] p-3">
              <p className="text-[11px] font-bold text-[var(--app-info-text)]">
                {isId ? 'Opname & Penyesuaian' : 'Opname & Adj.'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {movementSummary.totalOpnameAdj}
              </p>
            </div>
          </div>

          {/* Movements Table */}
          <div className="max-h-[340px] overflow-auto rounded-2xl border border-[var(--app-border)]">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                <tr>
                  <th className="px-3.5 py-2.5">{isId ? 'Waktu' : 'Timestamp'}</th>
                  <th className="px-3 py-2.5">{isId ? 'Item' : 'Item'}</th>
                  <th className="px-3 py-2.5">{isId ? 'Tipe' : 'Type'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Stok Awal' : 'Before'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Mutasi' : 'Delta'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Stok Akhir' : 'After'}</th>
                  <th className="px-3 py-2.5">{isId ? 'Alasan & Aktor' : 'Reason & Actor'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-divider)]">
                {filteredMovements.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-xs text-[var(--app-text-secondary)]"
                    >
                      {isId
                        ? 'Tidak ada catatan mutasi stok untuk filter yang dipilih.'
                        : 'No stock movement records match the selected filters.'}
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((mov) => {
                    const meta =
                      MOVEMENT_LABELS[mov.type] || MOVEMENT_LABELS.adjustment;
                    const delta = Number.isFinite(Number(mov.changeQty))
                      ? Number(mov.changeQty)
                      : mov.stockAfter >= mov.stockBefore
                        ? Number(mov.quantity) || 0
                        : -(Number(mov.quantity) || 0);
                    return (
                      <tr key={mov.id} className="hover:bg-[var(--app-surface-secondary)]">
                        <td className="whitespace-nowrap px-3.5 py-2.5 tabular-nums text-[var(--app-text-secondary)]">
                          {formatWibDateTimeDisplay(mov.createdAt, lang)}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-[var(--app-text-primary)]">
                              {mov.itemName}
                            </p>
                            {mov.itemType === 'menu' && (
                              <span className="rounded bg-[var(--app-primary-light)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--app-primary-accent)]">
                                Menu
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                            {mov.referenceId || '-'}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                            {isId ? meta.id : meta.en}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-[var(--app-text-secondary)]">
                          {mov.stockBefore} {mov.unit}
                        </td>
                        <td
                          className={`whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums ${
                            delta >= 0
                              ? 'text-[var(--app-success-text)]'
                              : 'text-[var(--app-danger-text)]'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta} {mov.unit}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums text-[var(--app-primary-accent)]">
                          {mov.stockAfter} {mov.unit}
                        </td>
                        <td className="max-w-[230px] px-3 py-2.5 text-[var(--app-text-secondary)]">
                          <p className="truncate font-medium">{mov.reason}</p>
                          <p className="text-[10px] text-[var(--app-text-muted)]">{mov.createdBy}</p>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end border-t border-[var(--app-divider)] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
            >
              {isId ? 'Tutup Laporan' : 'Close Report'}
            </button>
          </div>
        </div>
      </InventoryModalShell>
    );
  }

  if (!selectedRow) return null;
  const isMenu = selectedRow.kind === 'menu';
  const raw = selectedRow.raw;

  return (
    <InventoryModalShell
      titleId="item-detail-modal-title"
      title={selectedRow.name}
      subtitle={selectedRow.categoryLabel}
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Top Summary Card */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
          <div className="flex items-center gap-3">
            <ItemInitialBadge
              name={selectedRow.name}
              tone={isMenu ? 'menu' : selectedRow.kind === 'packaging' ? 'packaging' : 'raw_material'}
              size={isMenu ? 'lg' : 'md'}
            />
            <div>
              <p className="text-sm font-extrabold text-[var(--app-text-primary)]">
                {selectedRow.name}
              </p>
              <p className="text-xs text-[var(--app-text-secondary)]">
                {isMenu
                  ? `${isId ? 'Jenis Penjualan' : 'Sales Type'}: ${
                      raw.salesType === 'preorder'
                        ? 'Pre-order'
                        : raw.isActive
                          ? isId
                            ? 'Siap Saji (Aktif)'
                            : 'Ready (Active)'
                          : isId
                            ? 'Tidak Aktif'
                            : 'Inactive'
                    }`
                  : `${raw.storageLocation || 'Gudang Utama'}`}
              </p>
            </div>
          </div>

          <div className="text-right">
            {isMenu ? (
              <>
                <p className="text-lg font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                  {formatRupiah(raw.sellingPrice, true)}
                </p>
                <p className="text-xs font-semibold text-[var(--app-success-text)] tabular-nums">
                  HPP {formatRupiah(selectedRow.costValue, true)} • Margin{' '}
                  {calculateGrossMargin(raw.sellingPrice, selectedRow.costValue)}%
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
                  {(selectedRow.soldCount ?? selectedRow.monthlySold ?? 0).toLocaleString('id-ID')}{' '}
                  {isId ? 'terjual' : 'sold'} •{' '}
                  {isId ? 'Stok' : 'Stock'} {selectedRow.quantity ?? 0}{' '}
                  {selectedRow.unit || 'pcs'} (Min {selectedRow.minStockValue ?? 10})
                </p>
              </>
            ) : (
              <>
                <p className="text-lg font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {raw.quantity} {raw.unit}
                </p>
                <p className="text-xs font-semibold text-[var(--app-text-secondary)] tabular-nums">
                  {isId ? 'Nilai Aset' : 'Asset Value'}:{' '}
                  {formatRupiah(calculateItemAssetValue(raw), true)}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Description / Specs */}
        {isMenu ? (
          <>
            {raw.description && (
              <p className="text-xs leading-relaxed text-[var(--app-text-secondary)]">
                {raw.description}
              </p>
            )}

            <div className="rounded-2xl border border-[var(--app-border)] p-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--app-text-primary)]">
                  <UtensilsCrossed className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                  <span>
                    {isId ? 'Komposisi Resep & Bahan Baku' : 'Recipe & Ingredients'}
                  </span>
                </h4>
                {productRecipe && (
                  <span className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
                    Yield: {productRecipe.yieldQuantity} {productRecipe.yieldUnit}
                  </span>
                )}
              </div>

              {recipeBreakdown ? (
                <ul className="space-y-1.5 text-xs">
                  {recipeBreakdown.ingredientsBreakdown.map((ing) => (
                    <li
                      key={ing.id}
                      className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--app-divider)] pb-1.5 last:border-none"
                    >
                      <span className="font-medium text-[var(--app-text-secondary)]">
                        {ing.inventoryItem?.name || ing.displayName} ({ing.quantity}{' '}
                        {ing.unit})
                      </span>
                      <span className="font-bold text-[var(--app-text-primary)] tabular-nums">
                        {formatRupiah(ing.batchCost, true)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[var(--app-text-secondary)]">
                  {isId
                    ? 'Menu ini belum memiliki resep bahan baku terhubung. Klik Kelola Resep untuk menyusun HPP otomatis.'
                    : 'No recipe linked yet. Click Manage Recipe to configure COGS ingredients.'}
                </p>
              )}
            </div>

            {raw.history?.length > 0 && (
              <div className="rounded-2xl border border-[var(--app-border)] p-3.5">
                <h4 className="mb-2 text-xs font-extrabold text-[var(--app-text-primary)]">
                  {isId ? 'Riwayat Perubahan Produk' : 'Product Change Log'}
                </h4>
                <ul className="space-y-1 text-[11px] text-[var(--app-text-secondary)]">
                  {raw.history.slice(0, 5).map((h) => (
                    <li key={h.id}>
                      {formatWibDateTimeDisplay(h.at, lang)} •{' '}
                      <strong className="text-[var(--app-text-primary)]">
                        {h.actor}
                      </strong>
                      : {isId ? h.noteId : h.noteEn}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-2xl border border-[var(--app-border)] p-4">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-[var(--app-text-primary)]">
                <History className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                <span>
                  {isId ? 'Riwayat Mutasi Stok Produk' : 'Product Stock Movements'}
                </span>
              </h4>
              {itemMovements.length === 0 ? (
                <p className="text-xs text-[var(--app-text-secondary)]">
                  {isId ? 'Belum ada mutasi stok.' : 'No movements recorded yet.'}
                </p>
              ) : (
                <ul className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
                  {itemMovements.slice(0, 8).map((mov) => {
                    const meta =
                      MOVEMENT_LABELS[mov.type] || MOVEMENT_LABELS.adjustment;
                    const delta = Number.isFinite(Number(mov.changeQty))
                      ? Number(mov.changeQty)
                      : mov.stockAfter >= mov.stockBefore
                        ? Number(mov.quantity) || 0
                        : -(Number(mov.quantity) || 0);
                    return (
                      <li
                        key={mov.id}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-1.5 last:border-none"
                      >
                        <div>
                          <span className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                            {isId ? meta.id : meta.en}
                          </span>
                          <span className="text-[var(--app-text-secondary)]">
                            {mov.reason}
                          </span>
                        </div>
                        <span className="font-bold text-[var(--app-text-primary)] tabular-nums">
                          <span
                            className={
                              delta >= 0
                                ? 'text-[var(--app-success-text)]'
                                : 'text-[var(--app-danger-text)]'
                            }
                          >
                            {delta > 0 ? `+${delta}` : delta}
                          </span>{' '}
                          ({mov.stockBefore} {'->'} {mov.stockAfter} {mov.unit})
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[var(--app-border)] p-4 text-xs sm:grid-cols-4">
              <div>
                <p className="text-[11px] text-[var(--app-text-secondary)]">
                  {isId ? 'Harga Pokok' : 'Unit Cost'}
                </p>
                <p className="mt-0.5 font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(raw.costPerUnit, true)}/{raw.unit}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--app-text-secondary)]">
                  {isId ? 'Minimum / Maks' : 'Min / Max'}
                </p>
                <p className="mt-0.5 font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {raw.minStock} / {raw.maxStock || raw.minStock * 2} {raw.unit}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--app-text-secondary)]">
                  {isId ? 'Tanggal Masuk' : 'Received Date'}
                </p>
                <p className="mt-0.5 font-bold text-[var(--app-text-primary)] tabular-nums">
                  {raw.receivedDate || '-'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--app-text-secondary)]">
                  {isId ? 'Kedaluwarsa' : 'Expiry Date'}
                </p>
                <p className="mt-0.5 font-bold text-[var(--app-text-primary)] tabular-nums">
                  {raw.expiryDate || (isId ? 'Tidak ada' : 'N/A')}
                </p>
              </div>
            </div>

            {raw.notes && (
              <p className="text-xs text-[var(--app-text-secondary)]">
                {raw.notes}
              </p>
            )}

            <div className="rounded-2xl border border-[var(--app-border)] p-4">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-[var(--app-text-primary)]">
                <History className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                <span>
                  {isId ? 'Riwayat Mutasi Stok Terbaru' : 'Recent Stock Movements'}
                </span>
              </h4>
              {itemMovements.length === 0 ? (
                <p className="text-xs text-[var(--app-text-secondary)]">
                  {isId ? 'Belum ada mutasi stok.' : 'No movements recorded yet.'}
                </p>
              ) : (
                <ul className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
                  {itemMovements.slice(0, 8).map((mov) => {
                    const meta =
                      MOVEMENT_LABELS[mov.type] || MOVEMENT_LABELS.adjustment;
                    return (
                      <li
                        key={mov.id}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-1.5 last:border-none"
                      >
                        <div>
                          <span className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                            {isId ? meta.id : meta.en}
                          </span>
                          <span className="text-[var(--app-text-secondary)]">
                            {mov.reason}
                          </span>
                        </div>
                        <span className="font-bold text-[var(--app-text-primary)] tabular-nums">
                          {mov.stockBefore} {'->'} {mov.stockAfter} {mov.unit}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-4">
          {permissions?.canArchive !== false ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onToggleStatus(selectedRow);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-danger-text)] hover:opacity-90"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {selectedRow.isActive
                  ? isId
                    ? 'Nonaktifkan'
                    : 'Deactivate'
                  : isId
                    ? 'Aktifkan Kembali'
                    : 'Reactivate'}
              </span>
            </button>
          ) : (
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Mode Cek Stok (Hanya Baca)' : 'Read-Only Stock Check'}
            </span>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {permissions?.canEditCatalog !== false && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditItem(selectedRow);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Edit' : 'Edit'}</span>
              </button>
            )}

            {isMenu && permissions?.canEditCatalog !== false && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onManageRecipe(raw);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3.5 py-2 text-xs font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]"
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Kelola Resep & HPP' : 'Manage Recipe'}</span>
              </button>
            )}

            {permissions?.canAdjustStock !== false && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAdjustStock(selectedRow, 'in');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? '± Kelola Stok' : '± Manage Stock'}</span>
              </button>
            )}

            {permissions?.canAdjustStock === false &&
              permissions?.canEditCatalog === false && (
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
                >
                  {isId ? 'Tutup' : 'Close'}
                </button>
              )}
          </div>
        </div>
      </div>
    </InventoryModalShell>
  );
}
