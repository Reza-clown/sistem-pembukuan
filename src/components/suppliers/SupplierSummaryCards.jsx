import React from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

export default function SupplierSummaryCards({
  kpis,
  statusFilter,
  onToggleStatusFilter,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const rawCount =
    (kpis.byCategory?.raw_material || 0) + (kpis.byCategory?.both || 0);
  const packCount = kpis.byCategory?.packaging || 0;

  return (
    <section
      aria-label={isId ? 'Ringkasan Statistik Supplier' : 'Supplier Summary Statistics'}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Total Supplier */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiTotalLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Building2 className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {kpis.totalSuppliers}
            </span>
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Supplier' : 'Vendors'}
            </span>
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId
              ? `${rawCount} bahan baku • ${packCount} kemasan`
              : `${rawCount} raw • ${packCount} packaging`}
          </p>
        </div>
      </article>

      {/* 2. Supplier Aktif */}
      <article
        className={`surface-card-interactive flex flex-col justify-between rounded-2xl p-5 ${
          statusFilter === 'active'
            ? 'border-[var(--app-success-border)] ring-2 ring-[var(--app-success-text)]/20'
            : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiActiveLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
          >
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <button
            type="button"
            onClick={() =>
              onToggleStatusFilter(statusFilter === 'active' ? 'all' : 'active')
            }
            className="text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <p className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold tracking-tight text-[var(--app-success-text)] tabular-nums">
                {kpis.activeSuppliers}
              </span>
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Siap PO' : 'Ready'}
              </span>
            </p>
          </button>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[var(--app-text-secondary)] tabular-nums">
              {kpis.inactiveSuppliers} {isId ? 'nonaktif' : 'inactive'}
            </span>
            {statusFilter === 'active' && (
              <span className="rounded-full bg-[var(--app-success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-success-text)]">
                {isId ? 'Terfilter' : 'Filtered'}
              </span>
            )}
          </div>
        </div>
      </article>

      {/* 3. Total PO */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiTotalPoLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-info-bg)] text-[var(--app-info-text)]"
          >
            <ClipboardList className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {kpis.nonCancelledPurchaseOrders}
            </span>
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              PO
            </span>
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId
              ? `${kpis.activePurchaseOrders} berjalan • ${kpis.completedPurchaseOrders} selesai`
              : `${kpis.activePurchaseOrders} open • ${kpis.completedPurchaseOrders} done`}
          </p>
        </div>
      </article>

      {/* 4. Total Pembelian */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiTotalValueLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]"
          >
            <Wallet className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <p className="text-xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums sm:text-2xl">
            {formatRupiah(kpis.totalPurchaseValue, true)}
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId ? 'Diterima:' : 'Received:'}{' '}
            <span className="font-bold text-[var(--app-success-text)]">
              {formatRupiah(kpis.totalReceivedValue, true)}
            </span>
          </p>
        </div>
      </article>
    </section>
  );
}
