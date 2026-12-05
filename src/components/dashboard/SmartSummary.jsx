import React, { useState } from 'react';
import { AlertTriangle, RefreshCw, Sparkles } from 'lucide-react';
import { formatRupiah } from '../../services/dashboardService';
import { fetchSmartSummary } from '../../services/smartSummaryService';
import { getWibDateKey } from '../../utils/transactionValidation';

function MetricChips({ metrics, isId }) {
  const chips = [
    [isId ? 'Pemasukan' : 'Income', formatRupiah(metrics.total_income)],
    [isId ? 'Pengeluaran' : 'Expenses', formatRupiah(metrics.total_expense)],
    [isId ? 'Laba' : 'Profit', `${formatRupiah(metrics.profit)} (${metrics.profit_margin_pct}%)`],
    [isId ? 'Porsi bahan baku' : 'Raw material share', `${metrics.raw_material_share_pct}%`],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {chips.map(([label, value], i) => {
        const warn = i === 3 && metrics.raw_material_alert;
        return (
          <div key={label} className="rounded-xl bg-[var(--app-surface-secondary)] p-3">
            <dt className="flex items-center gap-1 text-xs text-[var(--app-text-muted)]">
              {label}
              {warn && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" aria-label={isId ? 'di atas 46%' : 'above 46%'} />}
            </dt>
            <dd className="text-sm font-bold text-[var(--app-text-primary)]">{value}</dd>
          </div>
        );
      })}
    </dl>
  );
}

export default function SmartSummary({ lang }) {
  const isId = lang === 'ID';
  const thisMonth = getWibDateKey().slice(0, 7);
  const [period, setPeriod] = useState(thisMonth);
  const [state, setState] = useState({ status: 'idle', data: null, error: null });

  const generate = () => {
    setState({ status: 'loading', data: null, error: null });
    fetchSmartSummary(period)
      .then((data) => setState({ status: 'ready', data, error: null }))
      .catch((error) => {
        console.error('Smart Summary failed:', error);
        setState({ status: 'error', data: null, error });
      });
  };

  const { status, data, error } = state;
  const metrics = data?.metrics || error?.metrics;
  const buttonClass =
    'btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]';

  return (
    <section aria-labelledby="smart-summary-heading" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="smart-summary-heading" className="text-base font-bold text-[var(--app-text-primary)] sm:text-lg">
          {isId ? 'Smart Summary Bulanan' : 'Monthly Smart Summary'}
        </h2>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="smart-summary-period">
            {isId ? 'Bulan' : 'Month'}
          </label>
          <input
            id="smart-summary-period"
            type="month"
            value={period}
            max={thisMonth}
            onChange={(e) => e.target.value && setPeriod(e.target.value)}
            className="min-h-[36px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2 text-xs text-[var(--app-text-primary)]"
          />
          <button type="button" onClick={generate} disabled={status === 'loading'} className={buttonClass}>
            {status === 'error' ? (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {status === 'loading'
              ? isId ? 'Menyusun...' : 'Writing...'
              : status === 'error'
                ? isId ? 'Coba lagi' : 'Try again'
                : isId ? 'Buat ringkasan' : 'Summarize'}
          </button>
        </div>
      </div>

      <div className="surface-card space-y-4 rounded-2xl p-4" aria-live="polite" aria-busy={status === 'loading'}>
        {status === 'idle' && (
          <p className="text-sm text-[var(--app-text-secondary)]">
            {isId
              ? 'Pilih bulan lalu tekan "Buat ringkasan". Angka dihitung dari transaksi, lalu Gemini merangkumnya untuk Anda.'
              : 'Pick a month and press "Summarize". Numbers come from your transactions; Gemini turns them into a short summary.'}
          </p>
        )}
        {status === 'loading' && <div className="h-24 animate-pulse rounded-xl bg-[var(--app-surface-secondary)]" />}
        {status === 'error' && (
          <p role="alert" className="text-sm text-[var(--app-text-secondary)]">
            {error.message}
            {metrics && (isId ? ' Angka bulan ini tetap ditampilkan di bawah.' : ' The month’s numbers are still shown below.')}
          </p>
        )}
        {status === 'ready' && (
          <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--app-text-primary)]">{data.summary}</p>
        )}
        {metrics && (metrics.total_income > 0 || metrics.total_expense > 0) && (
          <MetricChips metrics={metrics} isId={isId} />
        )}
        {status === 'ready' && data.model && (
          <p className="text-xs text-[var(--app-text-muted)]">
            {isId ? `Dibuat oleh ${data.model} · cek ulang angka penting di Laporan Keuangan.` : `Written by ${data.model} · double-check key figures in Financial Reports.`}
          </p>
        )}
      </div>
    </section>
  );
}
