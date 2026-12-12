import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, ClipboardCheck, Loader2, Search } from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import { formatRupiah } from '../../utils/currency';
import InventoryModalShell from './InventoryModalShell';

export default function StockOpnameModal({
  products = [],
  onSubmitOpname,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const submitLockRef = useRef(false);

  const activeProducts = useMemo(() => {
    return (products || [])
      .filter((p) => p && p.isActive !== false && p.salesType !== 'inactive')
      .slice()
      .sort((a, b) => {
        const orderDiff = (Number(a.catalogOrder) || 999) - (Number(b.catalogOrder) || 999);
        if (orderDiff !== 0) return orderDiff;
        return String(a.name || '').localeCompare(String(b.name || ''), 'id');
      });
  }, [products]);

  const [physicalInputs, setPhysicalInputs] = useState(() => {
    const init = {};
    for (const prod of activeProducts) {
      init[prod.id] = String(
        Math.max(0, Math.round(Number(prod.stock ?? prod.stockQty ?? 0) || 0)),
      );
    }
    return init;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [note, setNote] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const rowsWithDiff = useMemo(() => {
    return activeProducts.map((prod) => {
      const systemStock = Math.max(
        0,
        Math.round(Number(prod.stock ?? prod.stockQty ?? 0) || 0),
      );
      const unit = prod.unit || 'pcs';
      const costPerUnit = Math.max(
        0,
        Math.round(Number(prod.hpp ?? prod.costPrice ?? 0) || 0),
      );
      const rawVal =
        physicalInputs[prod.id] !== undefined
          ? physicalInputs[prod.id]
          : String(systemStock);
      const trimmed = String(rawVal).trim();
      const parsed = trimmed === '' ? Number.NaN : Number(trimmed);
      const isValid = trimmed !== '' && Number.isFinite(parsed) && parsed >= 0;
      const physicalStock = isValid ? Math.round(parsed) : systemStock;
      const diff = isValid ? physicalStock - systemStock : 0;
      const valueDelta = diff * costPerUnit;

      return {
        product: prod,
        id: prod.id,
        name: prod.name,
        unit,
        costPerUnit,
        systemStock,
        rawVal,
        isValid,
        physicalStock,
        diff,
        valueDelta,
      };
    });
  }, [activeProducts, physicalInputs]);

  const filteredRows = useMemo(() => {
    const q = String(searchQuery || '').trim().toLowerCase();
    if (!q) return rowsWithDiff;
    return rowsWithDiff.filter((row) =>
      String(row.name || '').toLowerCase().includes(q),
    );
  }, [rowsWithDiff, searchQuery]);

  const summary = useMemo(() => {
    let changedCount = 0;
    let totalValueDelta = 0;
    let hasInvalid = false;

    for (const row of rowsWithDiff) {
      if (!row.isValid) hasInvalid = true;
      if (row.isValid && row.diff !== 0) {
        changedCount += 1;
        totalValueDelta += row.valueDelta;
      }
    }

    return {
      changedCount,
      totalValueDelta,
      hasInvalid,
    };
  }, [rowsWithDiff]);

  const changedEntries = useMemo(
    () =>
      rowsWithDiff
        .filter((r) => r.isValid && r.diff !== 0)
        .map((r) => ({
          productId: r.id,
          physicalStock: r.physicalStock,
        })),
    [rowsWithDiff],
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (
      isSubmitting ||
      submitLockRef.current ||
      summary.hasInvalid ||
      changedEntries.length === 0
    ) {
      return;
    }

    setSubmitError('');
    setIsSubmitting(true);
    submitLockRef.current = true;
    try {
      await onSubmitOpname(changedEntries, note);
      onClose();
    } catch (err) {
      setSubmitError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyimpan hasil stok opname.',
          context: 'Stock Opname',
        }),
      );
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  return (
    <InventoryModalShell
      titleId="stock-opname-modal-title"
      title={isId ? 'Stok Opname' : 'Stock Opname'}
      subtitle={
        isId
          ? `${activeProducts.length} produk aktif`
          : `${activeProducts.length} active products`
      }
      maxWidthClass="max-w-2xl"
      disableEscapeClose={isSubmitting}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-[var(--app-text-secondary)]">
            {summary.changedCount > 0 ? (
              <span>
                <strong className="font-extrabold text-[var(--app-text-primary)]">
                  {summary.changedCount}
                </strong>{' '}
                {isId ? 'produk berubah' : 'products modified'}
                {' • '}
                {isId ? 'Perubahan nilai modal:' : 'Cost value delta:'}{' '}
                <strong
                  className={`font-extrabold tabular-nums ${
                    summary.totalValueDelta > 0
                      ? 'text-[var(--app-success-text)]'
                      : summary.totalValueDelta < 0
                        ? 'text-[var(--app-danger-text)]'
                        : 'text-[var(--app-text-primary)]'
                  }`}
                >
                  {summary.totalValueDelta > 0 ? '+' : ''}
                  {formatRupiah(summary.totalValueDelta)}
                </strong>
              </span>
            ) : (
              <span>
                {isId
                  ? 'Semua stok sesuai dengan sistem'
                  : 'All stocks match system'}
              </span>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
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
              form="bulk-stock-opname-form"
              disabled={
                isSubmitting || summary.hasInvalid || changedEntries.length === 0
              }
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isId ? 'Simpan Opname' : 'Save Opname'}</span>
            </button>
          </div>
        </div>
      }
      onClose={isSubmitting ? () => {} : onClose}
    >
      <form
        id="bulk-stock-opname-form"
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

        {/* Top Row: Search + Catatan Opname */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isId ? 'Cari produk...' : 'Search product...'}
              aria-label={isId ? 'Cari produk opname' : 'Search opname product'}
              className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>

          <div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isId
                  ? 'Catatan opname (contoh: Cek stok mingguan)'
                  : 'Opname note (e.g., Weekly count)'
              }
              aria-label={isId ? 'Catatan Opname' : 'Opname Note'}
              className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>
        </div>

        {/* Product Checklist Table */}
        {activeProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)]/50 p-6 text-center text-xs font-semibold text-[var(--app-text-secondary)]">
            {isId ? 'Belum ada produk aktif.' : 'No active products.'}
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)]/50 p-6 text-center text-xs font-semibold text-[var(--app-text-secondary)]">
            {isId
              ? 'Produk tidak ditemukan.'
              : 'No matching products.'}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[var(--app-border)]">
            {/* Desktop Column Header */}
            <div className="hidden grid-cols-12 items-center gap-2 border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)] sm:grid">
              <div className="col-span-5">{isId ? 'Produk' : 'Product'}</div>
              <div className="col-span-2 text-right">
                {isId ? 'Stok Sistem' : 'System'}
              </div>
              <div className="col-span-3 text-center">
                {isId ? 'Stok Fisik' : 'Physical'}
              </div>
              <div className="col-span-2 text-right">{isId ? 'Selisih' : 'Diff'}</div>
            </div>

            <div className="divide-y divide-[var(--app-divider)] bg-[var(--app-card-bg)]">
              {filteredRows.map((row) => {
                const isModified = row.isValid && row.diff !== 0;
                return (
                  <div
                    key={row.id}
                    className={`grid grid-cols-12 items-center gap-2 px-3.5 py-2.5 transition-colors ${
                      isModified
                        ? 'bg-[var(--app-primary-subtle)]/45'
                        : 'hover:bg-[var(--app-surface-secondary)]/50'
                    }`}
                  >
                    {/* Product Name + Cost Hint */}
                    <div className="col-span-7 min-w-0 sm:col-span-5">
                      <p className="truncate text-xs font-bold text-[var(--app-text-primary)]">
                        {row.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)] sm:hidden">
                        {isId ? 'Sistem:' : 'System:'}{' '}
                        <strong className="tabular-nums">
                          {row.systemStock} {row.unit}
                        </strong>
                      </p>
                    </div>

                    {/* System Stock (Desktop) */}
                    <div className="hidden text-right text-xs font-bold text-[var(--app-text-secondary)] tabular-nums sm:col-span-2 sm:block">
                      {row.systemStock} {row.unit}
                    </div>

                    {/* Physical Stock Input */}
                    <div className="col-span-5 flex items-center justify-end gap-1.5 sm:col-span-3 sm:justify-center">
                      <div className="relative w-24 sm:w-28">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          aria-label={`${isId ? 'Stok fisik' : 'Physical stock'} ${row.name}`}
                          value={row.rawVal}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPhysicalInputs((prev) => ({
                              ...prev,
                              [row.id]: val,
                            }));
                          }}
                          className={`h-9 w-full rounded-xl border bg-[var(--app-input-bg)] pl-2.5 pr-9 text-right text-xs font-extrabold tabular-nums text-[var(--app-text-primary)] focus:outline-none ${
                            !row.isValid
                              ? 'border-[var(--app-danger)] focus:border-[var(--app-danger)]'
                              : isModified
                                ? 'border-[var(--app-primary-border)] focus:border-[var(--app-primary-accent)]'
                                : 'border-[var(--app-border)] focus:border-[var(--app-primary-accent)]'
                          }`}
                        />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[var(--app-text-muted)]">
                          {row.unit}
                        </span>
                      </div>
                    </div>

                    {/* Diff Badge */}
                    <div className="col-span-12 flex items-center justify-between pt-0.5 sm:col-span-2 sm:justify-end sm:pt-0">
                      <span className="text-[11px] text-[var(--app-text-muted)] sm:hidden">
                        {isId ? 'Selisih:' : 'Diff:'}
                      </span>
                      {!row.isValid ? (
                        <span className="inline-flex items-center rounded-full border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-danger-text)]">
                          {isId ? 'Tidak valid' : 'Invalid'}
                        </span>
                      ) : row.diff === 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--app-surface-secondary)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-text-muted)]">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          {isId ? 'Pas' : 'Match'}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                            row.diff > 0
                              ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                              : 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                          }`}
                        >
                          {row.diff > 0 ? `+${row.diff}` : row.diff}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </form>
    </InventoryModalShell>
  );
}
