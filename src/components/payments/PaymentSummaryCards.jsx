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
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] transition-colors hover:bg-orange-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-orange-950/60 dark:text-orange-300 dark:hover:bg-orange-900/60"
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(bal.totalAvailableDigital || 0, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              {copy.kpiBalanceSubtitle}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              {isId ? 'Tertunda:' : 'Pending:'} {formatRupiah(bal.pendingSettlement || 0, true)} •{' '}
              {isId ? 'Diproses:' : 'Processing:'} {formatRupiah(bal.processingBalance || 0, true)}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>{copy.kpiBalanceIndicator}</span>
              </span>
              <button
                type="button"
                onClick={() => setShowBalanceBreakdown((p) => !p)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C24615] hover:underline focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-orange-300"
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
            <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Saldo QRIS Tersedia' : 'QRIS Available'}
                </dt>
                <dd className="font-bold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(bal.qrisAvailable || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Saldo E-Wallet Tersedia' : 'E-Wallet Available'}
                </dt>
                <dd className="font-bold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(bal.ewalletAvailable || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Settlement Tertunda' : 'Pending Settlement'}
                </dt>
                <dd className="font-bold text-amber-700 tabular-nums dark:text-amber-300">
                  {formatRupiah(bal.pendingSettlement || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Sedang Diproses' : 'Processing'}
                </dt>
                <dd className="font-bold text-sky-700 tabular-nums dark:text-sky-300">
                  {formatRupiah(bal.processingBalance || 0, true)}
                </dd>
              </div>
            </dl>
          )}
        </article>

        {/* 2. Auto-Settlement Hari Ini */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiSettlementTitle}
            </h2>
            <button
              type="button"
              onClick={onOpenSettlementHistory}
              aria-label={isId ? 'Lihat rincian settlement hari ini' : 'Inspect today settlements'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/60"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(setl.todayTotal || 0, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
              BCA &amp; Mandiri • {isId ? `Berikutnya ${nextScheduleLabel}` : `Next ${nextScheduleLabel}`}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              {setl.succeededCount || 0} {isId ? 'Sukses' : 'Succeeded'} •{' '}
              {setl.waitingCount || 0} {isId ? 'Menunggu' : 'Waiting'} •{' '}
              {setl.failedCount || 0} {isId ? 'Gagal' : 'Failed'}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                <Activity className="h-3 w-3" aria-hidden="true" />
                <span>{copy.kpiSettlementIndicator}</span>
              </span>
              <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                {setl.scheduledCount || 0} {isId ? 'Jadwal' : 'Runs'}
              </span>
            </div>
          </div>
        </article>

        {/* 3. Gateway & Bank Terhubung */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiGatewayTitle}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
            >
              <Landmark className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-2.5">
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {gw.activeCount || 0} {isId ? 'Akun' : 'Accounts'}
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  gw.disruptedCount > 0
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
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

            <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {gw.qrisDynamicCount || 0} {isId ? 'QRIS Dinamis' : 'Dynamic QRIS'} •{' '}
              {gw.qrisStaticOrEwalletCount || 0} {isId ? 'E-Wallet/QR' : 'E-Wallet'} •{' '}
              {gw.bankCount || 0} {isId ? 'Bank' : 'Bank'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              {gw.pendingConfigCount || 0} {isId ? 'Menunggu Konfigurasi' : 'Pending Setup'} •{' '}
              {gw.disruptedCount || 0} {isId ? 'Gangguan' : 'Disrupted'}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 tabular-nums dark:bg-sky-950/60 dark:text-sky-300">
                <span>
                  {isId
                    ? `${gw.onlinePct || 0}% Aktif (Simulasi)`
                    : `${gw.onlinePct || 0}% Online (Sim)`}
                </span>
              </span>
              <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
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
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiMdrTitle}
            </h2>
            <button
              type="button"
              onClick={onOpenMdrCalculator}
              aria-label={isId ? 'Buka kalkulator MDR & settlement' : 'Open MDR & settlement calculator'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(fees.totalMonthlyFees || 0, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {isId ? 'Tarif efektif' : 'Effective rate'}{' '}
              {formatRateBps(fees.effectiveRateBps || 0, lang, 2)}{' '}
              {isId ? '(bervariasi per kanal)' : '(varies by channel)'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Receipt className="h-3 w-3" aria-hidden="true" />
                <span>{copy.kpiMdrIndicator}</span>
              </span>
              <button
                type="button"
                onClick={() => setShowFeeBreakdown((p) => !p)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C24615] hover:underline focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-orange-300"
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
            <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Total MDR QRIS</dt>
                <dd className="font-bold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(fees.totalMdrQris || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Biaya Transfer' : 'Transfer Fee'}
                </dt>
                <dd className="font-bold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(fees.totalTransferFee || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Biaya Settlement' : 'Settlement Fee'}
                </dt>
                <dd className="font-bold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(fees.totalSettlementFee || 0, true)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Biaya Gateway & Refund' : 'Gateway Fee & Refund'}
                </dt>
                <dd className="font-bold text-slate-900 tabular-nums dark:text-white">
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
