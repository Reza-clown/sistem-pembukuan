import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';

const REPORT_TYPES = [
  {
    id: 'full_recap',
    labelId: 'Laporan Rekapitulasi Keuangan Lengkap',
    labelEn: 'Full Financial Recapitulation Report',
    descId: 'Gabungan Laba Rugi, 18 Pos Akun, HPP, Beban Operasional, Arus Kas, dan Pajak.',
    descEn: 'Combined P&L, 18 Accounts, COGS, OPEX, Cash Flow, and Tax schedules.',
  },
  {
    id: 'profit_loss',
    labelId: 'Laporan Laba Rugi (Profit & Loss)',
    labelEn: 'Profit & Loss Statement',
    descId: 'Pendapatan, diskon/retur, HPP, Laba Kotor, Beban Operasional, Pajak, dan Laba Bersih.',
    descEn: 'Revenue, returns, COGS, Gross Profit, OPEX, Tax, and Net Profit.',
  },
  {
    id: 'cash_flow',
    labelId: 'Laporan Arus Kas (Cash Flow)',
    labelEn: 'Cash Flow Statement',
    descId: 'Operasional, Investasi, Pendanaan, serta saldo terpisah Kas Fisik & Rekening Bank.',
    descEn: 'Operating, Investing, Financing cash flows and separated channel balances.',
  },
  {
    id: 'cogs',
    labelId: 'Laporan HPP & Pemakaian Resep',
    labelEn: 'COGS & Recipe Usage Report',
    descId: 'Rincian produk terjual, resep bahan baku, kuantitas pemakaian, dan total HPP.',
    descEn: 'Product units sold, standard recipes, ingredient usage, and unit COGS.',
  },
  {
    id: 'opex',
    labelId: 'Laporan Beban Operasional',
    labelEn: 'Operating Expense Report',
    descId: 'Gaji tim, listrik, sewa ruko, transportasi kurir, pemeliharaan, dan admin bank.',
    descEn: 'Payroll, utilities, rent, courier logistics, maintenance, and admin fees.',
  },
  {
    id: 'tax',
    labelId: 'Laporan Pajak Restoran & Histori Setoran',
    labelEn: 'Tax Compliance & Payment History',
    descId: 'Dasar pengenaan pajak (DPP), tarif aktif, kewajiban, dan bukti SSPD/NTPN.',
    descEn: 'Taxable base, configured rate, liability, and verified payment receipts.',
  },
];

const EXPORT_FORMATS = [
  {
    id: 'xlsx',
    labelId: 'Excel Workbook (.xlsx)',
    labelEn: 'Excel Workbook (.xlsx)',
    descId: 'Format Excel OpenXML asli multi-sheet',
    descEn: 'Native multi-sheet OpenXML Excel file',
    Icon: FileSpreadsheet,
  },
  {
    id: 'pdf',
    labelId: 'Dokumen PDF (.pdf)',
    labelEn: 'PDF Document (.pdf)',
    descId: 'Siap cetak & arsip audit resmi',
    descEn: 'Print-ready official PDF document',
    Icon: FileText,
  },
  {
    id: 'csv',
    labelId: 'Data CSV (.csv)',
    labelEn: 'CSV Spreadsheet (.csv)',
    descId: 'UTF-8 CSV kompatibel Excel & Google Sheets',
    descEn: 'UTF-8 CSV compatible with Excel & Sheets',
    Icon: Download,
  },
];

export default function FinancialExportModal({
  periodLabel,
  periodCode,
  outletName,
  canExport,
  onRunExport,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [reportType, setReportType] = useState('full_recap');
  const [format, setFormat] = useState('xlsx');
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (isExporting) return;
    setError('');
    setIsExporting(true);
    try {
      await onRunExport({ reportType, format });
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal mengekspor laporan.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <InventoryModalShell
      titleId="financial-export-modal-title"
      title={isId ? 'Ekspor Laporan Keuangan Lengkap' : 'Export Financial Reports'}
      subtitle={`${outletName} • ${periodLabel} (${periodCode})`}
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <form onSubmit={handleConfirm} className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
            {isId ? '1. Pilih Jenis Laporan' : '1. Choose Report Scope'}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {REPORT_TYPES.map((rt) => {
              const selected = reportType === rt.id;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setReportType(rt.id)}
                  className={`rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    selected
                      ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)]'
                      : 'border-[var(--app-border)] bg-[var(--app-card-bg)] hover:bg-[var(--app-surface-secondary)]'
                  }`}
                >
                  <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                    {isId ? rt.labelId : rt.labelEn}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--app-text-secondary)]">
                    {isId ? rt.descId : rt.descEn}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
            {isId ? '2. Pilih Format Berkas' : '2. Choose File Format'}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {EXPORT_FORMATS.map((fmt) => {
              const selected = format === fmt.id;
              const Icon = fmt.Icon;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setFormat(fmt.id)}
                  className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    selected
                      ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)]'
                      : 'border-[var(--app-border)] bg-[var(--app-card-bg)] hover:bg-[var(--app-surface-secondary)]'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      selected ? 'text-[var(--app-primary-accent)]' : 'text-[var(--app-text-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                      {isId ? fmt.labelId : fmt.labelEn}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[var(--app-text-secondary)]">
                      {isId ? fmt.descId : fmt.descEn}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-[var(--app-danger-text)]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-[var(--app-divider)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isExporting || !canExport}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isExporting
                ? isId
                  ? 'Menyiapkan Berkas...'
                  : 'Generating File...'
                : isId
                  ? 'Unduh Laporan Sekarang'
                  : 'Download Report Now'}
            </span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}
