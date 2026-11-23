import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Plus,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import { formatRupiah, formatThousandDots, parseRupiahInput } from '../../utils/currency';
import { formatWibDateTime } from '../../utils/dateFormatter';

export function IncentiveManagementModal({
  staffList,
  schemes,
  records,
  canApprove,
  onCreateAward,
  onApprove,
  onMarkPaid,
  onReject,
  onSaveScheme,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [tab, setTab] = useState('records'); // 'records' | 'schemes'
  const [statusFilter, setStatusFilter] = useState('all');
  const [awardStaffId, setAwardStaffId] = useState(staffList[1]?.id || staffList[0]?.id || '');
  const [awardSchemeId, setAwardSchemeId] = useState(schemes[0]?.id || '');
  const [awardAmount, setAwardAmount] = useState(schemes[0]?.defaultAmount || 300000);
  const [awardSummary, setAwardSummary] = useState('');
  const [awardStatus, setAwardStatus] = useState('pending');

  const [schemeName, setSchemeName] = useState('');
  const [schemeType, setSchemeType] = useState('sales_target');
  const [schemeTarget, setSchemeTarget] = useState('');
  const [schemeAmount, setSchemeAmount] = useState(250000);
  const [schemeEligibility, setSchemeEligibility] = useState('');

  const [feedback, setFeedback] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  const staffMap = Object.fromEntries(staffList.map((s) => [s.id, s]));

  const filteredRecords = records.filter(
    (r) => statusFilter === 'all' || r.status === statusFilter,
  );

  const handleSchemeSelect = (schemeId) => {
    setAwardSchemeId(schemeId);
    const sc = schemes.find((item) => item.id === schemeId);
    if (sc) setAwardAmount(sc.defaultAmount);
  };

  const handleCreateAward = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setFeedback(null);
    setIsBusy(true);
    try {
      const staffMember = staffMap[awardStaffId];
      const scheme = schemes.find((s) => s.id === awardSchemeId);
      await onCreateAward({
        staffMember,
        scheme,
        amount: awardAmount,
        metricSummary: awardSummary,
        status: awardStatus,
      });
      setAwardSummary('');
      setFeedback({
        type: 'success',
        text: isId
          ? 'Usulan insentif berhasil ditambahkan.'
          : 'Incentive record created.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal membuat insentif.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateScheme = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setFeedback(null);
    setIsBusy(true);
    try {
      await onSaveScheme({
        type: schemeType,
        nameId: schemeName,
        targetLabelId: schemeTarget,
        defaultAmount: schemeAmount,
        eligibilityId: schemeEligibility,
      });
      setSchemeName('');
      setSchemeTarget('');
      setSchemeEligibility('');
      setFeedback({
        type: 'success',
        text: isId
          ? 'Skema insentif baru berhasil disimpan.'
          : 'New incentive scheme saved.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menyimpan skema insentif.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const statusBadge = (status) => {
    const map = {
      draft: 'bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]',
      pending: 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
      approved: 'bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
      paid: 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
      rejected: 'bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
    };
    const labels = {
      draft: 'Draft',
      pending: isId ? 'Menunggu Persetujuan' : 'Pending Approval',
      approved: isId ? 'Disetujui' : 'Approved',
      paid: isId ? 'Dibayarkan' : 'Paid',
      rejected: isId ? 'Ditolak' : 'Rejected',
    };
    return (
      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${map[status] || map.draft}`}>
        {labels[status] || status}
      </span>
    );
  };

  return (
    <InventoryModalShell
      titleId="incentive-modal-title"
      title={isId ? 'Pengelolaan Insentif & Persetujuan Bonus' : 'Incentive Schemes & Approvals'}
      subtitle={
        isId
          ? 'Bonus berstatus Draft atau Menunggu Persetujuan tidak dijumlahkan ke total insentif dibayarkan.'
          : 'Draft or pending bonuses are excluded from approved and paid incentive totals.'
      }
      maxWidthClass="max-w-4xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('records')}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold ${
                tab === 'records'
                  ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                  : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
              }`}
            >
              {isId ? 'Daftar Insentif Staf' : 'Incentive Payouts'} ({records.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('schemes')}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold ${
                tab === 'schemes'
                  ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                  : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
              }`}
            >
              {isId ? 'Skema & Kriteria' : 'Incentive Schemes'} ({schemes.length})
            </button>
          </div>

          {tab === 'records' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)]"
            >
              <option value="all">{isId ? 'Semua Status' : 'All Statuses'}</option>
              <option value="pending">{isId ? 'Menunggu Persetujuan' : 'Pending'}</option>
              <option value="approved">{isId ? 'Disetujui' : 'Approved'}</option>
              <option value="paid">{isId ? 'Dibayarkan' : 'Paid'}</option>
              <option value="draft">Draft</option>
              <option value="rejected">{isId ? 'Ditolak' : 'Rejected'}</option>
            </select>
          )}
        </div>

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              feedback.type === 'error'
                ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {tab === 'records' && (
          <div className="space-y-4">
            {/* Add Award Form */}
            <form
              onSubmit={handleCreateAward}
              className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 sm:grid-cols-6"
            >
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Penerima Staf' : 'Recipient'}
                </label>
                <select
                  value={awardStaffId}
                  onChange={(e) => setAwardStaffId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)]"
                >
                  {staffList
                    .filter((s) => s.status !== 'inactive')
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.position})
                      </option>
                    ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Skema Insentif' : 'Scheme'}
                </label>
                <select
                  value={awardSchemeId}
                  onChange={(e) => handleSchemeSelect(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)]"
                >
                  {schemes.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {isId ? sc.nameId : sc.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Nominal (IDR)' : 'Amount (IDR)'}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatThousandDots(awardAmount, true)}
                  onChange={(e) => setAwardAmount(parseRupiahInput(e.target.value))}
                  className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-bold text-[var(--app-text-primary)] tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Status Awal' : 'Initial Status'}
                </label>
                <select
                  value={awardStatus}
                  onChange={(e) => setAwardStatus(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)]"
                >
                  <option value="pending">{isId ? 'Menunggu Persetujuan' : 'Pending'}</option>
                  <option value="draft">Draft</option>
                  {canApprove && (
                    <option value="approved">{isId ? 'Langsung Disetujui' : 'Approved'}</option>
                  )}
                </select>
              </div>

              <div className="sm:col-span-4">
                <input
                  type="text"
                  value={awardSummary}
                  onChange={(e) => setAwardSummary(e.target.value)}
                  placeholder={
                    isId
                      ? 'Bukti pencapaian terukur (mis. 0% selisih kas & SLA 1,6 mnt)...'
                      : 'Verified KPI evidence (e.g. 0% cash variance & 1.6m SLA)...'
                  }
                  className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Ajukan Insentif' : 'Submit Incentive'}</span>
                </button>
              </div>
            </form>

            {/* Records List */}
            <ul className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {filteredRecords.map((rec) => {
                const st = staffMap[rec.staffId];
                return (
                  <li
                    key={rec.id}
                    className="flex flex-col gap-2.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-[var(--app-text-primary)]">
                          {st?.name || rec.staffId}
                        </span>
                        {statusBadge(rec.status)}
                      </div>
                      <p className="mt-1 text-xs font-semibold text-[var(--app-text-primary)]">
                        {isId ? rec.titleId : rec.titleEn}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                        {isId ? rec.metricSummaryId : rec.metricSummaryEn}
                        {rec.approvedBy &&
                          ` • ${isId ? 'Disetujui:' : 'Approved by:'} ${rec.approvedBy}`}
                        {rec.paidAt && ` (${formatWibDateTime(rec.paidAt, lang)})`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="text-sm font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                        +{formatRupiah(rec.amount, true)}
                      </span>

                      {canApprove && (rec.status === 'pending' || rec.status === 'draft') && (
                        <>
                          <button
                            type="button"
                            onClick={() => onApprove(rec.id)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[var(--app-success-solid)] px-2.5 text-[11px] font-bold text-white hover:bg-[var(--app-success-solid-hover)]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Setujui' : 'Approve'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onReject(rec.id)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--app-danger-border)] px-2.5 text-[11px] font-bold text-[var(--app-danger-text)] hover:bg-[var(--app-danger-bg)]"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Tolak' : 'Reject'}</span>
                          </button>
                        </>
                      )}

                      {canApprove && rec.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => onMarkPaid(rec.id)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[var(--app-primary)] px-2.5 text-[11px] font-bold text-white hover:bg-[var(--app-primary-hover)]"
                        >
                          <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isId ? 'Tandai Dibayar' : 'Mark Paid'}</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {tab === 'schemes' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <form
              onSubmit={handleCreateScheme}
              className="space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 lg:col-span-5"
            >
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                {isId ? 'Tambah Skema Insentif Baru' : 'New Incentive Scheme'}
              </h4>
              <input
                type="text"
                required
                value={schemeName}
                onChange={(e) => setSchemeName(e.target.value)}
                placeholder={isId ? 'Nama skema insentif' : 'Scheme name'}
                className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]"
              />
              <select
                value={schemeType}
                onChange={(e) => setSchemeType(e.target.value)}
                className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)]"
              >
                <option value="sales_target">{isId ? 'Bonus Pencapaian Omzet' : 'Revenue Bonus'}</option>
                <option value="cashier_performance">{isId ? 'Bonus Performa Kasir' : 'Cashier SLA'}</option>
                <option value="production_target">{isId ? 'Bonus Produksi' : 'Production'}</option>
                <option value="zero_waste">{isId ? 'Bonus Zero Waste' : 'Zero Waste'}</option>
                <option value="delivery_punctuality">{isId ? 'Bonus Ketepatan Pengiriman' : 'Delivery'}</option>
                <option value="attendance_bonus">{isId ? 'Bonus Kehadiran' : 'Attendance'}</option>
              </select>
              <input
                type="text"
                required
                value={schemeTarget}
                onChange={(e) => setSchemeTarget(e.target.value)}
                placeholder={isId ? 'Target pencapaian terukur' : 'Measurable target'}
                className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]"
              />
              <input
                type="text"
                inputMode="numeric"
                value={formatThousandDots(schemeAmount, true)}
                onChange={(e) => setSchemeAmount(parseRupiahInput(e.target.value))}
                placeholder={isId ? 'Nilai bonus standar (Rp)' : 'Default bonus amount'}
                className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] tabular-nums"
              />
              <textarea
                rows={2}
                value={schemeEligibility}
                onChange={(e) => setSchemeEligibility(e.target.value)}
                placeholder={isId ? 'Kriteria kelayakan penerima...' : 'Eligibility criteria...'}
                className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-2.5 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[38px] w-full rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
              >
                {isId ? 'Simpan Skema Insentif' : 'Save Scheme'}
              </button>
            </form>

            <div className="space-y-2 lg:col-span-7 max-h-[380px] overflow-y-auto">
              {schemes.map((sc) => (
                <div
                  key={sc.id}
                  className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                        {isId ? sc.nameId : sc.nameEn}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-[var(--app-primary-accent)]">
                        {isId ? sc.targetLabelId : sc.targetLabelEn}
                      </p>
                    </div>
                    <span className="rounded-lg bg-[var(--app-success-bg)] px-2.5 py-1 text-xs font-extrabold text-[var(--app-success-text)] tabular-nums">
                      {formatRupiah(sc.defaultAmount, true)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[var(--app-text-secondary)]">
                    {isId ? sc.eligibilityId : sc.eligibilityEn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </InventoryModalShell>
  );
}

export default function IncentiveLeaderboard({
  leaderboard,
  weeklyTargetPercent = 88,
  onSelectStaff,
  onOpenManageModal,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const topTwo = leaderboard.slice(0, 2);

  return (
    <section
      aria-labelledby="incentive-leaderboard-heading"
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Award className="h-4 w-4" />
          </div>
          <h2
            id="incentive-leaderboard-heading"
            className="truncate text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
          >
            {copy.leaderboardTitle}
          </h2>
        </div>

        <span className="shrink-0 text-[11px] font-semibold text-[var(--app-text-secondary)]">
          {isId ? 'Pekan 2, Mei' : 'Week 2, May'}
        </span>
      </div>

      {/* Top Performers */}
      {topTwo.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--app-border)] py-6 text-center text-xs text-[var(--app-text-secondary)]">
          {isId ? 'Belum ada data performa tim.' : 'No team performance records yet.'}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {topTwo.map((entry, idx) => {
            const rank = idx + 1;
            const isFirst = rank === 1;
            return (
              <li key={entry.staff.id}>
                <button
                  type="button"
                  onClick={() => onSelectStaff(entry.staff)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums ${
                        isFirst
                          ? 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                          : 'bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] border border-[var(--app-border)]'
                      }`}
                    >
                      #{rank}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                        {entry.staff.name}
                      </p>
                      <p className="truncate text-[11px] text-[var(--app-text-secondary)]">
                        {isId ? entry.highlightLabelId : entry.highlightLabelEn}
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 text-xs font-extrabold text-[var(--app-success-text)] tabular-nums">
                    +{formatRupiah(entry.displayBonus, true)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Weekly Team Revenue Target Bar */}
      <div className="mt-4 pt-3 border-t border-[var(--app-divider)]">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--app-text-secondary)]">
            {isId ? 'Target Omzet Tim Mingguan' : 'Weekly Team Revenue Target'}
          </span>
          <span className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {weeklyTargetPercent}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={weeklyTargetPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={isId ? 'Progress target omzet tim mingguan' : 'Weekly team target progress'}
          className="h-2 w-full overflow-hidden rounded-full bg-[var(--app-surface-secondary)]"
        >
          <div
            className="h-full rounded-full bg-[var(--app-primary)] transition-all"
            style={{ width: `${Math.min(100, weeklyTargetPercent)}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenManageModal}
        className="mt-4 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          {isId ? 'Kelola Skema & Persetujuan Insentif' : 'Manage Schemes & Approvals'}
        </span>
      </button>
    </section>
  );
}
