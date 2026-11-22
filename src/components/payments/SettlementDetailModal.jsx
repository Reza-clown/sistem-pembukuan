import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Info,
  X,
} from 'lucide-react';
import { formatRupiah, formatThousandDots, parseRupiahInput } from '../../utils/currency';
import { formatWibDateTime } from '../../utils/dateFormatter';
import {
  calculateMdr,
  calculateNetSettlement,
  formatRateBps,
  parseRatePercentToBps,
  toRupiahInt,
} from '../../utils/paymentCalculator';

function ModalContainer({ titleId, title, subtitle, onClose, maxWidth = 'max-w-lg', children }) {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 flex max-h-[90vh] w-full ${maxWidth} flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#151B28]`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-base font-extrabold text-slate-900 dark:text-white"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function PaymentMutationDetailModal({
  transaction,
  accounts,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  if (!transaction) return null;

  const accountsMap = Object.fromEntries((accounts || []).map((a) => [a.id, a]));
  const sourceAcc = accountsMap[transaction.paymentAccountId];
  const destAcc = accountsMap[transaction.destinationAccountId];

  return (
    <ModalContainer
      titleId="payment-mutation-detail-title"
      title={isId ? 'Detail Mutasi & Settlement' : 'Mutation & Settlement Detail'}
      subtitle={`${transaction.id} • ${formatWibDateTime(transaction.paidAt, lang)}`}
      onClose={onClose}
    >
      <div className="space-y-4 text-xs">
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isId ? transaction.titleId : transaction.titleEn}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Gross Amount</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRupiah(transaction.grossAmount, true)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">MDR &amp; Biaya</p>
              <p className="mt-0.5 text-sm font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
                -{formatRupiah(toRupiahInt(transaction.mdrAmount) + toRupiahInt(transaction.otherFee), true)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Net Amount</p>
              <p className="mt-0.5 text-sm font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                {formatRupiah(transaction.netAmount, true)}
              </p>
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Transaction ID</dt>
            <dd className="mt-0.5 font-bold text-slate-900 tabular-nums dark:text-white">
              {transaction.internalTransactionId || transaction.id}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Settlement ID</dt>
            <dd className="mt-0.5 font-bold text-slate-900 tabular-nums dark:text-white">
              {transaction.settlementId || '-'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">
              {isId ? 'Channel Sumber' : 'Source Channel'}
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
              {sourceAcc?.accountName || (isId ? transaction.channelLabelId : transaction.channelLabelEn)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">
              {isId ? 'Rekening Tujuan' : 'Destination Account'}
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
              {destAcc
                ? `${destAcc.accountName} (${destAcc.maskedAccountNumber})`
                : '-'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Provider Reference</dt>
            <dd className="mt-0.5 font-mono font-bold text-slate-900 dark:text-white">
              {transaction.providerReference || '-'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">
              {isId ? 'Status Rekonsiliasi / Biaya' : 'Reconciliation / Fee Status'}
            </dt>
            <dd className="mt-0.5 font-bold text-slate-800 dark:text-slate-200">
              {isId ? transaction.statusLabelId : transaction.statusLabelEn} (
              {transaction.feeSource === 'provider_report'
                ? isId
                  ? 'Terverifikasi Provider'
                  : 'Provider Verified'
                : isId
                  ? 'Estimasi Kontrak'
                  : 'Contract Estimate'}
              )
            </dd>
          </div>
        </dl>

        {transaction.errorMessage && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200">
            <p className="font-bold">{isId ? 'Detail Kegagalan' : 'Error Details'}</p>
            <p className="mt-0.5">{transaction.errorMessage}</p>
          </div>
        )}

        <p className="flex items-start gap-1.5 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-500 dark:bg-slate-900/50 dark:text-slate-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {isId
              ? 'Catatan historis tidak dapat diubah langsung. Koreksi hanya dilakukan melalui rekonsiliasi atau jurnal penyesuaian dengan audit trail.'
              : 'Historical payment logs are immutable. Corrections require reconciliation or an audited adjustment entry.'}
          </span>
        </p>
      </div>
    </ModalContainer>
  );
}

export function MdrCalculatorModal({ accounts, feeSummary, onClose, lang }) {
  const isId = lang === 'ID';
  const digitalChannels = (accounts || []).filter(
    (a) => a.accountType !== 'bank_account',
  );
  const [channelId, setChannelId] = useState(digitalChannels[0]?.id || '');
  const selectedChannel = digitalChannels.find((c) => c.id === channelId);
  const [grossInput, setGrossInput] = useState('148.000');
  const [ratePercent, setRatePercent] = useState('0.30');
  const [otherFeeInput, setOtherFeeInput] = useState('0');

  const gross = parseRupiahInput(grossInput);
  const bps = parseRatePercentToBps(ratePercent) ?? 0;
  const otherFee = parseRupiahInput(otherFeeInput);
  const mdr = calculateMdr(gross, bps);
  const net = calculateNetSettlement(gross, mdr, otherFee);

  const monthlyNet = Math.max(
    0,
    toRupiahInt(feeSummary?.monthlyGrossVolume) - toRupiahInt(feeSummary?.totalMonthlyFees),
  );

  return (
    <ModalContainer
      titleId="mdr-calculator-modal-title"
      title={isId ? 'Kalkulator MDR & Settlement' : 'MDR & Settlement Calculator'}
      subtitle={
        isId
          ? 'Hitung estimasi potongan MDR (pembulatan half-up ke Rupiah terdekat) dan bandingkan dengan rekap terverifikasi bulan ini.'
          : 'Compute estimated MDR deductions (half-up Rupiah rounding) alongside verified monthly totals.'
      }
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5 text-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-bold text-slate-700 dark:text-slate-200">
              {isId ? 'Pilih Kanal / Provider' : 'Select Channel / Provider'}
            </label>
            <select
              value={channelId}
              onChange={(e) => {
                const nextId = e.target.value;
                setChannelId(nextId);
                const ch = digitalChannels.find((c) => c.id === nextId);
                if (ch) {
                  setRatePercent(((ch.fees?.mdrRateBps ?? 30) / 100).toFixed(2));
                }
              }}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
            >
              {digitalChannels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.accountName} (Kontrak {formatRateBps(ch.fees?.mdrRateBps || 0, lang)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-bold text-slate-700 dark:text-slate-200">
              {isId ? 'Gross Payment (Rp)' : 'Gross Payment (Rp)'}
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={grossInput}
              onChange={(e) =>
                setGrossInput(formatThousandDots(parseRupiahInput(e.target.value), true))
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-extrabold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-[#0F1420] dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-slate-700 dark:text-slate-200">
              {isId ? 'Tarif MDR (%)' : 'MDR Rate (%)'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="10"
              value={ratePercent}
              onChange={(e) => setRatePercent(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-[#0F1420] dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-slate-700 dark:text-slate-200">
              {isId ? 'Biaya Transfer / Lainnya (Rp)' : 'Transfer / Other Fee (Rp)'}
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={otherFeeInput}
              onChange={(e) =>
                setOtherFeeInput(formatThousandDots(parseRupiahInput(e.target.value), true))
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-[#0F1420] dark:text-white"
            />
          </div>
        </div>

        {/* Formula Output */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-orange-200 bg-orange-50/40 p-4 sm:grid-cols-3 dark:border-orange-900/50 dark:bg-orange-950/20">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Gross Payment
            </p>
            <p className="mt-1 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(gross, true)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Estimasi MDR ({formatRateBps(bps, lang)})
            </p>
            <p className="mt-1 text-base font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
              -{formatRupiah(mdr, true)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Net Settlement
            </p>
            <p className="mt-1 text-base font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
              {formatRupiah(net, true)}
            </p>
          </div>
        </div>

        {selectedChannel && (
          <p className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <Calculator className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C24615]" aria-hidden="true" />
            <span>
              {isId
                ? `Catatan kontrak ${selectedChannel.accountName}: ${selectedChannel.fees?.contractNoteId}. Nilai estimasi baru menjadi biaya aktual setelah cocok dengan laporan settlement provider.`
                : `Contract note for ${selectedChannel.accountName}: ${selectedChannel.fees?.contractNoteEn}. Estimated MDR becomes actual only after provider settlement verification.`}
            </span>
          </p>
        )}

        {/* Monthly Period Summary */}
        <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
          <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isId ? 'Ringkasan Biaya Periode Bulan Ini (Terverifikasi)' : 'This Month Verified Fee Summary'}
          </h3>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">Total Gross</dt>
              <dd className="mt-0.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRupiah(feeSummary?.monthlyGrossVolume || 0, true)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">Total MDR</dt>
              <dd className="mt-0.5 font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
                {formatRupiah(feeSummary?.totalMdrQris || 0, true)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {isId ? 'Biaya Lain' : 'Other Fees'}
              </dt>
              <dd className="mt-0.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRupiah(
                  (feeSummary?.totalTransferFee || 0) +
                    (feeSummary?.totalSettlementFee || 0) +
                    (feeSummary?.totalGatewayFee || 0),
                  true,
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">Net Settlement</dt>
              <dd className="mt-0.5 font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                {formatRupiah(monthlyNet, true)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">Effective Rate</dt>
              <dd className="mt-0.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRateBps(feeSummary?.effectiveRateBps || 0, lang, 2)}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </ModalContainer>
  );
}

export function SettlementHistoryModal({
  settlements,
  onCheckTimedOutStatus,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  return (
    <ModalContainer
      titleId="settlement-history-modal-title"
      title={isId ? 'Riwayat & Jadwal Auto-Settlement' : 'Auto & Manual Settlement History'}
      subtitle={
        isId
          ? 'Seluruh jadwal pencairan otomatis serta penarikan manual yang tercatat pada sesi ini.'
          : 'Scheduled automatic payouts and manual withdrawals logged in this session.'
      }
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-3">
        {(settlements || []).map((st) => {
          const isSuccess = st.status === 'success';
          const isUnknown = st.status === 'unknown' || st.status === 'processing';
          return (
            <article
              key={st.id}
              className="rounded-2xl border border-slate-200/80 p-4 text-xs dark:border-slate-800"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {st.id}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        isSuccess
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : isUnknown
                            ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                      }`}
                    >
                      {st.status}
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-slate-700 dark:text-slate-200">
                    {st.sourceAccountName} -&gt; {st.destinationAccountName} ({st.destinationMasked})
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {isId ? st.noteId : st.noteEn}
                  </p>
                </div>

                <div className="text-right tabular-nums">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {formatRupiah(st.netAmount, true)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {st.executedAt
                      ? formatWibDateTime(st.executedAt, lang)
                      : formatWibDateTime(st.scheduledAt, lang)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span>
                  Ref: <strong>{st.providerReference || '-'}</strong> • Key:{' '}
                  <code className="font-mono">{st.idempotencyKey}</code>
                </span>
                {isUnknown && (
                  <button
                    type="button"
                    onClick={() => onCheckTimedOutStatus(st.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-sky-700"
                  >
                    <History className="h-3 w-3" aria-hidden="true" />
                    <span>{isId ? 'Periksa Status Provider' : 'Check Provider Status'}</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </ModalContainer>
  );
}

export function PaymentExportModal({
  onRunExport,
  onClose,
  activeChannelTab,
  activeTypeFilter,
  totalRowsCount,
  lang,
}) {
  const isId = lang === 'ID';
  const [format, setFormat] = useState('xlsx');
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const handleExport = async () => {
    setExporting(true);
    setErrorMsg(null);
    try {
      await onRunExport(format);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mengekspor data.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <ModalContainer
      titleId="payment-export-modal-title"
      title={isId ? 'Unduh Riwayat Settlement & Mutasi QRIS' : 'Export Settlement & QRIS History'}
      subtitle={
        isId
          ? 'File mengikuti filter saluran dan tipe akun yang sedang aktif.'
          : 'Export reflects your active channel tab and account type filters.'
      }
      onClose={onClose}
    >
      <div className="space-y-4 text-xs">
        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900/60">
          <p className="font-bold text-slate-800 dark:text-slate-200">
            {isId ? 'Cakupan Ekspor (13 Kolom Lengkap):' : 'Export Coverage (13 Complete Columns):'}
          </p>
          <p className="mt-1 leading-relaxed text-[11px] text-slate-600 dark:text-slate-300">
            ID Transaksi, ID Settlement, Channel Pembayaran, Nama Provider, Rekening Tujuan,
            Tanggal Transaksi, Tanggal Settlement, Gross Amount, MDR, Net Amount, Status,
            Referensi Bank, Waktu Sinkronisasi.
          </p>
          <p className="mt-2 text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
            Filter aktif: {activeChannelTab} • {activeTypeFilter} • {totalRowsCount} baris transaksi
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setFormat('xlsx')}
            className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-left ${
              format === 'xlsx'
                ? 'border-[#C24615] bg-[#FFF8F2] dark:border-orange-400 dark:bg-orange-950/30'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-extrabold text-slate-900 dark:text-white">Excel Workbook (.xlsx)</p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {isId ? 'Format OOXML asli dengan 2 sheet terpisah.' : 'Native OOXML file with 2 sheets.'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFormat('csv')}
            className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-left ${
              format === 'csv'
                ? 'border-[#C24615] bg-[#FFF8F2] dark:border-orange-400 dark:bg-orange-950/30'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Download className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
            <div>
              <p className="font-extrabold text-slate-900 dark:text-white">CSV UTF-8 (.csv)</p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {isId ? 'Tabel flat siap impor ke akuntansi.' : 'Flat table ready for accounting import.'}
              </p>
            </div>
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>
              {exporting
                ? isId
                  ? 'Membuat File...'
                  : 'Generating...'
                : isId
                  ? `Unduh .${format}`
                  : `Download .${format}`}
            </span>
          </button>
        </div>
      </div>
    </ModalContainer>
  );
}
