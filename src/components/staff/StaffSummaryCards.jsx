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
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
              {copy.kpiTotalTeam}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
            >
              <Users className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-3">
            <p className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
                {kpis.totalMembers}
              </span>
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Aktif' : 'Active'}
              </span>
            </p>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--app-text-secondary)] tabular-nums">
                {isId
                  ? `${kpis.activeOnDutyCount} bertugas hari ini`
                  : `${kpis.activeOnDutyCount} on duty today`}
              </span>
              {kpis.newThisMonthCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--app-success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-success-text)] tabular-nums">
                  <TrendingUp className="h-3 w-3" aria-hidden="true" />
                  <span>+{kpis.newThisMonthCount} {isId ? 'baru' : 'new'}</span>
                </span>
              )}
            </div>
          </div>
        </article>

        {/* 2. Shift Hari Ini */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
              {copy.kpiActiveShift}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
            >
              <Clock className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-3">
            <p className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
                {kpis.activeShiftCount}
              </span>
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Siaga' : 'Standby'}
              </span>
            </p>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
                {kpis.activeShiftWindowLabel}
              </span>
              <button
                type="button"
                onClick={onClickActiveShift}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                  kpis.isPosOpen
                    ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)] hover:opacity-90'
                    : 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)] hover:opacity-90'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    kpis.isPosOpen ? 'bg-[var(--app-success)]' : 'bg-[var(--app-warning)]'
                  }`}
                />
                <span>
                  {kpis.isPosOpen
                    ? isId
                      ? 'Kasir Buka'
                      : 'POS Open'
                    : isId
                      ? 'Belum Buka'
                      : 'Unopened'}
                </span>
              </button>
            </div>
          </div>
        </article>

        {/* 3. Insentif Bulan Ini */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
              {copy.kpiIncentive}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
            >
              <Wallet className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-3">
            <button
              type="button"
              onClick={onClickIncentive}
              className="text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums transition-colors hover:text-[var(--app-primary-accent)]">
                {formatRupiah(kpis.totalIncentiveAmount, true)}
              </p>
            </button>

            <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-[var(--app-text-secondary)] tabular-nums">
              <span className="font-medium">
                {kpis.incentiveRecipientsCount} {isId ? 'penerima' : 'recipients'}
              </span>
              <span className="text-[11px] font-semibold text-[var(--app-text-muted)]">
                {kpis.targetOmzetAchievedPct}% {isId ? 'target' : 'target'}
              </span>
            </div>
          </div>
        </article>

        {/* 4. Rata-rata Performa */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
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
                  ? 'Lihat cara hitung performa'
                  : 'View performance formula'
              }
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-info-bg)] text-[var(--app-info-text)] transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {perfDisplay}%
            </p>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)]">
                {ratingLabel}
              </span>
              <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                {slaDisplay} {isId ? 'mnt/nota' : 'min/trx'}
              </span>
            </div>
          </div>
        </article>
      </div>

      {/* Expandable Transparent Performance Formula Documentation */}
      {showFormulaInfo && (
        <div className="flex flex-col gap-2 rounded-2xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-4 py-3 text-xs text-[var(--app-text-primary)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--app-info-text)]" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-bold text-[var(--app-text-primary)]">
                {isId
                  ? 'Formula Skor Performa Terukur per Departemen (Bobot 100%):'
                  : 'Department Weighted Performance Formula (100%):'}
              </p>
              <p className="text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                {isId
                  ? 'Kasir: 35% Akurasi Kas + 25% Kecepatan POS (SLA <= 2 mnt) + 20% Target Nota + 20% Kehadiran. Dapur: 35% Target Batch + 30% Kontrol Waste + 15% Kualitas + 20% Kehadiran. Logistik: 35% Ketepatan Waktu + 25% Kuota Antar + 20% Rating + 20% Kehadiran.'
                  : 'Cashier: 35% Cash Accuracy + 25% POS Speed + 20% Target + 20% Attendance. Kitchen: 35% Batch Target + 30% Waste Control + 15% QC + 20% Attendance. Logistics: 35% On-Time + 25% Quota + 20% Rating + 20% Attendance.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowFormulaInfo(false)}
            className="shrink-0 self-end rounded-lg px-2.5 py-1 text-[11px] font-bold text-[var(--app-info-text)] hover:opacity-80 sm:self-center"
          >
            {isId ? 'Tutup' : 'Dismiss'}
          </button>
        </div>
      )}
    </section>
  );
}
