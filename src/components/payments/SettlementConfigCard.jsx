import React, { useState } from 'react';
import {
  ArrowDownToLine,
  Building2,
  CheckCircle2,
  Clock,
  Settings2,
  SlidersHorizontal,
} from 'lucide-react';
import { formatRupiah, formatThousandDots, parseRupiahInput } from '../../utils/currency';
import { formatWibTime } from '../../utils/dateFormatter';
import {
  buildSettlementPreview,
  isVerifiedDestination,
} from '../../utils/settlementCalculator';

export default function SettlementConfigCard({
  accounts,
  settlementConfig,
  onUpdateConfig,
  onOpenManualWithdraw,
  canManage,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [editing, setEditing] = useState(false);
  const [destId, setDestId] = useState(settlementConfig.destinationAccountId);
  const [execTime, setExecTime] = useState(settlementConfig.executionTime);
  const [minBalanceInput, setMinBalanceInput] = useState(
    formatThousandDots(settlementConfig.minBalance, true),
  );
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState(null);

  const verifiedBanks = (accounts || []).filter(isVerifiedDestination);
  const selectedDest =
    verifiedBanks.find((b) => b.id === settlementConfig.destinationAccountId) ||
    verifiedBanks[0];

  const preview = buildSettlementPreview(accounts, settlementConfig);

  const handleToggleAuto = async () => {
    setLocalError(null);
    setSaving(true);
    try {
      await onUpdateConfig({ enabled: !settlementConfig.enabled });
    } catch (err) {
      setLocalError(err?.message || 'Gagal memperbarui konfigurasi.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setLocalError(null);
    setSaving(true);
    try {
      await onUpdateConfig({
        destinationAccountId: destId,
        executionTime: execTime,
        minBalance: parseRupiahInput(minBalanceInput),
      });
      setEditing(false);
    } catch (err) {
      setLocalError(err?.message || 'Gagal menyimpan pengaturan settlement.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label={copy.settlementConfigTitle}
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {copy.settlementConfigTitle}
          </h2>
        </div>

        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            settlementConfig.enabled
              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {settlementConfig.enabled
            ? copy.settlementAutoOn
            : copy.settlementAutoOff}
        </span>
      </div>

      {localError && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {localError}
        </p>
      )}

      {/* Destination Account */}
      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.destinationLabel}
          </p>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setDestId(settlementConfig.destinationAccountId);
                setExecTime(settlementConfig.executionTime);
                setMinBalanceInput(formatThousandDots(settlementConfig.minBalance, true));
                setEditing((p) => !p);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C24615] hover:underline dark:text-orange-300"
            >
              <Settings2 className="h-3 w-3" aria-hidden="true" />
              <span>{editing ? (isId ? 'Tutup' : 'Close') : isId ? 'Ubah' : 'Edit'}</span>
            </button>
          )}
        </div>

        {!editing ? (
          <>
            <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 dark:border-slate-700 dark:bg-[#0F1420]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Building2 className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                    {selectedDest?.accountName || (isId ? 'Belum ada rekening terverifikasi' : 'No verified account')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    {selectedDest
                      ? `${selectedDest.maskedAccountNumber} • a.n ${selectedDest.accountHolder}`
                      : '-'}
                  </p>
                </div>
              </div>
              {selectedDest && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 dark:border-slate-700 dark:bg-[#0F1420]">
                <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  {copy.executionTimeLabel}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {settlementConfig.executionTime} WIB
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? 'Tutup Buku Shift' : 'Shift Book Close'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 dark:border-slate-700 dark:bg-[#0F1420]">
                <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  {copy.minBalanceLabel}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(settlementConfig.minBalance, true)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? 'Ambang Batas' : 'Threshold'}
                </p>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleSaveConfig} className="mt-2 space-y-3 rounded-xl border border-orange-200 bg-orange-50/40 p-3 dark:border-orange-900/50 dark:bg-orange-950/20">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {copy.destinationLabel}
              </label>
              <select
                value={destId}
                onChange={(e) => setDestId(e.target.value)}
                className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
              >
                {verifiedBanks.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.accountName} ({bank.maskedAccountNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  {copy.executionTimeLabel}
                </label>
                <input
                  type="time"
                  value={execTime}
                  onChange={(e) => setExecTime(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  {copy.minBalanceLabel}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={minBalanceInput}
                  onChange={(e) =>
                    setMinBalanceInput(formatThousandDots(parseRupiahInput(e.target.value), true))
                  }
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[38px] w-full rounded-xl bg-[#C24615] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
            >
              {saving ? (isId ? 'Menyimpan...' : 'Saving...') : isId ? 'Simpan Konfigurasi' : 'Save Config'}
            </button>
          </form>
        )}
      </div>

      {/* Auto-Settlement Toggle */}
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
            {copy.autoNightlyLabel}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {copy.autoNightlyHint}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settlementConfig.enabled}
          aria-label={copy.autoNightlyLabel}
          disabled={!canManage || saving}
          onClick={handleToggleAuto}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-50 ${
            settlementConfig.enabled ? 'bg-[#C24615]' : 'bg-slate-300 dark:bg-slate-700'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
              settlementConfig.enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Next Run & Estimation */}
      <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] dark:bg-slate-900/60">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Clock className="h-3 w-3" aria-hidden="true" />
            <span>{isId ? 'Jadwal Berikutnya' : 'Next Run'}</span>
          </span>
          <span className="font-bold text-slate-800 tabular-nums dark:text-slate-100">
            {preview.nextRunAt ? formatWibTime(preview.nextRunAt) : '-'} (Asia/Jakarta)
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400">
            {isId ? 'Estimasi Settlement Hari Ini' : 'Est. Settlement Today'}
          </span>
          <span className="font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatRupiah(preview.todayEstimatedNet, true)}
          </span>
        </div>
      </div>

      {/* Manual Withdrawal CTA */}
      <button
        type="button"
        onClick={onOpenManualWithdraw}
        disabled={!canManage}
        className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#C24615] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] disabled:opacity-50"
      >
        <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
        <span>{copy.manualWithdrawBtn}</span>
      </button>
    </section>
  );
}
