import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calculator,
  History,
  Pencil,
  SlidersHorizontal,
  UtensilsCrossed,
} from 'lucide-react';
import { PO_STATUS_META } from '../../constants/supplierData';
import { getSuppliers } from '../../services/supplierService';
import { formatRupiah } from '../../utils/currency';
import {
  calculateGrossMargin,
  calculateItemAssetValue,
} from '../../utils/inventoryCalculations';
import { calculateLiveRecipeCost } from '../../services/recipeService';
import { formatWibDateTimeDisplay, getWibDateKey } from '../../utils/transactionValidation';
import { ProductThumbnail } from '../dashboard/CulinaryIcons';
import InventoryModalShell from './InventoryModalShell';

const MOVEMENT_LABELS = {
  in: { id: 'Stok Masuk', en: 'Stock In', badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  purchase_in: { id: 'Terima PO', en: 'PO Receipt', badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  return: { id: 'Retur Masuk', en: 'Return In', badge: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
  void_reversal: { id: 'Reversal Void', en: 'Void Reversal', badge: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
  out: { id: 'Stok Keluar', en: 'Stock Out', badge: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  production_out: { id: 'Pemakaian Produksi', en: 'Production Usage', badge: 'bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300' },
  waste: { id: 'Waste / Rusak', en: 'Waste / Spoiled', badge: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' },
  opname: { id: 'Stok Opname', en: 'Stock Opname', badge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' },
  adjustment: { id: 'Penyesuaian', en: 'Adjustment', badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
};

export default function InventoryItemModal({
  mode = 'detail', // 'detail' | 'report'
  selectedRow = null,
  inventoryItems = [],
  recipes = [],
  stockMovements = [],
  purchaseOrders = [],
  categories = [],
  suppliers = null,
  onEditItem,
  onManageRecipe,
  onAdjustStock,
  onToggleStatus,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const supplierList = useMemo(
    () => (Array.isArray(suppliers) ? suppliers : getSuppliers()),
    [suppliers],
  );
  const [referenceTodayKey] = useState(() => getWibDateKey(new Date()));
  const [periodFilter, setPeriodFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [itemFilter, setItemFilter] = useState(
    selectedRow?.kind !== 'menu' && selectedRow?.id ? selectedRow.id : 'all',
  );
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [mutationTypeFilter, setMutationTypeFilter] = useState('all');

  const invMap = useMemo(
    () => Object.fromEntries(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems],
  );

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
    if (!selectedRow || selectedRow.kind === 'menu') return [];
    return stockMovements.filter((m) => m.inventoryItemId === selectedRow.id);
  }, [selectedRow, stockMovements]);

  const itemPurchaseOrders = useMemo(() => {
    if (!selectedRow || selectedRow.kind === 'menu') return [];
    return purchaseOrders.filter((po) =>
      po.items?.some((line) => line.inventoryItemId === selectedRow.id),
    );
  }, [selectedRow, purchaseOrders]);

  // Report View Filtering
  const filteredMovements = useMemo(() => {
    const todayDate = new Date(`${referenceTodayKey}T23:59:59+07:00`);
    return stockMovements.filter((mov) => {
      const invItem = invMap[mov.inventoryItemId];
      if (categoryFilter !== 'all' && invItem?.categoryId !== categoryFilter) {
        return false;
      }
      if (itemFilter !== 'all' && mov.inventoryItemId !== itemFilter) {
        return false;
      }
      if (supplierFilter !== 'all' && invItem?.supplierId !== supplierFilter) {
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
    invMap,
    categoryFilter,
    itemFilter,
    supplierFilter,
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
    const materialCats = categories.filter((c) => c.group !== 'menu');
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
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">{isId ? 'Semua Kategori' : 'All Categories'}</option>
              {materialCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {isId ? c.labelId : c.labelEn}
                </option>
              ))}
            </select>

            <select
              aria-label={isId ? 'Filter item' : 'Filter item'}
              value={itemFilter}
              onChange={(e) => setItemFilter(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">{isId ? 'Semua Bahan & Kemasan' : 'All Items'}</option>
              {inventoryItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>

            <select
              aria-label={isId ? 'Filter supplier' : 'Filter supplier'}
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">{isId ? 'Semua Supplier' : 'All Suppliers'}</option>
              {supplierList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              aria-label={isId ? 'Filter jenis mutasi' : 'Filter mutation type'}
              value={mutationTypeFilter}
              onChange={(e) => setMutationTypeFilter(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
            <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3 dark:border-emerald-800/50 dark:bg-emerald-950/20">
              <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                {isId ? 'Total Mutasi Masuk' : 'Stock In'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-emerald-900 tabular-nums dark:text-white">
                +{movementSummary.totalIn}
              </p>
            </div>
            <div className="rounded-xl border border-orange-200/70 bg-orange-50/50 p-3 dark:border-orange-800/50 dark:bg-orange-950/20">
              <p className="text-[11px] font-bold text-[#C24615] dark:text-orange-300">
                {isId ? 'Pemakaian Produksi' : 'Production Out'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                -{movementSummary.totalOutProd}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-3 dark:border-rose-800/50 dark:bg-rose-950/20">
              <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                {isId ? 'Waste & Retur' : 'Waste & Return'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                {movementSummary.totalWasteReturn}
              </p>
            </div>
            <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-indigo-800/50 dark:bg-indigo-950/20">
              <p className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                {isId ? 'Opname & Penyesuaian' : 'Opname & Adj.'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                {movementSummary.totalOpnameAdj}
              </p>
            </div>
          </div>

          {/* Movements Table */}
          <div className="max-h-[340px] overflow-auto rounded-2xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:bg-slate-900 dark:text-slate-400">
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
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMovements.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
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
                    return (
                      <tr key={mov.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="whitespace-nowrap px-3.5 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                          {formatWibDateTimeDisplay(mov.createdAt, lang)}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <p className="font-bold text-slate-900 dark:text-white">
                            {mov.itemName}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            #{mov.itemSku} • {mov.referenceId}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                            {isId ? meta.id : meta.en}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {mov.stockBefore} {mov.unit}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums text-slate-900 dark:text-white">
                          {mov.stockAfter >= mov.stockBefore ? '+' : '-'}
                          {mov.quantity} {mov.unit}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums text-[#C24615] dark:text-orange-400">
                          {mov.stockAfter} {mov.unit}
                        </td>
                        <td className="max-w-[230px] px-3 py-2.5 text-slate-600 dark:text-slate-300">
                          <p className="truncate font-medium">{mov.reason}</p>
                          <p className="text-[10px] text-slate-400">{mov.createdBy}</p>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl bg-[#121621] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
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
      subtitle={`SKU #${selectedRow.sku} • ${selectedRow.categoryLabel}`}
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Top Summary Card */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <ProductThumbnail
              iconKey={selectedRow.iconKey}
              product={isMenu ? raw : null}
              alt={isMenu ? selectedRow.name : ''}
              size={isMenu ? 'lg' : 'md'}
            />
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {selectedRow.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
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
                  : `Vendor: ${raw.supplierName} • ${raw.storageLocation || '-'}`}
              </p>
            </div>
          </div>

          <div className="text-right">
            {isMenu ? (
              <>
                <p className="text-lg font-extrabold text-[#C24615] tabular-nums dark:text-orange-400">
                  {formatRupiah(raw.sellingPrice, true)}
                </p>
                <p className="text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                  HPP {formatRupiah(selectedRow.costValue, true)} • Margin{' '}
                  {calculateGrossMargin(raw.sellingPrice, selectedRow.costValue)}%
                </p>
              </>
            ) : (
              <>
                <p className="text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {raw.quantity} {raw.unit}
                </p>
                <p className="text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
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
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {raw.description}
              </p>
            )}

            <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                  <UtensilsCrossed className="h-3.5 w-3.5 text-[#C24615]" aria-hidden="true" />
                  <span>
                    {isId ? 'Komposisi Resep & Bahan Baku' : 'Recipe & Ingredients'}
                  </span>
                </h4>
                {productRecipe && (
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Yield: {productRecipe.yieldQuantity} {productRecipe.yieldUnit}
                  </span>
                )}
              </div>

              {recipeBreakdown ? (
                <ul className="space-y-1.5 text-xs">
                  {recipeBreakdown.ingredientsBreakdown.map((ing) => (
                    <li
                      key={ing.id}
                      className="flex items-center justify-between gap-2 border-b border-dashed border-slate-100 pb-1.5 last:border-none dark:border-slate-800"
                    >
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {ing.inventoryItem?.name || ing.displayName} ({ing.quantity}{' '}
                        {ing.unit})
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums dark:text-white">
                        {formatRupiah(ing.batchCost, true)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isId
                    ? 'Menu ini belum memiliki resep bahan baku terhubung. Klik Kelola Resep untuk menyusun HPP otomatis.'
                    : 'No recipe linked yet. Click Manage Recipe to configure COGS ingredients.'}
                </p>
              )}
            </div>

            {raw.history?.length > 0 && (
              <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                <h4 className="mb-2 text-xs font-extrabold text-slate-900 dark:text-white">
                  {isId ? 'Riwayat Perubahan Produk' : 'Product Change Log'}
                </h4>
                <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  {raw.history.slice(0, 5).map((h) => (
                    <li key={h.id}>
                      {formatWibDateTimeDisplay(h.at, lang)} •{' '}
                      <strong className="text-slate-800 dark:text-slate-100">
                        {h.actor}
                      </strong>
                      : {isId ? h.noteId : h.noteEn}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 p-4 text-xs dark:border-slate-800 sm:grid-cols-4">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? 'Harga Pokok' : 'Unit Cost'}
                </p>
                <p className="mt-0.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(raw.costPerUnit, true)}/{raw.unit}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? 'Minimum / Maks' : 'Min / Max'}
                </p>
                <p className="mt-0.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {raw.minStock} / {raw.maxStock || raw.minStock * 2} {raw.unit}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? 'Tanggal Masuk' : 'Received Date'}
                </p>
                <p className="mt-0.5 font-bold text-slate-800 tabular-nums dark:text-slate-200">
                  {raw.receivedDate || '-'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? 'Kedaluwarsa' : 'Expiry Date'}
                </p>
                <p className="mt-0.5 font-bold text-slate-800 tabular-nums dark:text-slate-200">
                  {raw.expiryDate || (isId ? 'Tidak ada' : 'N/A')}
                </p>
              </div>
            </div>

            {raw.notes && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {raw.notes}
              </p>
            )}

            <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                <History className="h-3.5 w-3.5 text-[#C24615]" aria-hidden="true" />
                <span>
                  {isId ? 'Riwayat Mutasi Stok Terbaru' : 'Recent Stock Movements'}
                </span>
              </h4>
              {itemMovements.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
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
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-1.5 last:border-none dark:border-slate-800"
                      >
                        <div>
                          <span className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                            {isId ? meta.id : meta.en}
                          </span>
                          <span className="text-slate-700 dark:text-slate-200">
                            {mov.reason}
                          </span>
                        </div>
                        <span className="font-bold text-slate-900 tabular-nums dark:text-white">
                          {mov.stockBefore} {'->'} {mov.stockAfter} {mov.unit}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {itemPurchaseOrders.length > 0 && (
              <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                <h4 className="mb-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                  {isId ? 'Riwayat Pembelian Supplier (PO)' : 'Supplier PO History'}
                </h4>
                <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  {itemPurchaseOrders.map((po) => {
                    const poMeta =
                      PO_STATUS_META[po.status] || PO_STATUS_META.ordered;
                    return (
                      <li key={po.id} className="flex justify-between gap-2">
                        <span>
                          {po.poNumber} •{' '}
                          {po.supplierSnapshot?.name || po.supplierName}
                        </span>
                        <span className="font-bold">
                          {isId ? poMeta.labelId : poMeta.labelEn}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              onClose();
              onToggleStatus(selectedRow);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditItem(selectedRow);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Edit' : 'Edit'}</span>
            </button>

            {isMenu ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onManageRecipe(raw);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Kelola Resep & HPP' : 'Manage Recipe'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAdjustStock(raw, 'in');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Kelola Stok' : 'Manage Stock'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </InventoryModalShell>
  );
}
