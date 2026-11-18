import React, { useState } from 'react';
import {
  Award,
  Clock,
  Info,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { getPerformanceRatingLabel } from '../../utils/performanceCalculator';

export default function StaffSummaryCards({
  kpis,
  onClickActiveShift,
  onClickIncentive,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [showFormulaInfo, setShowFormulaInfo] = useState(false);

  const perfDisplay = new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(kpis.avgPerformance || 0);

  const slaDisplay = new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(kpis.avgSlaMinutes || 1.8);

  const ratingLabel = getPerformanceRatingLabel(kpis.avgPerformance || 0, lang);

  return (
    <section
      aria-label={isId ? 'Ringkasan KPI Tim & Shift' : 'Team & Shift KPI Summary'}
      className="space-y-2.5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Total Anggota Tim */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiTotalTeam}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
            >
              <Users className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-2.5">
            <p className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {kpis.totalMembers}
              </span>
              <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                {isId ? 'Orang' : 'Staff'}
              </span>
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {isId
                ? `${kpis.activeOnDutyCount} Aktif Bertugas • ${kpis.offOrLeaveCount} Libur/Off`
                : `${kpis.activeOnDutyCount} On Duty • ${kpis.offOrLeaveCount} Off/Leave`}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                <span>
                  +{kpis.newThisMonthCount} {isId ? 'Baru' : 'New'}
                </span>
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isId ? 'Bulan Ini' : 'This Month'}
              </span>
            </div>
          </div>
        </article>

        {/* 2. Shift Aktif Hari Ini */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiActiveShift}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
            >
              <Clock className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-2.5">
            <p className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {kpis.activeShiftCount}
              </span>
              <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                {isId ? 'Staf Siaga' : 'On Standby'}
              </span>
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {kpis.activeShiftWindowLabel}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onClickActiveShift}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                  kpis.isPosOpen
                    ? 'bg-orange-50 text-[#C24615] hover:bg-orange-100 dark:bg-orange-950/60 dark:text-orange-300'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    kpis.isPosOpen ? 'bg-[#C24615] dark:bg-orange-400' : 'bg-amber-500'
                  }`}
                />
                <span>
                  {kpis.isPosOpen
                    ? isId
                      ? 'Laci POS 1 Open'
                      : 'POS Drawer 1 Open'
                    : isId
                      ? 'Shift Belum Dibuka'
                      : 'Shift Unopened'}
                </span>
              </button>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isId ? 'Shift Berjalan' : 'Active Shift'}
              </span>
            </div>
          </div>
        </article>

        {/* 3. Total Insentif Bulan Ini */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiIncentive}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <Wallet className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-2.5">
            <button
              type="button"
              onClick={onClickIncentive}
              className="text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
            >
              <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums hover:text-[#C24615] dark:text-white dark:hover:text-orange-300">
                {formatRupiah(kpis.totalIncentiveAmount, true)}
              </p>
            </button>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              {isId
                ? `Target Omzet ${kpis.targetOmzetAchievedPct}% Tercapai (Disetujui)`
                : `${kpis.targetOmzetAchievedPct}% Revenue Target (Approved)`}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                <span>
                  +{isId ? '8,2%' : '8.2%'} {isId ? 'vs bln lalu' : 'vs last mo'}
                </span>
              </span>
              <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                {kpis.incentiveRecipientsCount} {isId ? 'Penerima' : 'Recipients'}
              </span>
            </div>
          </div>
        </article>

        {/* 4. Rata-rata Performa */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiPerformance}
            </h2>
            <button
              type="button"
              onClick={() => setShowFormulaInfo((prev) => !prev)}
              aria-expanded={showFormulaInfo}
              aria-label={
                isId
                  ? 'Lihat formula perhitungan performa staf'
                  : 'View performance scoring formula'
              }
              title={
                isId
                  ? 'Lihat formula perhitungan performa'
                  : 'View scoring formula'
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 transition-colors hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {perfDisplay}%
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              {isId
                ? 'Kecepatan POS & Akurasi Kas'
                : 'POS Speed & Cash Accuracy'}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <span>{ratingLabel}</span>
              </span>
              <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                SLA {slaDisplay} {isId ? 'mnt/nota' : 'min/trx'}
              </span>
            </div>
          </div>
        </article>
      </div>

      {/* Expandable Transparent Performance Formula Documentation */}
      {showFormulaInfo && (
        <div className="flex flex-col gap-2 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-slate-700 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-slate-200 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-bold text-slate-900 dark:text-white">
                {isId
                  ? 'Formula Skor Performa Terukur per Departemen (Bobot 100%):'
                  : 'Department Weighted Performance Formula (100%):'}
              </p>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {isId
                  ? 'Kasir: 35% Akurasi Kas + 25% Kecepatan POS (SLA <= 2 mnt) + 20% Target Nota + 20% Kehadiran. Dapur: 35% Target Batch + 30% Kontrol Waste + 15% Kualitas + 20% Kehadiran. Logistik: 35% Ketepatan Waktu + 25% Kuota Antar + 20% Rating + 20% Kehadiran.'
                  : 'Cashier: 35% Cash Accuracy + 25% POS Speed + 20% Target + 20% Attendance. Kitchen: 35% Batch Target + 30% Waste Control + 15% QC + 20% Attendance. Logistics: 35% On-Time + 25% Quota + 20% Rating + 20% Attendance.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowFormulaInfo(false)}
            className="shrink-0 self-end rounded-lg px-2.5 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-100 dark:text-sky-300 dark:hover:bg-sky-900/60 sm:self-center"
          >
            {isId ? 'Tutup' : 'Dismiss'}
          </button>
        </div>
      )}
    </section>
  );
}
