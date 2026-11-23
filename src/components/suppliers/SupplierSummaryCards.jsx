import React from 'react';
import {
  Archive,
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
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
    >
      {/* 1. Total Supplier */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.kpiTotalLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Building2 className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {kpis.totalSuppliers}
            </span>
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Pemasok' : 'Vendors'}
            </span>
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId
              ? `${rawCount} Bahan Baku • ${packCount} Kemasan`
              : `${rawCount} Ingredients • ${packCount} Packaging`}
          </p>
        </div>
      </article>

      {/* 2. Supplier Aktif */}
      <article
        className={`flex flex-col justify-between rounded-2xl border bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors ${
          statusFilter === 'active'
            ? 'border-[var(--app-success-border)] ring-2 ring-[var(--app-success-text)]/20'
            : 'border-[var(--app-border)]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.kpiActiveLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
          >
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-[var(--app-success-text)] tabular-nums">
              {kpis.activeSuppliers}
            </span>
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Siap PO' : 'PO Ready'}
            </span>
          </p>
          <button
            type="button"
            onClick={() =>
              onToggleStatusFilter(statusFilter === 'active' ? 'all' : 'active')
            }
            className="mt-2 inline-flex min-h-[28px] items-center rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            {statusFilter === 'active'
              ? isId
                ? 'Menampilkan Aktif (Klik Reset)'
                : 'Filtered Active (Reset)'
              : isId
                ? 'Filter Supplier Aktif'
                : 'Filter Active'}
          </button>
        </div>
      </article>

      {/* 3. Supplier Nonaktif */}
      <article
        className={`flex flex-col justify-between rounded-2xl border bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors ${
          statusFilter === 'inactive'
            ? 'border-[var(--app-primary-border)] ring-2 ring-[var(--app-primary-accent)]/20'
            : 'border-[var(--app-border)]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.kpiInactiveLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]"
          >
            <Archive className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {kpis.inactiveSuppliers}
            </span>
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Diarsipkan' : 'Archived'}
            </span>
          </p>
          <button
            type="button"
            onClick={() =>
              onToggleStatusFilter(
                statusFilter === 'inactive' ? 'all' : 'inactive',
              )
            }
            className="mt-2 inline-flex min-h-[28px] items-center rounded-full border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            {statusFilter === 'inactive'
              ? isId
                ? 'Menampilkan Nonaktif (Reset)'
                : 'Filtered Inactive (Reset)'
              : isId
                ? 'Lihat Arsip Nonaktif'
                : 'View Archived'}
          </button>
        </div>
      </article>

      {/* 4. Total Purchase Order */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.kpiTotalPoLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]"
          >
            <ClipboardList className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {kpis.nonCancelledPurchaseOrders}
            </span>
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              PO
            </span>
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId
              ? `${kpis.activePurchaseOrders} Berjalan • ${kpis.completedPurchaseOrders} Selesai`
              : `${kpis.activePurchaseOrders} Open • ${kpis.completedPurchaseOrders} Completed`}
          </p>
        </div>
      </article>

      {/* 5. Total Nilai Pembelian */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.kpiTotalValueLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]"
          >
            <Wallet className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2.5">
          <p className="text-xl font-extrabold tracking-tight text-[var(--app-primary-accent)] tabular-nums sm:text-2xl">
            {formatRupiah(kpis.totalPurchaseValue, true)}
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId ? 'Nilai Diterima:' : 'Received:'}{' '}
            <span className="font-bold text-[var(--app-success-text)]">
              {formatRupiah(kpis.totalReceivedValue, true)}
            </span>
          </p>
        </div>
      </article>
    </section>
  );
}
