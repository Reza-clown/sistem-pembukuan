import React from 'react';
import { Award, ChevronRight, ShoppingBag, UserCheck, Users } from 'lucide-react';
import { getCustomerTypeBadgeMeta } from '../../services/customerService';
import { formatRupiah } from '../../utils/currency';

export default function CustomerAnalyticsCard({
  analytics,
  periodLabel = '',
  loading = false,
  onNavigateCustomers,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const registered = analytics?.registered || {
    revenue: 0,
    transactionsCount: 0,
    shareRevenuePct: 0,
    shareCountPct: 0,
    averageBasket: 0,
  };
  const walkIn = analytics?.walkIn || {
    revenue: 0,
    transactionsCount: 0,
    shareRevenuePct: 0,
    shareCountPct: 0,
    averageBasket: 0,
  };
  const topCustomers = Array.isArray(analytics?.topCustomers)
    ? analytics.topCustomers
    : [];

  return (
    <section
      aria-labelledby="customer-analytics-heading"
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-[var(--app-shadow-card)]"
    >
      <div className="mb-4 flex flex-col gap-2 border-b border-[var(--app-divider)] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-subtle)] text-[var(--app-primary-accent)]">
            <Users className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="customer-analytics-heading"
              className="text-sm font-extrabold text-[var(--app-text-primary)] sm:text-base"
            >
              {isId ? 'Analitik Pelanggan' : 'Customer Analytics'}
            </h2>
            <p className="text-[11px] text-[var(--app-text-secondary)]">
              {isId
                ? `Pesanan selesai • Periode: ${periodLabel || 'Semua Waktu'}`
                : `Completed orders • Period: ${periodLabel || 'All Time'}`}
            </p>
          </div>
        </div>

        {onNavigateCustomers && (
          <button
            type="button"
            onClick={onNavigateCustomers}
            className="inline-flex h-8 items-center gap-1 self-start rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)] sm:self-auto"
          >
            <span>{isId ? 'Kelola Pelanggan' : 'Manage Customers'}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Registered vs General Customer Comparison */}
        <div className="space-y-3 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/45 p-4">
            <div className="mb-2 flex items-center justify-between text-xs font-bold text-[var(--app-text-secondary)]">
              <span>{isId ? 'Komposisi Pendapatan' : 'Sales Revenue Split'}</span>
              <span className="tabular-nums text-[var(--app-text-primary)]">
                {analytics?.totalCount || 0} {isId ? 'transaksi' : 'orders'}
              </span>
            </div>

            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--app-surface-secondary)]">
              <div
                style={{ width: `${Math.min(100, Math.max(0, registered.shareRevenuePct))}%` }}
                className="h-full bg-[var(--app-primary-accent)] transition-all duration-300"
                title={
                  isId
                    ? `Pelanggan Terdaftar: ${registered.shareRevenuePct}%`
                    : `Registered Customers: ${registered.shareRevenuePct}%`
                }
              />
              <div
                style={{ width: `${Math.min(100, Math.max(0, walkIn.shareRevenuePct))}%` }}
                className="h-full bg-slate-400/60 transition-all duration-300 dark:bg-slate-500/60"
                title={`Pelanggan Umum: ${walkIn.shareRevenuePct}%`}
              />
            </div>

            <div className="mt-3.5 space-y-2.5">
              {/* Registered Customers */}
              <div className="rounded-xl border border-[var(--app-primary-border)]/70 bg-[var(--app-card-bg)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--app-primary-accent)]" />
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--app-text-primary)]">
                      <UserCheck className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                      {isId ? 'Pelanggan Terdaftar' : 'Registered Customers'}
                    </span>
                  </div>
                  <span className="rounded-md bg-[var(--app-primary-subtle)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                    {registered.shareRevenuePct}%
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <p className="text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                    {formatRupiah(registered.revenue, true)}
                  </p>
                  <p className="text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
                    {registered.transactionsCount} {isId ? 'trx' : 'orders'} •{' '}
                    {isId ? 'Rata-rata' : 'Avg'} {formatRupiah(registered.averageBasket, true)}
                  </p>
                </div>
              </div>

              {/* Pelanggan Umum */}
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-400 dark:bg-slate-500" />
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--app-text-primary)]">
                      <ShoppingBag className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                      {isId ? 'Pelanggan Umum' : 'General Customer'}
                    </span>
                  </div>
                  <span className="rounded-md bg-[var(--app-surface-secondary)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--app-text-secondary)] tabular-nums">
                    {walkIn.shareRevenuePct}%
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <p className="text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                    {formatRupiah(walkIn.revenue, true)}
                  </p>
                  <p className="text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
                    {walkIn.transactionsCount} {isId ? 'trx' : 'orders'} •{' '}
                    {isId ? 'Rata-rata' : 'Avg'} {formatRupiah(walkIn.averageBasket, true)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Top 5 Customers */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/35 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
                <Award className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                <span>{isId ? 'Top 5 Pelanggan Periode Ini' : 'Top 5 Customers This Period'}</span>
              </h3>
              {loading && (
                <span className="text-[11px] font-semibold text-[var(--app-text-muted)]">
                  {isId ? 'Memperbarui...' : 'Refreshing...'}
                </span>
              )}
            </div>

            {topCustomers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-8 text-center">
                <p className="text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId
                    ? 'Belum ada transaksi dari pelanggan terdaftar pada periode ini.'
                    : 'No completed transactions from registered customers in this period.'}
                </p>
                <p className="mt-1 text-[11px] text-[var(--app-text-muted)]">
                  {isId
                    ? 'Pilih profil pelanggan saat checkout di POS agar peringkat belanja otomatis terisi.'
                    : 'Assign a customer profile during POS checkout to track top buyers automatically.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {topCustomers.map((cust, index) => {
                  const badgeMeta = getCustomerTypeBadgeMeta(cust.customerType, lang);
                  return (
                    <div
                      key={cust.customerId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                            index === 0
                              ? 'bg-[var(--app-primary-accent)] text-white'
                              : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                          }`}
                        >
                          #{index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                              {cust.name}
                            </p>
                            <span
                              className={`inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none ${badgeMeta.badgeClass}`}
                            >
                              {badgeMeta.label}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[var(--app-text-muted)] tabular-nums">
                            {cust.transactionsCount} {isId ? 'transaksi' : 'orders'}
                            {cust.phone ? ` • ${cust.phone}` : ''}
                            {cust.email ? ` • ${cust.email}` : ''}
                            {` • ${isId ? 'Rata-rata' : 'Avg'} ${formatRupiah(cust.averageBasket, true)}`}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-xs font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                          {formatRupiah(cust.totalSpend, true)}
                        </p>
                        <p className="text-[10px] font-semibold text-[var(--app-text-muted)] tabular-nums">
                          {cust.revenueSharePct}% {isId ? 'pendapatan' : 'share'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
