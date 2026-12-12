import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import { formatRupiah } from '../../utils/currency';
import { resolveStockStatus } from '../../utils/inventoryCalculations';
import {
  computeAdjustedStock,
  validateStockAdjustment,
} from '../../utils/stockValidation';
import InventoryModalShell from './InventoryModalShell';

const STOCK_ACTION_MODES = [
  { id: 'in', labelId: 'Tambah Stok', labelEn: 'Add Stock' },
  { id: 'out', labelId: 'Kurangi Stok', labelEn: 'Reduce Stock' },
  { id: 'waste', labelId: 'Rusak / Basi', labelEn: 'Damaged / Spoiled' },
  { id: 'opname', labelId: 'Sesuaikan Fisik', labelEn: 'Physical Count' },
];

function resolveInitialMode(initialType) {
  if (initialType === 'out') return 'out';
  if (initialType === 'waste') return 'waste';
  if (initialType === 'opname' || initialType === 'adjustment') return 'opname';
  return 'in';
}

export default function StockAdjustmentModal({
  item,
  initialType = 'in',
  onSubmitAdjustment,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const submitLockRef = useRef(false);

  const normalizedItem = useMemo(() => {
    const isMenu =
      item?.kind === 'menu' ||
      item?.sellingPrice !== undefined ||
      item?.salesType !== undefined;
    const unit = item?.unit || 'pcs';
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

  const initialMode = resolveInitialMode(initialType);
  const [formData, setFormData] = useState({
    type: initialMode,
    quantity: initialMode === 'opname' ? String(normalizedItem.quantity) : '1',
    unit: normalizedItem.unit,
    reason: '',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const preview = useMemo(
    () =>
      computeAdjustedStock(
        normalizedItem,
        formData.type,
        formData.quantity === '' ? Number.NaN : formData.quantity,
        normalizedItem.unit,
      ),
    [normalizedItem, formData.type, formData.quantity],
  );

  const nextStatus = resolveStockStatus(preview.stockAfter, normalizedItem.minStock);

  const quantityFieldLabel = useMemo(() => {
    if (formData.type === 'in') return isId ? 'Jumlah Tambah' : 'Amount to Add';
    if (formData.type === 'out') return isId ? 'Jumlah Kurang' : 'Amount to Reduce';
    if (formData.type === 'waste') return isId ? 'Jumlah Rusak' : 'Damaged Amount';
    return isId ? 'Stok Fisik di Rak' : 'Physical Stock on Shelf';
  }, [formData.type, isId]);

  const handleModeChange = (modeId) => {
    setErrors({});
    setFormData((prev) => ({
      ...prev,
      type: modeId,
      quantity:
        modeId === 'opname'
          ? String(normalizedItem.quantity)
          : prev.type === 'opname'
            ? '1'
            : prev.quantity || '1',
      unit: normalizedItem.unit,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const validation = validateStockAdjustment(
      { ...formData, unit: normalizedItem.unit },
      normalizedItem,
      lang,
    );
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
        quantity: Number(formData.quantity),
        unit: normalizedItem.unit,
        referenceId: '',
        itemType: normalizedItem.kind,
        lang,
      });
      onClose();
    } catch (err) {
      setSubmitError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyimpan perubahan stok.',
          context: 'Stock Adjustment',
        }),
      );
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const formattedDelta =
    preview.valid && preview.delta !== 0
      ? `${preview.delta > 0 ? '+' : ''}${preview.delta}`
      : '';

  return (
    <InventoryModalShell
      titleId="stock-adjustment-title"
      title={
        isId
          ? `Atur Stok: ${item.name}`
          : `Adjust Stock: ${item.name}`
      }
      subtitle={`${isId ? 'Stok saat ini' : 'Current stock'}: ${normalizedItem.quantity} ${normalizedItem.unit}`}
      maxWidthClass="max-w-md"
      disableEscapeClose={isSubmitting}
      onClose={isSubmitting ? () => {} : onClose}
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

        {/* 2x2 Mode Pills */}
        <div className="grid grid-cols-2 gap-2" role="group" aria-label={isId ? 'Pilihan atur stok' : 'Stock adjustment modes'}>
          {STOCK_ACTION_MODES.map((mode) => {
            const active = formData.type === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleModeChange(mode.id)}
                aria-pressed={active}
                className={`min-h-[40px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)] shadow-2xs'
                    : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                {isId ? mode.labelId : mode.labelEn}
              </button>
            );
          })}
        </div>

        {/* Quantity Input with Inline Unit Suffix */}
        <div>
          <label
            htmlFor="adj-qty-input"
            className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
          >
            {quantityFieldLabel}
          </label>
          <div className="relative">
            <input
              id="adj-qty-input"
              type="number"
              min={formData.type === 'opname' ? '0' : '1'}
              step={normalizedItem.isMenu ? '1' : 'any'}
              value={formData.quantity}
              onChange={(e) => {
                setErrors({});
                setFormData((prev) => ({ ...prev, quantity: e.target.value }));
              }}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-3.5 pr-14 text-sm font-extrabold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--app-text-muted)]">
              {normalizedItem.unit}
            </span>
          </div>
          {errors.quantity && (
            <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
              {errors.quantity}
            </p>
          )}
        </div>

        {/* Optional Note */}
        <div>
          <label
            htmlFor="adj-reason-input"
            className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Catatan' : 'Note'}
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
                ? 'Contoh: Produksi baru / kemasan rusak'
                : 'Example: New batch / damaged packaging'
            }
            className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          />
        </div>

        {/* Compact 3-Column Preview: Stok Lama | Stok Baru | Nilai Modal */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-xs">
          <div>
            <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {isId ? 'Stok Lama' : 'Old Stock'}
            </p>
            <p className="mt-0.5 font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {normalizedItem.quantity} {normalizedItem.unit}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {isId ? 'Stok Baru' : 'New Stock'}
            </p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-1">
              <span
                className={`font-extrabold tabular-nums ${
                  !preview.valid
                    ? 'text-[var(--app-danger-text)]'
                    : nextStatus === 'safe'
                      ? 'text-[var(--app-success-text)]'
                      : 'text-[var(--app-warning-text)]'
                }`}
              >
                {preview.valid ? preview.stockAfter : '-'} {normalizedItem.unit}
              </span>
              {formattedDelta && (
                <span
                  className={`text-[10px] font-bold tabular-nums ${
                    preview.delta > 0
                      ? 'text-[var(--app-success-text)]'
                      : 'text-[var(--app-danger-text)]'
                  }`}
                >
                  ({formattedDelta})
                </span>
              )}
            </div>
          </div>

          <div className="text-right">
            <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {isId ? 'Nilai Modal' : 'Cost Value'}
            </p>
            <p className="mt-0.5 font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(
                Math.max(0, preview.valid ? preview.stockAfter : normalizedItem.quantity) *
                  normalizedItem.costPerUnit,
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)] disabled:opacity-50"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !preview.valid}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
          >
            {isSubmitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>{isId ? 'Simpan Stok' : 'Save Stock'}</span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}
