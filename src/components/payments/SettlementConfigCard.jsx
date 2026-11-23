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
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-extrabold text-[var(--app-text-primary)]">
            {copy.settlementConfigTitle}
          </h2>
        </div>

        <span
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
            settlementConfig.enabled
              ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
              : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
          }`}
        >
          {settlementConfig.enabled
            ? copy.settlementAutoOn
            : copy.settlementAutoOff}
        </span>
      </div>

      {localError && (
        <p role="alert" className="mt-3 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-danger-text)]">
          {localError}
        </p>
      )}

      {/* Destination Account */}
      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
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
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--app-primary-accent)] hover:underline"
            >
              <Settings2 className="h-3 w-3" aria-hidden="true" />
              <span>{editing ? (isId ? 'Tutup' : 'Close') : isId ? 'Ubah' : 'Edit'}</span>
            </button>
          )}
        </div>

        {!editing ? (
          <>
            <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Building2 className="h-4 w-4 shrink-0 text-[var(--app-info-text)]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                    {selectedDest?.accountName || (isId ? 'Belum ada rekening terverifikasi' : 'No verified account')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                    {selectedDest
                      ? `${selectedDest.maskedAccountNumber} • a.n ${selectedDest.accountHolder}`
                      : '-'}
                  </p>
                </div>
              </div>
              {selectedDest && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--app-success-text)]" aria-hidden="true" />
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-muted)]">
                  {copy.executionTimeLabel}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {settlementConfig.executionTime} WIB
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                  {isId ? 'Tutup Buku Shift' : 'Shift Book Close'}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-muted)]">
                  {copy.minBalanceLabel}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(settlementConfig.minBalance, true)}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                  {isId ? 'Ambang Batas' : 'Threshold'}
                </p>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleSaveConfig} className="mt-2 space-y-3 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] p-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
                {copy.destinationLabel}
              </label>
              <select
                value={destId}
                onChange={(e) => setDestId(e.target.value)}
                className="min-h-[38px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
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
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
                  {copy.executionTimeLabel}
                </label>
                <input
                  type="time"
                  value={execTime}
                  onChange={(e) => setExecTime(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
                  {copy.minBalanceLabel}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={minBalanceInput}
                  onChange={(e) =>
                    setMinBalanceInput(formatThousandDots(parseRupiahInput(e.target.value), true))
                  }
                  className="min-h-[38px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[38px] w-full rounded-xl bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
            >
              {saving ? (isId ? 'Menyimpan...' : 'Saving...') : isId ? 'Simpan Konfigurasi' : 'Save Config'}
            </button>
          </form>
        )}
      </div>

      {/* Auto-Settlement Toggle */}
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--app-divider)] pt-3.5">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
            {copy.autoNightlyLabel}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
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
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50 ${
            settlementConfig.enabled ? 'bg-[var(--app-primary)]' : 'bg-[var(--app-border)]'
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
      <div className="mt-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2.5 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-[var(--app-text-muted)]">
            <Clock className="h-3 w-3" aria-hidden="true" />
            <span>{isId ? 'Jadwal Berikutnya' : 'Next Run'}</span>
          </span>
          <span className="font-bold text-[var(--app-text-primary)] tabular-nums">
            {preview.nextRunAt ? formatWibTime(preview.nextRunAt) : '-'} (Asia/Jakarta)
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-[var(--app-text-muted)]">
            {isId ? 'Estimasi Settlement Hari Ini' : 'Est. Settlement Today'}
          </span>
          <span className="font-extrabold text-[var(--app-success-text)] tabular-nums">
            {formatRupiah(preview.todayEstimatedNet, true)}
          </span>
        </div>
      </div>

      {/* Manual Withdrawal CTA */}
      <button
        type="button"
        onClick={onOpenManualWithdraw}
        disabled={!canManage}
        className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
      >
        <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
        <span>{copy.manualWithdrawBtn}</span>
      </button>
    </section>
  );
}
