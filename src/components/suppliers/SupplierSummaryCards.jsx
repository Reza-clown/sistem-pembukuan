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
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.kpiTotalLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <Building2 className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {kpis.totalSuppliers}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isId ? 'Pemasok' : 'Vendors'}
            </span>
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            {isId
              ? `${rawCount} Bahan Baku • ${packCount} Kemasan`
              : `${rawCount} Ingredients • ${packCount} Packaging`}
          </p>
        </div>
      </article>

      {/* 2. Supplier Aktif */}
      <article
        className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition-colors dark:bg-[#151B28] ${
          statusFilter === 'active'
            ? 'border-emerald-400 ring-2 ring-emerald-500/20 dark:border-emerald-600'
            : 'border-slate-200/80 dark:border-slate-800'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.kpiActiveLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400">
              {kpis.activeSuppliers}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isId ? 'Siap PO' : 'PO Ready'}
            </span>
          </p>
          <button
            type="button"
            onClick={() =>
              onToggleStatusFilter(statusFilter === 'active' ? 'all' : 'active')
            }
            className="mt-2 inline-flex min-h-[28px] items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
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
        className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition-colors dark:bg-[#151B28] ${
          statusFilter === 'inactive'
            ? 'border-slate-400 ring-2 ring-slate-400/20 dark:border-slate-500'
            : 'border-slate-200/80 dark:border-slate-800'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.kpiInactiveLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          >
            <Archive className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-slate-800 tabular-nums dark:text-white">
              {kpis.inactiveSuppliers}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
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
            className="mt-2 inline-flex min-h-[28px] items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 transition-colors hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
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
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.kpiTotalPoLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
          >
            <ClipboardList className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {kpis.nonCancelledPurchaseOrders}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              PO
            </span>
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            {isId
              ? `${kpis.activePurchaseOrders} Berjalan • ${kpis.completedPurchaseOrders} Selesai`
              : `${kpis.activePurchaseOrders} Open • ${kpis.completedPurchaseOrders} Completed`}
          </p>
        </div>
      </article>

      {/* 5. Total Nilai Pembelian */}
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.kpiTotalValueLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
          >
            <Wallet className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2.5">
          <p className="text-xl font-extrabold tracking-tight text-[#C24615] tabular-nums dark:text-orange-400 sm:text-2xl">
            {formatRupiah(kpis.totalPurchaseValue, true)}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            {isId ? 'Nilai Diterima:' : 'Received:'}{' '}
            <span className="font-bold text-emerald-700 dark:text-emerald-400">
              {formatRupiah(kpis.totalReceivedValue, true)}
            </span>
          </p>
        </div>
      </article>
    </section>
  );
}
