import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import {
  getCompatibleRecipeUnits,
  resolveStockStatus,
} from '../../utils/inventoryCalculations';
import {
  computeAdjustedStock,
  validateStockAdjustment,
} from '../../utils/stockValidation';
import InventoryModalShell from './InventoryModalShell';

const MUTATION_TYPES = [
  { id: 'in', labelId: 'Stok Masuk', labelEn: 'Stock In' },
  { id: 'out', labelId: 'Stok Keluar', labelEn: 'Stock Out' },
  { id: 'opname', labelId: 'Stok Opname', labelEn: 'Stock Opname' },
  { id: 'adjustment', labelId: 'Penyesuaian (+/-)', labelEn: 'Adjustment (+/-)' },
  { id: 'return', labelId: 'Retur Masuk', labelEn: 'Return In' },
  { id: 'waste', labelId: 'Waste / Rusak', labelEn: 'Waste / Spoiled' },
];

export default function StockAdjustmentModal({
  item,
  initialType = 'in',
  onSubmitAdjustment,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const submitLockRef = useRef(false);

  const normalizedItem = useMemo(() => {
    const isMenu =
      item?.kind === 'menu' ||
      item?.sellingPrice !== undefined ||
      item?.salesType !== undefined;
    const unit = item?.unit || (isMenu ? 'pcs' : 'pcs');
    const quantity = Math.max(
      0,
      Number(item?.stock ?? item?.stockQty ?? item?.quantity ?? 0) || 0,
    );
    const minStock = Math.max(
      0,
      Number(item?.minStock ?? item?.minStockValue ?? (isMenu ? 10 : 0)) || 0,
    );
    const costPerUnit = Math.max(
      0,
      Number(item?.costPerUnit ?? item?.hpp ?? item?.costValue ?? 0) || 0,
    );
    return {
      ...item,
      kind: isMenu ? 'menu' : item?.kind || 'ingredient',
      isMenu,
      unit,
      quantity,
      minStock,
      costPerUnit,
    };
  }, [item]);

  const compatibleUnits = useMemo(
    () =>
      normalizedItem.isMenu
        ? [normalizedItem.unit]
        : getCompatibleRecipeUnits(normalizedItem.unit),
    [normalizedItem.isMenu, normalizedItem.unit],
  );

  const [formData, setFormData] = useState({
    type: initialType,
    quantity: initialType === 'opname' ? normalizedItem.quantity : 1,
    unit: normalizedItem.unit,
    reason: '',
    referenceId: '',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const preview = useMemo(
    () =>
      computeAdjustedStock(
        normalizedItem,
        formData.type,
        formData.quantity,
        formData.unit,
      ),
    [normalizedItem, formData.type, formData.quantity, formData.unit],
  );

  const nextStatus = resolveStockStatus(preview.stockAfter, normalizedItem.minStock);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const validation = validateStockAdjustment(formData, normalizedItem, lang);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitError('');
    setIsSubmitting(true);
    submitLockRef.current = true;
    try {
      await onSubmitAdjustment(item.id, {
        ...formData,
        itemType: normalizedItem.kind,
        lang,
      });
      onClose();
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isId
            ? 'Gagal mencatat mutasi stok.'
            : 'Failed to record stock movement.'),
      );
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  return (
    <InventoryModalShell
      titleId="stock-adjustment-title"
      title={
        isId
          ? `Kelola & Mutasi Stok: ${item.name}`
          : `Stock Adjustment: ${item.name}`
      }
      subtitle={`${isId ? 'Stok saat ini' : 'Current stock'}: ${normalizedItem.quantity} ${normalizedItem.unit} (${isId ? 'Min' : 'Min'}: ${normalizedItem.minStock} ${normalizedItem.unit})`}
      maxWidthClass="max-w-lg"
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

        <div>
          <p className="mb-1.5 text-xs font-bold text-[var(--app-text-primary)]">
            {isId ? 'Tipe Mutasi Stok' : 'Mutation Type'} *
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {MUTATION_TYPES.map((mt) => {
              const active = formData.type === mt.id;
              return (
                <button
                  key={mt.id}
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      type: mt.id,
                      quantity:
                        mt.id === 'opname'
                          ? normalizedItem.quantity
                          : prev.quantity,
                      unit: normalizedItem.unit,
                    }))
                  }
                  aria-pressed={active}
                  className={`min-h-[38px] rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                      : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  {isId ? mt.labelId : mt.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="adj-qty-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {formData.type === 'opname'
                ? isId
                  ? 'Jumlah Fisik Aktual (Opname)'
                  : 'Actual Physical Count'
                : formData.type === 'adjustment'
                  ? isId
                    ? 'Selisih (+/-)'
                    : 'Adjustment Delta (+/-)'
                  : isId
                    ? 'Kuantitas Mutasi'
                    : 'Mutation Quantity'}{' '}
              *
            </label>
            <input
              id="adj-qty-input"
              type="number"
              step={normalizedItem.isMenu ? '1' : 'any'}
              value={formData.quantity}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, quantity: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-extrabold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.quantity && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.quantity}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="adj-unit-select"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Satuan Input (Konversi Otomatis)' : 'Input Unit'}
            </label>
            <select
              id="adj-unit-select"
              value={formData.unit}
              disabled={normalizedItem.isMenu}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, unit: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none disabled:opacity-75"
            >
              {compatibleUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
            {errors.unit && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.unit}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="adj-reason-input"
            className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Alasan & Catatan Audit Trail' : 'Audit Reason'} *
          </label>
          <input
            id="adj-reason-input"
            type="text"
            value={formData.reason}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, reason: e.target.value }))
            }
            placeholder={
              isId
                ? 'Contoh: Pemakaian produksi batch siang / Penyesuaian opname gudang'
                : 'Example: Afternoon batch production usage / Warehouse stock count'
            }
            className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          />
          {errors.reason && (
            <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
              {errors.reason}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="adj-ref-input"
            className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Referensi Dokumen / PO / Batch (Opsional)' : 'Reference ID (Optional)'}
          </label>
          <input
            id="adj-ref-input"
            type="text"
            value={formData.referenceId}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, referenceId: e.target.value }))
            }
            placeholder="BATCH-01 / PO-20261119-001"
            className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          />
        </div>

        {/* Live Stock & Valuation Preview */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-xs">
          <div>
            <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {isId ? 'Stok Sebelum' : 'Before'}
            </p>
            <p className="mt-0.5 font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {normalizedItem.quantity} {normalizedItem.unit}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {isId ? 'Stok Sesudah' : 'After'}
            </p>
            <p
              className={`mt-0.5 font-extrabold tabular-nums ${
                !preview.valid
                  ? 'text-[var(--app-danger-text)]'
                  : nextStatus === 'safe'
                    ? 'text-[var(--app-success-text)]'
                    : 'text-[var(--app-warning-text)]'
              }`}
            >
              {preview.stockAfter} {normalizedItem.unit}
            </p>
          </div>

          <div className="text-right">
            <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {isId ? 'Nilai Stok Baru' : 'New Value'}
            </p>
            <p className="mt-0.5 font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(
                Math.max(0, preview.stockAfter) * normalizedItem.costPerUnit,
                true,
              )}
            </p>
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
            disabled={isSubmitting || !preview.valid}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>
              {isId ? 'Simpan Mutasi Stok' : 'Record Stock Movement'}
            </span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}
