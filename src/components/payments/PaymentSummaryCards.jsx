import React, { useState } from 'react';
import {
  Activity,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Landmark,
  Receipt,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { formatWibTime } from '../../utils/dateFormatter';
import { formatRateBps } from '../../utils/paymentCalculator';

export default function PaymentSummaryCards({
  kpis,
  onOpenMdrCalculator,
  onOpenSettlementHistory,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [showBalanceBreakdown, setShowBalanceBreakdown] = useState(false);
  const [showFeeBreakdown, setShowFeeBreakdown] = useState(false);

  const bal = kpis?.balance || {};
  const setl = kpis?.settlement || {};
  const gw = kpis?.gateways || {};
  const fees = kpis?.fees || {};

  const nextScheduleLabel = setl.nextScheduledAt
    ? formatWibTime(setl.nextScheduledAt)
    : '23:00 WIB';

  return (
    <section
      aria-label={isId ? 'Ringkasan KPI Pembayaran Digital' : 'Digital Payment KPI Summary'}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Total Saldo Digital Tersedia */}
        <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {copy.kpiBalanceTitle}
            </h2>
            <button
              type="button"
              onClick={() => setShowBalanceBreakdown((p) => !p)}
              aria-expanded={showBalanceBreakdown}
              aria-label={
                isId
                  ? 'Rincian saldo tersedia, pending, dan diproses'
                  : 'Toggle available, pending, and processing balance breakdown'
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(bal.totalAvailableDigital || 0, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)]">
              {copy.kpiBalanceSubtitle}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
              {isId ? 'Tertunda:' : 'Pending:'} {formatRupiah(bal.pendingSettlement || 0, true)} •{' '}
              {isId ? 'Diproses:' : 'Processing:'} {formatRupiah(bal.processingBalance || 0, true)}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)]">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>{copy.kpiBalanceIndicator}</span>
              </span>
              <button
                type="button"
                onClick={() => setShowBalanceBreakdown((p) => !p)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--app-primary-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <span>{isId ? 'Rincian' : 'Details'}</span>
                {showBalanceBreakdown ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {showBalanceBreakdown && (
            <dl className="mt-3 space-y-1.5 border-t border-[var(--app-divider)] pt-3 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Saldo QRIS Tersedia' : 'QRIS Available'}
                </dt>
                <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(bal.qrisAvailable || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Saldo E-Wallet Tersedia' : 'E-Wallet Available'}
                </dt>
                <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(bal.ewalletAvailable || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Settlement Tertunda' : 'Pending Settlement'}
                </dt>
                <dd className="font-bold text-[var(--app-warning-text)] tabular-nums">
                  {formatRupiah(bal.pendingSettlement || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Sedang Diproses' : 'Processing'}
                </dt>
                <dd className="font-bold text-[var(--app-info-text)] tabular-nums">
                  {formatRupiah(bal.processingBalance || 0, true)}
                </dd>
              </div>
            </dl>
          )}
        </article>

        {/* 2. Auto-Settlement Hari Ini */}
        <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {copy.kpiSettlementTitle}
            </h2>
            <button
              type="button"
              onClick={onOpenSettlementHistory}
              aria-label={isId ? 'Lihat rincian settlement hari ini' : 'Inspect today settlements'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)] transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(setl.todayTotal || 0, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
              BCA &amp; Mandiri • {isId ? `Berikutnya ${nextScheduleLabel}` : `Next ${nextScheduleLabel}`}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
              {setl.succeededCount || 0} {isId ? 'Sukses' : 'Succeeded'} •{' '}
              {setl.waitingCount || 0} {isId ? 'Menunggu' : 'Waiting'} •{' '}
              {setl.failedCount || 0} {isId ? 'Gagal' : 'Failed'}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-warning-text)]">
                <Activity className="h-3 w-3" aria-hidden="true" />
                <span>{copy.kpiSettlementIndicator}</span>
              </span>
              <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                {setl.scheduledCount || 0} {isId ? 'Jadwal' : 'Runs'}
              </span>
            </div>
          </div>
        </article>

        {/* 3. Gateway & Bank Terhubung */}
        <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {copy.kpiGatewayTitle}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]"
            >
              <Landmark className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-2.5">
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
                {gw.activeCount || 0} {isId ? 'Akun' : 'Accounts'}
              </p>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                  gw.disruptedCount > 0
                    ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                    : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                }`}
              >
                {gw.disruptedCount > 0
                  ? isId
                    ? `${gw.disruptedCount} Gangguan`
                    : `${gw.disruptedCount} Issue`
                  : isId
                    ? 'Aktif'
                    : 'Active'}
              </span>
            </div>

            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
              {gw.qrisDynamicCount || 0} {isId ? 'QRIS Dinamis' : 'Dynamic QRIS'} •{' '}
              {gw.qrisStaticOrEwalletCount || 0} {isId ? 'E-Wallet/QR' : 'E-Wallet'} •{' '}
              {gw.bankCount || 0} {isId ? 'Bank' : 'Bank'}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
              {gw.pendingConfigCount || 0} {isId ? 'Menunggu Konfigurasi' : 'Pending Setup'} •{' '}
              {gw.disruptedCount || 0} {isId ? 'Gangguan' : 'Disrupted'}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-info-text)] tabular-nums">
                <span>
                  {isId
                    ? `${gw.onlinePct || 0}% Aktif (Simulasi)`
                    : `${gw.onlinePct || 0}% Online (Sim)`}
                </span>
              </span>
              <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                {gw.avgLatencyMs !== null
                  ? isId
                    ? `Latensi ~${gw.avgLatencyMs}ms`
                    : `Latency ~${gw.avgLatencyMs}ms`
                  : isId
                    ? 'Latensi -'
                    : 'Latency -'}
              </span>
            </div>
          </div>
        </article>

        {/* 4. Biaya Transaksi (MDR) Bulan Ini */}
        <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {copy.kpiMdrTitle}
            </h2>
            <button
              type="button"
              onClick={onOpenMdrCalculator}
              aria-label={isId ? 'Buka kalkulator MDR & settlement' : 'Open MDR & settlement calculator'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)] transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(fees.totalMonthlyFees || 0, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
              {isId ? 'Tarif efektif' : 'Effective rate'}{' '}
              {formatRateBps(fees.effectiveRateBps || 0, lang, 2)}{' '}
              {isId ? '(bervariasi per kanal)' : '(varies by channel)'}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
              MDR: {formatRupiah(fees.totalMdrQris || 0, true)} •{' '}
              {isId ? 'Lainnya:' : 'Other:'}{' '}
              {formatRupiah(
                (fees.totalTransferFee || 0) +
                  (fees.totalSettlementFee || 0) +
                  (fees.totalGatewayFee || 0),
                true,
              )}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)]">
                <Receipt className="h-3 w-3" aria-hidden="true" />
                <span>{copy.kpiMdrIndicator}</span>
              </span>
              <button
                type="button"
                onClick={() => setShowFeeBreakdown((p) => !p)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--app-primary-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <span>{isId ? 'Rincian' : 'Breakdown'}</span>
                {showFeeBreakdown ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {showFeeBreakdown && (
            <dl className="mt-3 space-y-1.5 border-t border-[var(--app-divider)] pt-3 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--app-text-muted)]">Total MDR QRIS</dt>
                <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(fees.totalMdrQris || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Biaya Transfer' : 'Transfer Fee'}
                </dt>
                <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(fees.totalTransferFee || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Biaya Settlement' : 'Settlement Fee'}
                </dt>
                <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(fees.totalSettlementFee || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Biaya Gateway & Refund' : 'Gateway Fee & Refund'}
                </dt>
                <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(fees.totalGatewayFee || 0, true)} /{' '}
                  {formatRupiah(fees.totalFeeRefund || 0, true)}
                </dd>
              </div>
            </dl>
          )}
        </article>
      </div>
    </section>
  );
}
