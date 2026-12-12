import React, { useMemo, useState } from 'react';
import {
  Archive,
  History,
  Pencil,
  SlidersHorizontal,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import {
  calculateGrossMargin,
  calculateItemAssetValue,
} from '../../utils/inventoryCalculations';
import { formatWibDateTimeDisplay, getWibDateKey } from '../../utils/transactionValidation';
import {
  getPeriodBounds,
  getPeriodDropdownOptions,
} from '../../utils/transactionFilters';
import { ItemInitialBadge } from '../dashboard/CulinaryIcons';
import PeriodDropdown from '../common/PeriodDropdown';
import InventoryModalShell from './InventoryModalShell';

const MOVEMENT_LABELS = {
  sale_out: {
    id: 'Terjual',
    en: 'Sold',
    badge:
      'border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]',
  },
  in: {
    id: 'Tambah',
    en: 'Add',
    badge:
      'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  },
  purchase_in: {
    id: 'Tambah',
    en: 'Add',
    badge:
      'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  },
  return: {
    id: 'Tambah',
    en: 'Add',
    badge:
      'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  },
  void_reversal: {
    id: 'Tambah',
    en: 'Add',
    badge:
      'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  },
  out: {
    id: 'Kurang',
    en: 'Reduce',
    badge:
      'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
  },
  production_out: {
    id: 'Terpakai',
    en: 'Used',
    badge:
      'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
  },
  waste: {
    id: 'Rusak',
    en: 'Damaged',
    badge:
      'border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
  },
  opname: {
    id: 'Opname',
    en: 'Opname',
    badge:
      'border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
  },
};

function formatStockQty(value, isId = true, signed = false) {
  const num = Number(value) || 0;
  const rounded = Number(num.toFixed(4));
  const formatted = new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
    maximumFractionDigits: 4,
  }).format(Math.abs(rounded));
  if (!signed) {
    return rounded < 0 ? `-${formatted}` : formatted;
  }
  if (rounded > 0) return `+${formatted}`;
  if (rounded < 0) return `-${formatted}`;
  return formatted;
}

function formatExpiryInfo(expiryDateStr, todayWibKey, isId = true) {
  const raw = String(expiryDateStr || '').trim();
  if (!raw) return { label: '-', tone: 'normal' };

  const ymd = raw.slice(0, 10);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(ymd)
    ? new Date(`${ymd}T00:00:00+07:00`)
    : new Date(raw);

  if (Number.isNaN(parsed.getTime())) {
    return { label: raw, tone: 'normal' };
  }

  const label = new Intl.DateTimeFormat(isId ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(parsed);

  const todayDate = new Date(`${todayWibKey}T00:00:00+07:00`);
  const diffDays = Math.ceil((parsed.getTime() - todayDate.getTime()) / 86400000);
  if (diffDays <= 0) return { label, tone: 'danger' };
  if (diffDays <= 30) return { label, tone: 'warning' };
  return { label, tone: 'normal' };
}

function isRecipeUsageMovement(mov) {
  if (!mov) return false;
  if (mov.type === 'production_out') return true;
  return /pemakaian\s+resep\s+penjualan\s+pos/i.test(String(mov.reason || ''));
}

function isSaleMovement(mov) {
  if (!mov) return false;
  if (mov.type === 'sale_out') return true;
  const reason = String(mov.reason || '').trim();
  const ref = String(mov.referenceId || '').trim();
  return (
    /#INV-/i.test(reason) ||
    /^INV-/i.test(ref) ||
    /^Penjualan\s+#/i.test(reason)
  );
}

function resolveMovementBadgeMeta(mov, delta = 0, isMenu = true) {
  if (isRecipeUsageMovement(mov)) {
    return MOVEMENT_LABELS.production_out;
  }
  if (!isMenu && (isSaleMovement(mov) || (mov?.type === 'out' && /^INV-/i.test(String(mov?.referenceId || '').trim())))) {
    return MOVEMENT_LABELS.production_out;
  }
  if (isSaleMovement(mov)) {
    return MOVEMENT_LABELS.sale_out;
  }
  if (mov?.type && MOVEMENT_LABELS[mov.type]) {
    return MOVEMENT_LABELS[mov.type];
  }
  if (/opname/i.test(String(mov?.reason || ''))) {
    return MOVEMENT_LABELS.opname;
  }
  return delta >= 0 ? MOVEMENT_LABELS.in : MOVEMENT_LABELS.out;
}

function formatCompactMovementReason(mov, isId) {
  const rawReason = String(mov?.reason || '').trim();
  const rawRef = String(mov?.referenceId || '').trim();

  const recipeMatch = rawReason.match(
    /^Pemakaian\s+resep\s+penjualan\s+POS\s*\((.+)\)$/i,
  );
  if (recipeMatch?.[1]) {
    return recipeMatch[1].replace(/^Penjualan\s+/i, '').trim();
  }

  if (/^Saldo\s+stok\s+awal(\s+pendaftaran\s+item\s+inventaris)?$/i.test(rawReason)) {
    return isId ? 'Stok awal' : 'Opening stock';
  }

  if (isSaleMovement(mov)) {
    const cleaned = rawReason.replace(/^Penjualan\s+/i, '').trim();
    if (cleaned) return cleaned;
    if (rawRef) return `#${rawRef.replace(/^#/, '')}`;
    return isId ? 'Transaksi POS' : 'POS Sale';
  }

  return rawReason || (isId ? 'Perubahan stok' : 'Stock update');
}

function formatShortWibDate(isoValue, isId) {
  if (!isoValue) return '';
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(isId ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

function formatShortWibDateTime(isoValue, isId) {
  if (!isoValue) return '';
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return '';
  const datePart = new Intl.DateTimeFormat(isId ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(date);
  return `${datePart}, ${timePart}`;
}

function formatPercentText(val, isId) {
  const num = Number(val) || 0;
  const fixed = Number.isInteger(num) ? String(num) : num.toFixed(1);
  return isId ? fixed.replace('.', ',') : fixed;
}

export default function InventoryItemModal({
  mode = 'detail', // 'detail' | 'report'
  selectedRow = null,
  products = [],
  inventoryItems = [],
  stockMovements = [],
  categories = [],
  permissions = {
    canEditCatalog: true,
    canAdjustStock: true,
    canArchive: true,
  },
  onEditItem,
  onAdjustStock,
  onToggleStatus,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [referenceTodayKey] = useState(() => getWibDateKey(new Date()));
  const [periodFilter, setPeriodFilter] = useState('all');
  const [customStartDate, setCustomStartDate] = useState(() => getWibDateKey(new Date()));
  const [customEndDate, setCustomEndDate] = useState(() => getWibDateKey(new Date()));
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [itemFilter, setItemFilter] = useState(
    selectedRow?.id ? selectedRow.id : 'all',
  );
  const [mutationTypeFilter, setMutationTypeFilter] = useState('all');
  const [photoBroken, setPhotoBroken] = useState(false);

  const periodOptions = useMemo(
    () => getPeriodDropdownOptions(lang),
    [lang],
  );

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

  const filteredMovements = useMemo(() => {
    const periodBounds =
      periodFilter !== 'all'
        ? getPeriodBounds(
            periodFilter,
            customStartDate,
            customEndDate,
            new Date(`${referenceTodayKey}T12:00:00+07:00`),
          )
        : null;

    return stockMovements.filter((mov) => {
      const targetId = mov.menuItemId || mov.inventoryItemId || mov.itemId;
      const linkedItem = trackedItemMap[targetId];
      if (categoryFilter !== 'all' && linkedItem?.categoryId !== categoryFilter) {
        return false;
      }
      if (itemFilter !== 'all' && targetId !== itemFilter) {
        return false;
      }
      if (mutationTypeFilter !== 'all') {
        if (mutationTypeFilter === 'sale_out') {
          if (!isSaleMovement(mov)) return false;
        } else if (mov.type !== mutationTypeFilter) {
          return false;
        }
      }
      if (periodBounds) {
        const movMs = new Date(mov.createdAt).getTime();
        if (
          Number.isFinite(movMs) &&
          (movMs < periodBounds.startMs || movMs > periodBounds.endMs)
        ) {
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
    customStartDate,
    customEndDate,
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
      else if (m.type === 'out' || m.type === 'production_out' || isSaleMovement(m)) {
        totalOutProd += q;
      } else if (m.type === 'waste' || m.type === 'return' || m.type === 'void_reversal') {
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
        name: p.name,
      })),
      ...inventoryItems.map((i) => ({ id: i.id, name: i.name })),
    ];
    const reportFilterTypes = [
      ['sale_out', isId ? 'Terjual' : 'Sold'],
      ['in', isId ? 'Tambah' : 'Add'],
      ['out', isId ? 'Kurang' : 'Reduce'],
      ['waste', isId ? 'Rusak' : 'Damaged'],
      ['opname', 'Opname'],
    ];

    return (
      <InventoryModalShell
        titleId="stock-report-modal-title"
        title={isId ? 'Riwayat Mutasi Stok' : 'Stock Movement History'}
        maxWidthClass="max-w-4xl"
        onClose={onClose}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <PeriodDropdown
              buttonId="inventory-report-period"
              period={periodFilter}
              onChangePeriod={setPeriodFilter}
              periodOptions={periodOptions}
              customStartDate={customStartDate}
              onChangeCustomStartDate={setCustomStartDate}
              customEndDate={customEndDate}
              onChangeCustomEndDate={setCustomEndDate}
              lang={lang}
              compact
            />

            <select
              aria-label={isId ? 'Filter kategori' : 'Filter category'}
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
              <option value="all">{isId ? 'Semua Item' : 'All Items'}</option>
              {allFilterableItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>

            <select
              aria-label={isId ? 'Filter jenis mutasi' : 'Filter type'}
              value={mutationTypeFilter}
              onChange={(e) => setMutationTypeFilter(e.target.value)}
              className="h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="all">{isId ? 'Semua Tipe' : 'All Types'}</option>
              {reportFilterTypes.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3">
              <p className="text-[11px] font-bold text-[var(--app-success-text)]">
                {isId ? 'Stok Tambah' : 'Added'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                +{movementSummary.totalIn}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] p-3">
              <p className="text-[11px] font-bold text-[var(--app-primary-accent)]">
                {isId ? 'Terjual / Keluar' : 'Sold / Out'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                -{movementSummary.totalOutProd}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3">
              <p className="text-[11px] font-bold text-[var(--app-danger-text)]">
                {isId ? 'Rusak / Retur' : 'Damaged / Return'}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {movementSummary.totalWasteReturn}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] p-3">
              <p className="text-[11px] font-bold text-[var(--app-info-text)]">
                Opname
              </p>
              <p className="mt-0.5 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {movementSummary.totalOpnameAdj}
              </p>
            </div>
          </div>

          <div className="max-h-[340px] overflow-auto rounded-2xl border border-[var(--app-border)]">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                <tr>
                  <th className="px-3.5 py-2.5">{isId ? 'Waktu' : 'Time'}</th>
                  <th className="px-3 py-2.5">Item</th>
                  <th className="px-3 py-2.5">{isId ? 'Status' : 'Type'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Lama' : 'Before'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Selisih' : 'Delta'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Baru' : 'After'}</th>
                  <th className="px-3 py-2.5">{isId ? 'Keterangan' : 'Notes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-divider)]">
                {filteredMovements.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-xs text-[var(--app-text-secondary)]"
                    >
                      {isId ? 'Belum ada riwayat mutasi stok.' : 'No stock movements.'}
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((mov) => {
                    const rawDelta = Number.isFinite(Number(mov.changeQty))
                      ? Number(mov.changeQty)
                      : mov.stockAfter >= mov.stockBefore
                        ? Number(mov.quantity) || 0
                        : -(Number(mov.quantity) || 0);
                    const delta = Number(rawDelta.toFixed(4));
                    const meta = resolveMovementBadgeMeta(mov, delta, mov.itemType === 'menu');
                    return (
                      <tr key={mov.id} className="hover:bg-[var(--app-surface-secondary)]">
                        <td className="whitespace-nowrap px-3.5 py-2.5 tabular-nums text-[var(--app-text-secondary)]">
                          {formatWibDateTimeDisplay(mov.createdAt, lang)}
                        </td>
                        <td className="px-3.5 py-2.5 font-bold text-[var(--app-text-primary)]">
                          {mov.itemName}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                            {isId ? meta.id : meta.en}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-[var(--app-text-secondary)]">
                          {formatStockQty(mov.stockBefore, isId)} {mov.unit}
                        </td>
                        <td
                          className={`whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums ${
                            delta >= 0
                              ? 'text-[var(--app-success-text)]'
                              : 'text-[var(--app-danger-text)]'
                          }`}
                        >
                          {formatStockQty(delta, isId, true)} {mov.unit}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums text-[var(--app-primary-accent)]">
                          {formatStockQty(mov.stockAfter, isId)} {mov.unit}
                        </td>
                        <td className="max-w-[230px] px-3 py-2.5 text-[var(--app-text-secondary)]">
                          <p className="truncate font-medium">
                            {formatCompactMovementReason(mov, isId)}
                          </p>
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
              {isId ? 'Tutup' : 'Close'}
            </button>
          </div>
        </div>
      </InventoryModalShell>
    );
  }

  if (!selectedRow) return null;
  const isMenu = selectedRow.kind === 'menu';
  const raw = selectedRow.raw || selectedRow;
  const unitLabel = selectedRow.unit || raw.unit || 'pcs';
  const marginPct = isMenu
    ? calculateGrossMargin(raw.sellingPrice, selectedRow.costValue)
    : 0;
  const soldQty = Number(selectedRow.soldCount ?? selectedRow.monthlySold ?? 0) || 0;
  const currentStock = Number(selectedRow.quantity ?? raw.stock ?? 0) || 0;
  const minStock = Number(selectedRow.minStockValue ?? raw.minStock ?? 10) || 0;
  const lastUpdatedText = formatShortWibDate(
    raw.history?.[0]?.at || raw.updatedAt,
    isId,
  );

  const normalizedName = String(selectedRow.name || '').trim().toLowerCase();
  const normalizedCat = String(selectedRow.categoryLabel || '').trim().toLowerCase();
  const cleanCategorySubtitle =
    selectedRow.categoryLabel && normalizedCat !== normalizedName
      ? selectedRow.categoryLabel
      : undefined;

  const statusBadge = (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
        selectedRow.isActive
          ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
          : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
      }`}
    >
      {selectedRow.isActive
        ? isId
          ? 'Aktif'
          : 'Active'
        : isId
          ? 'Nonaktif'
          : 'Inactive'}
    </span>
  );

  const headerLeading =
    isMenu && raw.imageUrl && !photoBroken ? (
      <img
        src={raw.imageUrl}
        alt={selectedRow.name}
        onError={() => setPhotoBroken(true)}
        className="h-11 w-11 rounded-xl border border-[var(--app-border)] object-cover"
      />
    ) : (
      <ItemInitialBadge
        name={selectedRow.name}
        tone={
          isMenu
            ? 'menu'
            : selectedRow.kind === 'packaging'
              ? 'packaging'
              : 'raw_material'
        }
        size="md"
      />
    );

  return (
    <InventoryModalShell
      titleId="item-detail-modal-title"
      title={selectedRow.name}
      titleBadge={statusBadge}
      subtitle={cleanCategorySubtitle}
      headerLeading={headerLeading}
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* 4 Core Summary Numbers */}
        {isMenu ? (
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70 p-3.5 sm:grid-cols-4">
            <div>
              <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {isId ? 'Harga Jual' : 'Selling Price'}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-[var(--app-primary-accent)] tabular-nums sm:text-base">
                {formatRupiah(raw.sellingPrice, true)}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {isId ? 'Harga Modal' : 'Cost Price'}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums sm:text-base">
                {formatRupiah(selectedRow.costValue, true)}
              </p>
              <span className="mt-0.5 inline-block rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-success-text)] tabular-nums">
                {`Margin ${formatPercentText(marginPct, isId)}%`}
              </span>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {isId ? 'Stok' : 'Stock'}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums sm:text-base">
                {currentStock} {unitLabel}
              </p>
              <p className="text-[11px] text-[var(--app-text-muted)] tabular-nums">
                Min {minStock}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {isId ? 'Terjual' : 'Sold'}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums sm:text-base">
                {soldQty.toLocaleString('id-ID')} {unitLabel}
              </p>
            </div>
          </div>
        ) : (
          (() => {
            const matQty = Math.max(0, Number(raw.quantity ?? 0) || 0);
            const matMin = Math.max(0, Number(raw.minStock ?? 0) || 0);
            const isOutOfStock = matQty <= 0;
            const isLowStock = matMin > 0 && matQty <= matMin;
            const expiryInfo = formatExpiryInfo(raw.expiryDate, referenceTodayKey, isId);
            return (
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70 p-3.5 text-xs sm:grid-cols-4">
                <div>
                  <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                    {isId ? 'Harga Modal' : 'Unit Cost'}
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                    {formatRupiah(raw.costPerUnit, true)}/{raw.unit}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                    {isId ? 'Stok' : 'Stock'}
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-extrabold tabular-nums ${
                      isOutOfStock
                        ? 'text-[var(--app-danger-text)]'
                        : isLowStock
                          ? 'text-[var(--app-warning-text)]'
                          : 'text-[var(--app-text-primary)]'
                    }`}
                  >
                    {formatStockQty(matQty, isId)} {raw.unit}
                  </p>
                  <p
                    className={`text-[11px] tabular-nums ${
                      isOutOfStock
                        ? 'font-bold text-[var(--app-danger-text)]'
                        : isLowStock
                          ? 'font-bold text-[var(--app-warning-text)]'
                          : 'text-[var(--app-text-muted)]'
                    }`}
                  >
                    {isOutOfStock
                      ? isId
                        ? `Habis (Min ${formatStockQty(matMin, isId)})`
                        : `Out (Min ${formatStockQty(matMin, isId)})`
                      : isLowStock
                        ? isId
                          ? `Menipis (Min ${formatStockQty(matMin, isId)})`
                          : `Low (Min ${formatStockQty(matMin, isId)})`
                        : `Min ${formatStockQty(matMin, isId)}`}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                    {isId ? 'Nilai Modal' : 'Asset Value'}
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                    {formatRupiah(calculateItemAssetValue(raw), true)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                    {isId ? 'Kedaluwarsa' : 'Expiry'}
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-bold tabular-nums ${
                      expiryInfo.tone === 'danger'
                        ? 'text-[var(--app-danger-text)]'
                        : expiryInfo.tone === 'warning'
                          ? 'text-[var(--app-warning-text)]'
                          : 'text-[var(--app-text-primary)]'
                    }`}
                  >
                    {expiryInfo.label}
                  </p>
                </div>
              </div>
            );
          })()
        )}

        {/* Direct Stock History Card (No Tabs) */}
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5">
          <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold text-[var(--app-text-primary)]">
            <History className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
            <span>{isId ? 'Riwayat Stok' : 'Stock History'}</span>
          </h4>

          {itemMovements.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--app-text-secondary)]">
              {isId ? 'Belum ada riwayat stok.' : 'No stock movements yet.'}
            </p>
          ) : isMenu ? (
            <ul className="max-h-[220px] divide-y divide-[var(--app-divider)] overflow-y-auto pr-2 text-xs">
              {itemMovements.slice(0, 30).map((mov) => {
                const rawDelta = Number.isFinite(Number(mov.changeQty))
                  ? Number(mov.changeQty)
                  : mov.stockAfter >= mov.stockBefore
                    ? Number(mov.quantity) || 0
                    : -(Number(mov.quantity) || 0);
                const delta = Number(rawDelta.toFixed(4));
                const meta = resolveMovementBadgeMeta(mov, delta, true);
                const shortReason = formatCompactMovementReason(mov, isId);
                const compactTime = formatShortWibDateTime(mov.createdAt, isId);

                return (
                  <li
                    key={mov.id}
                    className="flex items-center justify-between gap-2.5 py-2 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}
                        >
                          {isId ? meta.id : meta.en}
                        </span>
                        <span className="truncate font-medium text-[var(--app-text-primary)]">
                          {shortReason}
                        </span>
                      </div>
                      {compactTime && (
                        <p className="mt-0.5 pl-0.5 text-[10px] text-[var(--app-text-muted)] tabular-nums">
                          {compactTime}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <p
                        className={`font-extrabold ${
                          delta > 0
                            ? 'text-[var(--app-success-text)]'
                            : delta < 0
                              ? 'text-[var(--app-danger-text)]'
                              : 'text-[var(--app-text-secondary)]'
                        }`}
                      >
                        {formatStockQty(delta, isId, true)} {mov.unit || unitLabel}
                      </p>
                      <p className="text-[10px] text-[var(--app-text-muted)]">
                        {formatStockQty(mov.stockBefore, isId)} →{' '}
                        {formatStockQty(mov.stockAfter, isId)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className="max-h-[220px] divide-y divide-[var(--app-divider)] overflow-y-auto pr-2 text-xs">
              {itemMovements.slice(0, 30).map((mov) => {
                const rawDelta = Number.isFinite(Number(mov.changeQty))
                  ? Number(mov.changeQty)
                  : mov.stockAfter >= mov.stockBefore
                    ? Number(mov.quantity) || 0
                    : -(Number(mov.quantity) || 0);
                const delta = Number(rawDelta.toFixed(4));
                const meta = resolveMovementBadgeMeta(mov, delta, false);
                const unitText = mov.unit || unitLabel;
                return (
                  <li
                    key={mov.id}
                    className="flex items-center justify-between gap-2.5 py-2 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}
                      >
                        {isId ? meta.id : meta.en}
                      </span>
                      <span className="truncate font-medium text-[var(--app-text-primary)]">
                        {formatCompactMovementReason(mov, isId)}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-baseline gap-2 text-right tabular-nums">
                      <span
                        className={`font-extrabold ${
                          delta > 0
                            ? 'text-[var(--app-success-text)]'
                            : delta < 0
                              ? 'text-[var(--app-danger-text)]'
                              : 'text-[var(--app-text-secondary)]'
                        }`}
                      >
                        {formatStockQty(delta, isId, true)} {unitText}
                      </span>
                      <span className="text-[11px] text-[var(--app-text-muted)]">
                        {formatStockQty(mov.stockBefore, isId)} →{' '}
                        {formatStockQty(mov.stockAfter, isId)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {isMenu && lastUpdatedText && (
          <p className="text-[11px] text-[var(--app-text-muted)]">
            {isId ? `Terakhir diubah ${lastUpdatedText}` : `Updated ${lastUpdatedText}`}
          </p>
        )}

        {/* Footer: 3 Clean Action Buttons */}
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
                    ? 'Aktifkan'
                    : 'Activate'}
              </span>
            </button>
          ) : (
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Hanya Baca' : 'Read Only'}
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
                <span>Edit</span>
              </button>
            )}

            {permissions?.canAdjustStock !== false && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAdjustStock(selectedRow, 'in');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--app-primary-hover)]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Atur Stok' : 'Adjust Stock'}</span>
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
