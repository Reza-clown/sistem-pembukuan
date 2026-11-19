import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Clock,
  ShieldAlert,
  X,
} from 'lucide-react';
import { formatRupiah, formatThousandDots, parseRupiahInput } from '../../utils/currency';
import { calculateNetSettlement, toRupiahInt } from '../../utils/paymentCalculator';
import {
  HIGH_RISK_WITHDRAWAL_THRESHOLD,
  createWithdrawalIdempotencyKey,
  isDigitalChannel,
  isVerifiedDestination,
  validateWithdrawalRequest,
} from '../../utils/settlementCalculator';

export default function SettlementModal({
  accounts,
  settlements,
  defaultDestinationId,
  canWithdraw,
  onExecuteWithdrawal,
  onCheckTimedOutStatus,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const digitalChannels = useMemo(
    () => (accounts || []).filter((a) => isDigitalChannel(a) && a.status !== 'inactive'),
    [accounts],
  );
  const verifiedBanks = useMemo(
    () => (accounts || []).filter(isVerifiedDestination),
    [accounts],
  );

  const [sourceId, setSourceId] = useState(digitalChannels[0]?.id || '');
  const [destinationId, setDestinationId] = useState(
    defaultDestinationId || verifiedBanks[0]?.id || '',
  );
  const [amountInput, setAmountInput] = useState('1.000.000');
  const [confirmHighRisk, setConfirmHighRisk] = useState(false);
  const [confirmSimulation, setConfirmSimulation] = useState(false);
  const [simulateTimeout, setSimulateTimeout] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(
    () => createWithdrawalIdempotencyKey(),
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [resultState, setResultState] = useState(null);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const sourceAcc = digitalChannels.find((a) => a.id === sourceId);
  const destAcc = verifiedBanks.find((a) => a.id === destinationId);
  const numericAmount = parseRupiahInput(amountInput);
  const fee = Math.max(0, toRupiahInt(sourceAcc?.withdrawal?.fee));
  const netEstimated = calculateNetSettlement(numericAmount, 0, fee);
  const isHighRisk = numericAmount >= HIGH_RISK_WITHDRAWAL_THRESHOLD;

  const hasInFlightRequest = (settlements || []).some(
    (s) => s.sourceAccountId === sourceId && ['processing', 'unknown'].includes(s.status),
  );
  const timedOutRecords = (settlements || []).filter((s) => s.status === 'unknown');

  const fieldErrors = validateWithdrawalRequest({
    amount: numericAmount,
    source: sourceAcc,
    destination: destAcc,
    canWithdraw,
    hasInFlightRequest,
    lang,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    const firstErr = Object.values(fieldErrors)[0];
    if (firstErr) {
      setErrorMsg(firstErr);
      return;
    }
    if (isHighRisk && !confirmHighRisk) {
      setErrorMsg(
        isId
          ? 'Penarikan bernilai Rp10.000.000 ke atas memerlukan konfirmasi verifikasi risiko tambahan.'
          : 'Withdrawals of Rp10,000,000 or more require additional high-risk confirmation.',
      );
      return;
    }
    if (!confirmSimulation) {
      setErrorMsg(
        isId
          ? 'Centang pernyataan persetujuan Mode Demo / Simulasi terlebih dahulu.'
          : 'Please acknowledge the Simulation / Demo Mode notice first.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await onExecuteWithdrawal({
        sourceAccountId: sourceId,
        destinationAccountId: destinationId,
        amount: numericAmount,
        idempotencyKey,
        simulateTimeout,
        lang,
      });
      setResultState(res);
      setIdempotencyKey(createWithdrawalIdempotencyKey());
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mengajukan penarikan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-settlement-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#151B28]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <span className="inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
              {isId ? 'Mode Demo / Simulasi' : 'Demo / Simulation Mode'}
            </span>
            <h2
              id="manual-settlement-modal-title"
              className="mt-1 text-base font-extrabold text-slate-900 dark:text-white"
            >
              {isId ? 'Tarik Saldo Digital Manual' : 'Manual Digital Balance Withdrawal'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup modal penarikan' : 'Close withdrawal modal'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* Honest Demo Disclosure */}
          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-[11px] font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isId
                ? 'Simulasi Lokal: API payout bank produksi belum terhubung. Pengajuan ini hanya menguji validasi saldo tersedia, idempotency key, dan pencatatan simulasi tanpa memindahkan uang sungguhan.'
                : 'Local Simulation: Live bank payout API is not connected. This action tests available-balance validation, idempotency keys, and demo state without moving real funds.'}
            </span>
          </div>

          {timedOutRecords.length > 0 && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3 text-xs dark:border-sky-800/60 dark:bg-sky-950/40">
              <p className="font-bold text-sky-900 dark:text-sky-200">
                {isId
                  ? `${timedOutRecords.length} Penarikan Menunggu Konfirmasi Provider (Timeout)`
                  : `${timedOutRecords.length} Withdrawal(s) Awaiting Provider Confirmation`}
              </p>
              <div className="mt-2 space-y-1.5">
                {timedOutRecords.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-sky-900 tabular-nums dark:text-sky-100">
                      {rec.id} • {formatRupiah(rec.netAmount, true)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCheckTimedOutStatus(rec.id)}
                      className="rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-sky-700"
                    >
                      {isId ? 'Periksa Status Provider' : 'Check Provider Status'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {resultState && (
            <div
              role="status"
              className={`rounded-2xl border p-3.5 text-xs ${
                resultState.timedOut
                  ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2 font-extrabold">
                {resultState.timedOut ? (
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {resultState.timedOut
                    ? isId
                      ? 'Simulasi Timeout: Status Disimpan sebagai Unknown (Cek Status Dulu)'
                      : 'Simulated Timeout: Saved as Unknown (Verify Status Before Retry)'
                    : isId
                      ? `Simulasi Penarikan Tercatat (${resultState.settlement?.id})`
                      : `Demo Withdrawal Logged (${resultState.settlement?.id})`}
                </span>
              </div>
              <p className="mt-1 text-[11px]">
                Ref: {resultState.settlement?.providerReference || '-'} • Key:{' '}
                {resultState.settlement?.idempotencyKey}
              </p>
            </div>
          )}

          {/* Source & Destination */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Channel Sumber Dana' : 'Source Channel'}
              </label>
              <select
                value={sourceId}
                onChange={(e) => {
                  setSourceId(e.target.value);
                  setErrorMsg(null);
                }}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
              >
                {digitalChannels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.accountName} ({formatRupiah(ch.balance?.available || 0, true)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Rekening Tujuan Terverifikasi' : 'Verified Destination'}
              </label>
              <select
                value={destinationId}
                onChange={(e) => {
                  setDestinationId(e.target.value);
                  setErrorMsg(null);
                }}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
              >
                {verifiedBanks.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.accountName} ({bank.maskedAccountNumber})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Available Balance Info */}
          {sourceAcc && (
            <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-slate-50 p-3 text-xs dark:bg-slate-900/60">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  {isId ? 'Saldo Tersedia (Eligible)' : 'Available Balance'}
                </p>
                <p className="mt-0.5 font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {formatRupiah(sourceAcc.balance?.available || 0, true)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  {isId ? 'Batas Min / Maks & Biaya' : 'Min / Max & Fee'}
                </p>
                <p className="mt-0.5 font-bold text-slate-800 tabular-nums dark:text-slate-200">
                  {formatRupiah(sourceAcc.withdrawal?.min || 100000, false)} -{' '}
                  {formatRupiah(sourceAcc.withdrawal?.max || 25000000, false)} •{' '}
                  {fee > 0 ? formatRupiah(fee, true) : isId ? 'Gratis' : 'Free'}
                </p>
              </div>
            </div>
          )}

          {/* Amount Input */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Nominal Penarikan (Rp)' : 'Withdrawal Amount (Rp)'}
              </label>
              {sourceAcc && (
                <button
                  type="button"
                  onClick={() =>
                    setAmountInput(
                      formatThousandDots(sourceAcc.balance?.available || 0, true),
                    )
                  }
                  className="text-[11px] font-bold text-[#C24615] hover:underline dark:text-orange-300"
                >
                  {isId ? 'Tarik Maksimal' : 'Max Available'}
                </button>
              )}
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(formatThousandDots(parseRupiahInput(e.target.value), true));
                setErrorMsg(null);
              }}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-sm font-extrabold tabular-nums text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0F1420] dark:text-white"
            />
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              <span>
                {isId ? 'Estimasi Diterima Bersih:' : 'Estimated Net Received:'}{' '}
                <strong className="text-slate-900 dark:text-white">
                  {formatRupiah(Math.max(0, netEstimated), true)}
                </strong>
              </span>
              <span>{sourceAcc?.withdrawal?.etaId || '-'}</span>
            </div>
          </div>

          {/* Idempotency & Risk Options */}
          <div className="space-y-2 rounded-2xl border border-slate-200/80 p-3 text-xs dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Idempotency Key</span>
              <code className="font-mono font-bold text-slate-700 dark:text-slate-200">
                {idempotencyKey}
              </code>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={simulateTimeout}
                onChange={(e) => setSimulateTimeout(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[#C24615]"
              />
              <span>
                {isId
                  ? 'Simulasikan timeout gateway (uji penanganan tanpa retry ganda)'
                  : 'Simulate gateway timeout (test unknown-status handling)'}
              </span>
            </label>

            {isHighRisk && (
              <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-rose-50/70 p-2 text-[11px] font-bold text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                <input
                  type="checkbox"
                  checked={confirmHighRisk}
                  onChange={(e) => setConfirmHighRisk(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-rose-300 accent-rose-600"
                />
                <span>
                  {isId
                    ? 'Konfirmasi Risiko Tinggi: saya telah memverifikasi rekening tujuan untuk nominal >= Rp10.000.000.'
                    : 'High-Risk Confirmation: I have verified the destination account for >= Rp10,000,000.'}
                </span>
              </label>
            )}

            <label className="flex cursor-pointer items-start gap-2 text-[11px] font-bold text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={confirmSimulation}
                onChange={(e) => setConfirmSimulation(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#C24615]"
              />
              <span>
                {isId
                  ? 'Saya memahami aksi ini berjalan pada Mode Demo/Simulasi dan tidak memindahkan dana bank riil.'
                  : 'I understand this runs in Demo/Simulation Mode and does not transfer real bank funds.'}
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {isId ? 'Tutup' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(fieldErrors.permission || fieldErrors.duplicate)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
            >
              <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? isId
                    ? 'Memproses...'
                    : 'Processing...'
                  : isId
                    ? 'Jalankan Penarikan (Demo)'
                    : 'Submit Withdrawal (Demo)'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
