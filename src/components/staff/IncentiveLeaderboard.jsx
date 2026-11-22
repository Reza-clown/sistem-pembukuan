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
      draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
      pending: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
      approved: 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
      paid: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
      rejected: 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('records')}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold ${
                tab === 'records'
                  ? 'bg-[#C24615] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {isId ? 'Daftar Insentif Staf' : 'Incentive Payouts'} ({records.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('schemes')}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold ${
                tab === 'schemes'
                  ? 'bg-[#C24615] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {isId ? 'Skema & Kriteria' : 'Incentive Schemes'} ({schemes.length})
            </button>
          </div>

          {tab === 'records' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-200'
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
              className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40 sm:grid-cols-6"
            >
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Penerima Staf' : 'Recipient'}
                </label>
                <select
                  value={awardStaffId}
                  onChange={(e) => setAwardStaffId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Skema Insentif' : 'Scheme'}
                </label>
                <select
                  value={awardSchemeId}
                  onChange={(e) => handleSchemeSelect(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {schemes.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {isId ? sc.nameId : sc.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Nominal (IDR)' : 'Amount (IDR)'}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatThousandDots(awardAmount, true)}
                  onChange={(e) => setAwardAmount(parseRupiahInput(e.target.value))}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Status Awal' : 'Initial Status'}
                </label>
                <select
                  value={awardStatus}
                  onChange={(e) => setAwardStatus(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#C24615] px-4 text-xs font-bold text-white hover:bg-[#D9531E]"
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
                    className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {st?.name || rec.staffId}
                        </span>
                        {statusBadge(rec.status)}
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {isId ? rec.titleId : rec.titleEn}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? rec.metricSummaryId : rec.metricSummaryEn}
                        {rec.approvedBy &&
                          ` • ${isId ? 'Disetujui:' : 'Approved by:'} ${rec.approvedBy}`}
                        {rec.paidAt && ` (${formatWibDateTime(rec.paidAt, lang)})`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="text-sm font-extrabold text-[#C24615] tabular-nums dark:text-orange-400">
                        +{formatRupiah(rec.amount, true)}
                      </span>

                      {canApprove && (rec.status === 'pending' || rec.status === 'draft') && (
                        <>
                          <button
                            type="button"
                            onClick={() => onApprove(rec.id)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Setujui' : 'Approve'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onReject(rec.id)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-rose-200 px-2.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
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
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#C24615] px-2.5 text-[11px] font-bold text-white hover:bg-[#D9531E]"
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
              className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40 lg:col-span-5"
            >
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {isId ? 'Tambah Skema Insentif Baru' : 'New Incentive Scheme'}
              </h4>
              <input
                type="text"
                required
                value={schemeName}
                onChange={(e) => setSchemeName(e.target.value)}
                placeholder={isId ? 'Nama skema insentif' : 'Scheme name'}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <select
                value={schemeType}
                onChange={(e) => setSchemeType(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                inputMode="numeric"
                value={formatThousandDots(schemeAmount, true)}
                onChange={(e) => setSchemeAmount(parseRupiahInput(e.target.value))}
                placeholder={isId ? 'Nilai bonus standar (Rp)' : 'Default bonus amount'}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <textarea
                rows={2}
                value={schemeEligibility}
                onChange={(e) => setSchemeEligibility(e.target.value)}
                placeholder={isId ? 'Kriteria kelayakan penerima...' : 'Eligibility criteria...'}
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[38px] w-full rounded-xl bg-[#C24615] px-4 text-xs font-bold text-white hover:bg-[#D9531E]"
              >
                {isId ? 'Simpan Skema Insentif' : 'Save Scheme'}
              </button>
            </form>

            <div className="space-y-2 lg:col-span-7 max-h-[380px] overflow-y-auto">
              {schemes.map((sc) => (
                <div
                  key={sc.id}
                  className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {isId ? sc.nameId : sc.nameEn}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-[#C24615] dark:text-orange-400">
                        {isId ? sc.targetLabelId : sc.targetLabelEn}
                      </p>
                    </div>
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
                      {formatRupiah(sc.defaultAmount, true)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-300">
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
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <Award className="h-4 w-4" />
          </div>
          <h2
            id="incentive-leaderboard-heading"
            className="truncate text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            {copy.leaderboardTitle}
          </h2>
        </div>

        <span className="shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {isId ? 'Pekan 2, Mei' : 'Week 2, May'}
        </span>
      </div>

      {/* Top Performers */}
      {topTwo.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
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
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 text-left transition-colors hover:border-orange-200 hover:bg-orange-50/40 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-orange-500/30 dark:hover:bg-slate-800/70"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums ${
                        isFirst
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      #{rank}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                        {entry.staff.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? entry.highlightLabelId : entry.highlightLabelEn}
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 text-xs font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                    +{formatRupiah(entry.displayBonus, true)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Weekly Team Revenue Target Bar */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            {isId ? 'Target Omzet Tim Mingguan' : 'Weekly Team Revenue Target'}
          </span>
          <span className="font-extrabold text-slate-900 tabular-nums dark:text-white">
            {weeklyTargetPercent}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={weeklyTargetPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={isId ? 'Progress target omzet tim mingguan' : 'Weekly team target progress'}
          className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-[#E65F2B] transition-all"
            style={{ width: `${Math.min(100, weeklyTargetPercent)}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenManageModal}
        className="mt-4 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-[#F3C5A8] hover:bg-[#FFF8F2] hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          {isId ? 'Kelola Skema & Persetujuan Insentif' : 'Manage Schemes & Approvals'}
        </span>
      </button>
    </section>
  );
}
