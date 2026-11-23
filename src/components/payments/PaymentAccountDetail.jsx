import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  FileSpreadsheet,
  History,
  Power,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { getMaskedCredentialsForAccount } from '../../services/credentialService';
import { formatRupiah } from '../../utils/currency';
import { formatWibDateTime } from '../../utils/dateFormatter';
import {
  calculateNetSettlement,
  formatRateBps,
  parseRatePercentToBps,
  toRupiahInt,
} from '../../utils/paymentCalculator';
import { isBankAccount, isVerifiedDestination } from '../../utils/settlementCalculator';

export default function PaymentAccountDetail({
  account,
  allAccounts,
  transactions,
  settlements,
  initialEditMode = false,
  canManage,
  onClose,
  onSyncChannel,
  onTestConnection,
  onViewMutations,
  onViewSettlements,
  onSaveSettings,
  onToggleStatus,
  lang,
}) {
  const isId = lang === 'ID';
  const [editMode, setEditMode] = useState(initialEditMode);
  const [accountName, setAccountName] = useState(account?.accountName || '');
  const [identityLabel, setIdentityLabel] = useState(
    isId ? account?.identityLabelId || '' : account?.identityLabelEn || '',
  );
  const [mdrPercentInput, setMdrPercentInput] = useState(
    String(((account?.fees?.mdrRateBps ?? 0) / 100).toFixed(2)),
  );
  const [destAccountId, setDestAccountId] = useState(
    account?.settlement?.destinationAccountId || '',
  );
  const [settlementTime, setSettlementTime] = useState(
    account?.settlement?.time || '23:00',
  );
  const [busyAction, setBusyAction] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!account) return null;

  const isBank = isBankAccount(account);
  const maskedCreds = getMaskedCredentialsForAccount(account.id);
  const verifiedBanks = (allAccounts || []).filter(isVerifiedDestination);

  const accountTx = (transactions || []).filter(
    (t) => t.paymentAccountId === account.id && t.direction === 'inflow',
  );
  const totalGross = accountTx.reduce((s, t) => s + toRupiahInt(t.grossAmount), 0);
  const totalMdr = accountTx.reduce((s, t) => s + toRupiahInt(t.mdrAmount), 0);
  const totalOther = accountTx.reduce((s, t) => s + toRupiahInt(t.otherFee), 0);
  const totalNet = calculateNetSettlement(totalGross, totalMdr, totalOther);

  const relatedSettlement = (settlements || []).find(
    (s) =>
      s.sourceAccountId === account.id || s.destinationAccountId === account.id,
  );
  const destAcc = (allAccounts || []).find(
    (a) => a.id === account.settlement?.destinationAccountId,
  );

  const handleSave = async (e) => {
    e.preventDefault();
    const parsedBps = parseRatePercentToBps(mdrPercentInput);
    if (parsedBps === null) {
      setActionFeedback({
        type: 'error',
        text: isId
          ? 'Tarif MDR harus antara 0% hingga 10%.'
          : 'MDR rate must be between 0% and 10%.',
      });
      return;
    }
    setBusyAction('save');
    setActionFeedback(null);
    try {
      await onSaveSettings(account.id, {
        accountName,
        identityLabelId: identityLabel,
        identityLabelEn: identityLabel,
        mdrRateBps: parsedBps,
        destinationAccountId: destAccountId || null,
        settlementTime,
      });
      setEditMode(false);
      setActionFeedback({
        type: 'success',
        text: isId ? 'Pengaturan saluran berhasil disimpan.' : 'Channel settings saved.',
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err?.message || 'Gagal menyimpan pengaturan.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const runAction = async (key, fn) => {
    setBusyAction(key);
    setActionFeedback(null);
    try {
      const res = await fn();
      if (key === 'test' && res) {
        setActionFeedback({
          type: res.ok ? 'success' : 'error',
          text: res.ok
            ? isId
              ? `Uji koneksi simulasi berhasil (HTTP ${res.statusCode}, latensi ${res.latencyMs}ms).`
              : `Simulated connection test passed (HTTP ${res.statusCode}, latency ${res.latencyMs}ms).`
            : res.safeError,
        });
      }
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err?.message || 'Operasi gagal dijalankan.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-detail-drawer-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--app-divider)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-primary-accent)] tabular-nums">
                {account.id}
              </span>
              <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-text-secondary)]">
                {isId ? account.statusBadgeId : account.statusBadgeEn}
              </span>
            </div>
            <h2
              id="payment-detail-drawer-title"
              className="mt-1.5 text-lg font-extrabold text-[var(--app-text-primary)]"
            >
              {account.accountName}
            </h2>
            <p className="text-xs text-[var(--app-text-muted)]">
              {account.providerName} •{' '}
              {isId ? account.categoryLabelId : account.categoryLabelEn}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup detail saluran' : 'Close channel details'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {actionFeedback && (
            <div
              role={actionFeedback.type === 'error' ? 'alert' : 'status'}
              className={`rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
                actionFeedback.type === 'error'
                  ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                  : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
              }`}
            >
              {actionFeedback.text}
            </div>
          )}

          {editMode ? (
            <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-primary-accent)]">
                  {isId ? 'Edit Pengaturan Saluran' : 'Edit Channel Settings'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="text-xs font-bold text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Nama Tampilan Saluran' : 'Channel Display Name'}
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  required
                  className="min-h-[40px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Identitas / Terminal / Fungsi' : 'Identity / Terminal / Function'}
                </label>
                <input
                  type="text"
                  value={identityLabel}
                  onChange={(e) => setIdentityLabel(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>

              {!isBank && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                      {isId ? 'Tarif MDR Kontrak (%)' : 'Contract MDR Rate (%)'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      value={mdrPercentInput}
                      onChange={(e) => setMdrPercentInput(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                      {isId ? 'Jam Settlement (WIB)' : 'Settlement Time (WIB)'}
                    </label>
                    <input
                      type="time"
                      value={settlementTime}
                      onChange={(e) => setSettlementTime(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {!isBank && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                    {isId ? 'Rekening Tujuan Settlement' : 'Settlement Destination Account'}
                  </label>
                  <select
                    value={destAccountId}
                    onChange={(e) => setDestAccountId(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  >
                    <option value="">{isId ? 'Pilih rekening terverifikasi' : 'Select verified account'}</option>
                    {verifiedBanks.map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.accountName} ({bank.maskedAccountNumber})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busyAction === 'save'}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Simpan Pengaturan' : 'Save Settings'}</span>
                </button>
              </div>
            </form>
          ) : null}

          {/* A. Account Information */}
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {isId ? 'A. Informasi Akun' : 'A. Account Information'}
            </h3>
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[var(--app-text-muted)]">Provider</dt>
                <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                  {account.providerName}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">Account ID</dt>
                <dd className="mt-0.5 font-bold text-[var(--app-text-primary)] tabular-nums">
                  {account.id}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">
                  {isBank ? (isId ? 'Nomor Rekening' : 'Account Number') : 'Merchant / Terminal ID'}
                </dt>
                <dd className="mt-0.5 font-bold text-[var(--app-text-primary)] tabular-nums">
                  {isBank
                    ? account.maskedAccountNumber || '-'
                    : `${account.maskedMerchantId || account.merchantId || '-'} / ${account.terminalId || '-'}`}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">Outlet</dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text-secondary)]">
                  PumpkinItuFood Khas Cepu ({account.outletId})
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Tanggal Integrasi' : 'Integrated On'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text-secondary)] tabular-nums">
                  {formatWibDateTime(account.createdAt, lang)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Mode Koneksi' : 'Connection Mode'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text-secondary)]">
                  {isId ? 'Simulasi Sandbox Lokal' : 'Local Sandbox Simulation'}
                  {account.lastLatencyMs ? ` (${account.lastLatencyMs}ms)` : ''}
                </dd>
              </div>
            </dl>
          </section>

          {/* B. Balance Information */}
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {isId ? 'B. Informasi Saldo' : 'B. Balance Information'}
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-success-text)]">
                  Available Balance
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(account.balance?.available || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-warning-text)]">
                  Pending Settlement
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(account.balance?.pending || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-info-text)]">
                  Processing
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(account.balance?.processing || 0, true)}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--app-text-muted)] tabular-nums">
              <span>
                {isId ? 'Saldo Tercatat Terakhir:' : 'Last Recorded Balance:'}{' '}
                <strong className="text-[var(--app-text-secondary)]">
                  {formatRupiah(account.balance?.lastRecordedBalance ?? account.balance?.available ?? 0, true)}
                </strong>
              </span>
              <span>
                {isId ? 'Sinkron:' : 'Synced:'}{' '}
                {account.lastSyncedAt ? formatWibDateTime(account.lastSyncedAt, lang) : '-'}
              </span>
            </div>
          </section>

          {/* C. Payment Activity */}
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {isId ? 'C. Aktivitas Pembayaran & MDR' : 'C. Payment Activity & MDR'}
            </h3>
            <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Transaksi Hari Ini' : 'Today Transactions'}
                </dt>
                <dd className="mt-0.5 font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {account.activityToday?.txCount || 0} ({account.activityToday?.succeededCount || 0}{' '}
                  {isId ? 'sukses' : 'ok'})
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">Total Gross</dt>
                <dd className="mt-0.5 font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(totalGross, true)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">
                  MDR ({formatRateBps(account.fees?.mdrRateBps || 0, lang)})
                </dt>
                <dd className="mt-0.5 font-extrabold text-[var(--app-danger-text)] tabular-nums">
                  -{formatRupiah(totalMdr, true)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">Net Settlement</dt>
                <dd className="mt-0.5 font-extrabold text-[var(--app-success-text)] tabular-nums">
                  {formatRupiah(totalNet, true)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">Pending / Gagal</dt>
                <dd className="mt-0.5 font-bold text-[var(--app-text-secondary)] tabular-nums">
                  {account.activityToday?.pendingCount || 0} / {account.activityToday?.failedCount || 0}
                </dd>
              </div>
            </dl>
          </section>

          {/* D. Settlement Information */}
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {isId ? 'D. Informasi Settlement' : 'D. Settlement Information'}
            </h3>
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[var(--app-text-muted)]">Settlement ID</dt>
                <dd className="mt-0.5 font-bold text-[var(--app-text-primary)] tabular-nums">
                  {relatedSettlement?.id || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">
                  {isId ? 'Jadwal & Rekening Tujuan' : 'Schedule & Destination'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text-secondary)]">
                  {account.settlement?.schedule || '-'} ({account.settlement?.time || '-'} WIB) •{' '}
                  {destAcc ? `${destAcc.accountName} (${destAcc.maskedAccountNumber})` : '-'}
                </dd>
              </div>
              {relatedSettlement && (
                <>
                  <div>
                    <dt className="text-[var(--app-text-muted)]">
                      {isId ? 'Nominal Gross / Bersih' : 'Gross / Net'}
                    </dt>
                    <dd className="mt-0.5 font-bold text-[var(--app-text-primary)] tabular-nums">
                      {formatRupiah(relatedSettlement.grossAmount, true)} /{' '}
                      {formatRupiah(relatedSettlement.netAmount, true)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--app-text-muted)]">Status</dt>
                    <dd className="mt-0.5 font-bold text-[var(--app-text-secondary)]">
                      {relatedSettlement.status}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </section>

          {/* E. Security */}
          <section className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--app-success-text)]" aria-hidden="true" />
              <span>{isId ? 'E. Keamanan Kredensial (Masked)' : 'E. Masked Credentials'}</span>
            </h3>
            <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-[var(--app-text-muted)]">Client ID</dt>
                <dd className="mt-0.5 font-mono font-bold text-[var(--app-text-primary)]">
                  {maskedCreds.clientIdMasked}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">API Key</dt>
                <dd className="mt-0.5 font-mono font-bold text-[var(--app-text-primary)]">
                  {maskedCreds.apiKeyMasked}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">Signing Secret</dt>
                <dd className="mt-0.5 font-mono font-bold text-[var(--app-text-primary)]">
                  {maskedCreds.signingSecretMasked}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-[var(--app-divider)] bg-[var(--app-surface-secondary)] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('sync', () => onSyncChannel(account))}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Sinkronisasi Sekarang' : 'Sync Now'}</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('test', () => onTestConnection(account))}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
            >
              <Activity className="h-3.5 w-3.5 text-[var(--app-warning-text)]" aria-hidden="true" />
              <span>{isId ? 'Uji Koneksi' : 'Test Connection'}</span>
            </button>

            <button
              type="button"
              onClick={() => onViewMutations(account)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--app-info-text)]" aria-hidden="true" />
              <span>{isId ? 'Lihat Mutasi' : 'Mutations'}</span>
            </button>

            <button
              type="button"
              onClick={() => onViewSettlements(account)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
            >
              <History className="h-3.5 w-3.5 text-[var(--app-success-text)]" aria-hidden="true" />
              <span>{isId ? 'Riwayat Settlement' : 'Settlements'}</span>
            </button>

            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => setEditMode((p) => !p)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Edit Pengaturan' : 'Edit Settings'}</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => runAction('toggle', () => onToggleStatus(account))}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-danger-text)] hover:opacity-90"
                >
                  <Power className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {account.status === 'inactive'
                      ? isId
                        ? 'Aktifkan'
                        : 'Activate'
                      : isId
                        ? 'Nonaktifkan Integrasi'
                        : 'Deactivate'}
                  </span>
                </button>
              </>
            )}
          </div>
          <p className="mt-2 flex items-center gap-1 text-[10px] text-[var(--app-text-muted)]">
            <CheckCircle2 className="h-3 w-3 text-[var(--app-success-text)]" aria-hidden="true" />
            <span>
              {isId
                ? 'Kredensial secret tidak pernah dikirim balik ke browser setelah disimpan.'
                : 'Secret credentials are never sent back to the browser after saving.'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
