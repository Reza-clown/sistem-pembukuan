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

      <div className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl dark:bg-[#151B28]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-[#C24615] tabular-nums dark:bg-orange-950/60 dark:text-orange-300">
                {account.id}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {isId ? account.statusBadgeId : account.statusBadgeEn}
              </span>
            </div>
            <h2
              id="payment-detail-drawer-title"
              className="mt-1.5 text-lg font-extrabold text-slate-900 dark:text-white"
            >
              {account.accountName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {account.providerName} •{' '}
              {isId ? account.categoryLabelId : account.categoryLabelEn}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup detail saluran' : 'Close channel details'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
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
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200'
              }`}
            >
              {actionFeedback.text}
            </div>
          )}

          {editMode ? (
            <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-orange-200 bg-orange-50/40 p-4 dark:border-orange-900/50 dark:bg-orange-950/20">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#C24615] dark:text-orange-300">
                  {isId ? 'Edit Pengaturan Saluran' : 'Edit Channel Settings'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isId ? 'Nama Tampilan Saluran' : 'Channel Display Name'}
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  required
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isId ? 'Identitas / Terminal / Fungsi' : 'Identity / Terminal / Function'}
                </label>
                <input
                  type="text"
                  value={identityLabel}
                  onChange={(e) => setIdentityLabel(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
                />
              </div>

              {!isBank && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isId ? 'Tarif MDR Kontrak (%)' : 'Contract MDR Rate (%)'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      value={mdrPercentInput}
                      onChange={(e) => setMdrPercentInput(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold tabular-nums text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isId ? 'Jam Settlement (WIB)' : 'Settlement Time (WIB)'}
                    </label>
                    <input
                      type="time"
                      value={settlementTime}
                      onChange={(e) => setSettlementTime(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold tabular-nums text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              {!isBank && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Rekening Tujuan Settlement' : 'Settlement Destination Account'}
                  </label>
                  <select
                    value={destAccountId}
                    onChange={(e) => setDestAccountId(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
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
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Simpan Pengaturan' : 'Save Settings'}</span>
                </button>
              </div>
            </form>
          ) : null}

          {/* A. Account Information */}
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isId ? 'A. Informasi Akun' : 'A. Account Information'}
            </h3>
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Provider</dt>
                <dd className="mt-0.5 font-bold text-slate-900 dark:text-white">
                  {account.providerName}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Account ID</dt>
                <dd className="mt-0.5 font-bold text-slate-900 tabular-nums dark:text-white">
                  {account.id}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {isBank ? (isId ? 'Nomor Rekening' : 'Account Number') : 'Merchant / Terminal ID'}
                </dt>
                <dd className="mt-0.5 font-bold text-slate-900 tabular-nums dark:text-white">
                  {isBank
                    ? account.maskedAccountNumber || '-'
                    : `${account.maskedMerchantId || account.merchantId || '-'} / ${account.terminalId || '-'}`}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Outlet</dt>
                <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                  PumpkinItuFood Khas Cepu ({account.outletId})
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Tanggal Integrasi' : 'Integrated On'}
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                  {formatWibDateTime(account.createdAt, lang)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Mode Koneksi' : 'Connection Mode'}
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                  {isId ? 'Simulasi Sandbox Lokal' : 'Local Sandbox Simulation'}
                  {account.lastLatencyMs ? ` (${account.lastLatencyMs}ms)` : ''}
                </dd>
              </div>
            </dl>
          </section>

          {/* B. Balance Information */}
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isId ? 'B. Informasi Saldo' : 'B. Balance Information'}
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl bg-emerald-50/70 p-3 dark:bg-emerald-950/30">
                <p className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                  Available Balance
                </p>
                <p className="mt-1 text-sm font-extrabold text-emerald-900 tabular-nums dark:text-white">
                  {formatRupiah(account.balance?.available || 0, true)}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50/70 p-3 dark:bg-amber-950/30">
                <p className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                  Pending Settlement
                </p>
                <p className="mt-1 text-sm font-extrabold text-amber-900 tabular-nums dark:text-white">
                  {formatRupiah(account.balance?.pending || 0, true)}
                </p>
              </div>
              <div className="rounded-xl bg-sky-50/70 p-3 dark:bg-sky-950/30">
                <p className="text-[10px] font-bold uppercase text-sky-700 dark:text-sky-300">
                  Processing
                </p>
                <p className="mt-1 text-sm font-extrabold text-sky-900 tabular-nums dark:text-white">
                  {formatRupiah(account.balance?.processing || 0, true)}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              <span>
                {isId ? 'Saldo Tercatat Terakhir:' : 'Last Recorded Balance:'}{' '}
                <strong className="text-slate-800 dark:text-slate-200">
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
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isId ? 'C. Aktivitas Pembayaran & MDR' : 'C. Payment Activity & MDR'}
            </h3>
            <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Transaksi Hari Ini' : 'Today Transactions'}
                </dt>
                <dd className="mt-0.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {account.activityToday?.txCount || 0} ({account.activityToday?.succeededCount || 0}{' '}
                  {isId ? 'sukses' : 'ok'})
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Total Gross</dt>
                <dd className="mt-0.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(totalGross, true)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  MDR ({formatRateBps(account.fees?.mdrRateBps || 0, lang)})
                </dt>
                <dd className="mt-0.5 font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
                  -{formatRupiah(totalMdr, true)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Net Settlement</dt>
                <dd className="mt-0.5 font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {formatRupiah(totalNet, true)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Pending / Gagal</dt>
                <dd className="mt-0.5 font-bold text-slate-800 tabular-nums dark:text-slate-200">
                  {account.activityToday?.pendingCount || 0} / {account.activityToday?.failedCount || 0}
                </dd>
              </div>
            </dl>
          </section>

          {/* D. Settlement Information */}
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isId ? 'D. Informasi Settlement' : 'D. Settlement Information'}
            </h3>
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Settlement ID</dt>
                <dd className="mt-0.5 font-bold text-slate-900 tabular-nums dark:text-white">
                  {relatedSettlement?.id || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Jadwal & Rekening Tujuan' : 'Schedule & Destination'}
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                  {account.settlement?.schedule || '-'} ({account.settlement?.time || '-'} WIB) •{' '}
                  {destAcc ? `${destAcc.accountName} (${destAcc.maskedAccountNumber})` : '-'}
                </dd>
              </div>
              {relatedSettlement && (
                <>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Nominal Gross / Bersih' : 'Gross / Net'}
                    </dt>
                    <dd className="mt-0.5 font-bold text-slate-900 tabular-nums dark:text-white">
                      {formatRupiah(relatedSettlement.grossAmount, true)} /{' '}
                      {formatRupiah(relatedSettlement.netAmount, true)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Status</dt>
                    <dd className="mt-0.5 font-bold text-slate-800 dark:text-slate-200">
                      {relatedSettlement.status}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </section>

          {/* E. Security */}
          <section className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{isId ? 'E. Keamanan Kredensial (Masked)' : 'E. Masked Credentials'}</span>
            </h3>
            <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Client ID</dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-900 dark:text-white">
                  {maskedCreds.clientIdMasked}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">API Key</dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-900 dark:text-white">
                  {maskedCreds.apiKeyMasked}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Signing Secret</dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-900 dark:text-white">
                  {maskedCreds.signingSecretMasked}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-slate-100 bg-slate-50/80 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('sync', () => onSyncChannel(account))}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#C24615] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Sinkronisasi Sekarang' : 'Sync Now'}</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('test', () => onTestConnection(account))}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Activity className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              <span>{isId ? 'Uji Koneksi' : 'Test Connection'}</span>
            </button>

            <button
              type="button"
              onClick={() => onViewMutations(account)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
              <span>{isId ? 'Lihat Mutasi' : 'Mutations'}</span>
            </button>

            <button
              type="button"
              onClick={() => onViewSettlements(account)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <History className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span>{isId ? 'Riwayat Settlement' : 'Settlements'}</span>
            </button>

            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => setEditMode((p) => !p)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Edit Pengaturan' : 'Edit Settings'}</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => runAction('toggle', () => onToggleStatus(account))}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300"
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
          <p className="mt-2 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="h-3 w-3 text-emerald-600" aria-hidden="true" />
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
