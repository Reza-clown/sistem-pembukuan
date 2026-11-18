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
  const compatibleUnits = useMemo(
    () => getCompatibleRecipeUnits(item?.unit || 'pcs'),
    [item?.unit],
  );

  const [formData, setFormData] = useState({
    type: initialType,
    quantity: initialType === 'opname' ? item.quantity : 1,
    unit: item.unit,
    reason: '',
    referenceId: '',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const preview = useMemo(
    () =>
      computeAdjustedStock(
        item,
        formData.type,
        formData.quantity,
        formData.unit,
      ),
    [item, formData.type, formData.quantity, formData.unit],
  );

  const nextStatus = resolveStockStatus(preview.stockAfter, item.minStock);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const validation = validateStockAdjustment(formData, item, lang);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitError('');
    setIsSubmitting(true);
    submitLockRef.current = true;
    try {
      await onSubmitAdjustment(item.id, { ...formData, lang });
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
      subtitle={`SKU #${item.sku} • ${isId ? 'Stok saat ini' : 'Current stock'}: ${item.quantity} ${item.unit} (${isId ? 'Batas aman' : 'Min'}: ${item.minStock} ${item.unit})`}
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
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
                      quantity: mt.id === 'opname' ? item.quantity : prev.quantity,
                      unit: item.unit,
                    }))
                  }
                  aria-pressed={active}
                  className={`min-h-[38px] rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? 'border-[#C24615] bg-[#FFF8F2] text-[#C24615] dark:border-orange-500/50 dark:bg-orange-950/50 dark:text-orange-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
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
              className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
              step="any"
              value={formData.quantity}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, quantity: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-extrabold tabular-nums text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            {errors.quantity && (
              <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                {errors.quantity}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="adj-unit-select"
              className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isId ? 'Satuan Input (Konversi Otomatis)' : 'Input Unit'}
            </label>
            <select
              id="adj-unit-select"
              value={formData.unit}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, unit: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm font-semibold text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {compatibleUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
            {errors.unit && (
              <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                {errors.unit}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="adj-reason-input"
            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
            className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-medium text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          {errors.reason && (
            <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
              {errors.reason}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="adj-ref-input"
            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
            className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-medium text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        {/* Live Stock & Valuation Preview */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {isId ? 'Stok Sebelum' : 'Before'}
            </p>
            <p className="mt-0.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
              {item.quantity} {item.unit}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {isId ? 'Stok Sesudah' : 'After'}
            </p>
            <p
              className={`mt-0.5 font-extrabold tabular-nums ${
                !preview.valid
                  ? 'text-rose-600 dark:text-rose-400'
                  : nextStatus === 'safe'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {preview.stockAfter} {item.unit}
            </p>
          </div>

          <div className="text-right">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {isId ? 'Nilai Stok Baru' : 'New Value'}
            </p>
            <p className="mt-0.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(
                Math.max(0, preview.stockAfter) * (item.costPerUnit || 0),
                true,
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !preview.valid}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C24615] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#D9531E] disabled:opacity-60"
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
