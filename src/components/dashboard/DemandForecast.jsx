import React, { useEffect, useState } from 'react';
import { ReceiptText, RefreshCw, TrendingUp } from 'lucide-react';
import { getModelErrorMessage } from '../../lib/tfModel';
import { fetchDemandForecast } from '../../services/demandForecastService';

// refreshKey: bump it to re-run the forecast silently (the dashboard does on realtime transaction changes).
export default function DemandForecast({ lang, refreshKey = 0 }) {
  const isId = lang === 'ID';
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    fetchDemandForecast()
      .then((data) => alive && setState({ status: 'ready', data, error: null }))
      .catch((err) => {
        console.error('Demand forecast failed:', err);
        if (alive) setState({ status: 'error', data: null, error: err });
      });
    return () => {
      alive = false;
    };
  }, [attempt, refreshKey]);

  const retry = () => {
    setState({ status: 'loading', data: null, error: null });
    setAttempt((n) => n + 1);
  };

  const { status, data, error } = state;

  return (
    <section aria-labelledby="demand-forecast-heading" className="space-y-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="demand-forecast-heading"
          className="text-base font-bold text-[var(--app-text-primary)] sm:text-lg"
        >
          {isId ? 'Prediksi Penjualan Hari Ini' : "Today's Sales Forecast"}
        </h2>
        {status === 'ready' && (
          <span className="text-xs text-[var(--app-text-muted)]">
            {isId
              ? `Model TensorFlow.js · rata-rata meleset ±${data.testMae.toLocaleString('id-ID', { maximumFractionDigits: 1 })} pcs per produk`
              : `TensorFlow.js model · typical error ±${data.testMae.toLocaleString('en-US', { maximumFractionDigits: 1 })} pcs per product`}
          </span>
        )}
      </div>

      {status === 'error' && (
        <div
          role="alert"
          className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-sm text-[var(--app-text-secondary)]"
        >
          <span>{getModelErrorMessage(error, isId ? 'ID' : 'EN')}</span>
          <button
            type="button"
            onClick={retry}
            className="btn-press inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {isId ? 'Coba lagi' : 'Try again'}
          </button>
        </div>
      )}

      {status === 'ready' && !data.hasHistory && (
        <p className="surface-card rounded-2xl p-4 text-sm text-[var(--app-text-secondary)]">
          {isId
            ? 'Belum ada penjualan dalam 14 hari terakhir, jadi prediksi di bawah hanya kira-kira.'
            : 'No sales in the last 14 days, so the forecast below is only a rough guess.'}
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6" aria-busy={status === 'loading'}>
        {status === 'loading' &&
          Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="surface-card h-[88px] animate-pulse rounded-2xl" />
          ))}
        {status === 'ready' &&
          data.items.map((item) => (
            <div key={item.name} className="surface-card flex flex-col gap-1 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                  {item.name}
                </span>
                <TrendingUp className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
              </div>
              <span className="text-xl font-bold text-[var(--app-text-primary)]">
                ~{Math.round(item.qty)} <span className="text-sm font-medium">pcs</span>
              </span>
              <span className="text-xs text-[var(--app-text-muted)]" aria-live="polite">
                {item.soldToday > Math.round(item.qty)
                  ? isId
                    ? `${item.soldToday} terjual · di atas prediksi`
                    : `${item.soldToday} sold · above forecast`
                  : isId
                    ? `${item.soldToday} terjual · sisa ~${Math.round(item.qty) - item.soldToday}`
                    : `${item.soldToday} sold · ~${Math.round(item.qty) - item.soldToday} to go`}
              </span>
            </div>
          ))}
        {status === 'ready' && (
          <div className="surface-card flex flex-col gap-1 rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Jumlah Transaksi' : 'Transactions'}
              </span>
              <ReceiptText className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
            </div>
            <span className="text-xl font-bold text-[var(--app-text-primary)]">
              {data.nota.predicted == null ? '-' : `~${data.nota.predicted}`}{' '}
              <span className="text-sm font-medium">{isId ? 'Nota' : 'Orders'}</span>
            </span>
            <span className="text-xs text-[var(--app-text-muted)]" aria-live="polite">
              {isId ? `${data.nota.today} sudah tercatat hari ini` : `${data.nota.today} recorded today`}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
