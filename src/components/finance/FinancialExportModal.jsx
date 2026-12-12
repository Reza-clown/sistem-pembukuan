import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Info,
  Layers,
  Loader2,
  Package,
  Printer,
} from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import {
  computeInventoryValuationSummary,
  fetchFinancialOverview,
  getCachedFinancialOverview,
} from '../../services/financialService';
import { useSellers } from '../../hooks/useSellers';
import { validateCustomDateRange } from '../../utils/financialValidation';
import { getFinancialPeriodOptions } from '../../utils/profitLossCalculator';
import { formatRupiah } from '../../utils/currency';
import { resolvePeriodDisplayLabel } from '../../utils/transactionFilters';
import FilterDropdown from '../common/FilterDropdown';
import PeriodDropdown from '../common/PeriodDropdown';
import InventoryModalShell from '../inventory/InventoryModalShell';

const CATEGORY_TYPE_OPTIONS = [
  { id: 'all', labelId: 'Semua', labelEn: 'All' },
  { id: 'income', labelId: 'Pemasukan', labelEn: 'Income' },
  { id: 'expense', labelId: 'Pengeluaran Seller', labelEn: 'Seller Expenses' },
];

export default function FinancialExportModal({
  outletName = 'PumpkinutFood',
  initialPeriod = 'all',
  initialCustomStartDate = '',
  initialCustomEndDate = '',
  initialCategoryType = 'all',
  initialReport = null,
  liveProducts = [],
  canExport = true,
  onRunExport,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const normalizedInitialType =
    initialCategoryType === 'income' || initialCategoryType === 'expense'
      ? initialCategoryType
      : 'all';

  const [period, setPeriod] = useState(initialPeriod || 'all');
  const [customStartDate, setCustomStartDate] = useState(
    initialCustomStartDate || '',
  );
  const [customEndDate, setCustomEndDate] = useState(
    initialCustomEndDate || '',
  );
  const [categoryType, setCategoryType] = useState(normalizedInitialType);
  const [accountId, setAccountId] = useState('all');
  const [includeInventory, setIncludeInventory] = useState(
    normalizedInitialType === 'all',
  );

  const reqIdRef = useRef(0);
  const [referenceDate] = useState(() => new Date());

  const periodOptions = useMemo(
    () => getFinancialPeriodOptions(lang, referenceDate),
    [lang, referenceDate],
  );

  const dateRangeValidation = useMemo(() => {
    if (period !== 'custom') return { isValid: true, message: '' };
    return validateCustomDateRange(customStartDate, customEndDate, lang);
  }, [period, customStartDate, customEndDate, lang]);

  const activeQueryKey = `${period}|${period === 'custom' ? customStartDate : ''}|${period === 'custom' ? customEndDate : ''}`;
  const matchesInitial = Boolean(
    initialReport &&
      period === initialPeriod &&
      (period !== 'custom' ||
        (customStartDate === initialCustomStartDate &&
          customEndDate === initialCustomEndDate)),
  );

  const [syncedReportEntry, setSyncedReportEntry] = useState(null);
  const [syncDoneKey, setSyncDoneKey] = useState(() =>
    matchesInitial ? activeQueryKey : '',
  );

  // Sync preview data & Pos Keuangan options from Supabase when modal period changes
  useEffect(() => {
    if (period === 'custom' && !dateRangeValidation.isValid) {
      return undefined;
    }

    let active = true;
    const reqId = ++reqIdRef.current;
    const queryKeySnapshot = activeQueryKey;

    fetchFinancialOverview(
      {
        period,
        customStartDate: period === 'custom' ? customStartDate : '',
        customEndDate: period === 'custom' ? customEndDate : '',
      },
      { force: !matchesInitial },
    )
      .then((res) => {
        if (!active || reqId !== reqIdRef.current) return;
        setSyncedReportEntry({ key: queryKeySnapshot, report: res });
      })
      .catch(() => {
        // Fallback silently to cached preview if offline
      })
      .finally(() => {
        if (active && reqId === reqIdRef.current) {
          setSyncDoneKey(queryKeySnapshot);
        }
      });

    return () => {
      active = false;
    };
  }, [
    period,
    customStartDate,
    customEndDate,
    dateRangeValidation.isValid,
    activeQueryKey,
    matchesInitial,
  ]);

  const previewReport = useMemo(() => {
    if (syncedReportEntry?.key === activeQueryKey && syncedReportEntry.report) {
      return syncedReportEntry.report;
    }
    if (matchesInitial && initialReport) {
      return initialReport;
    }
    if (period === 'custom' && !dateRangeValidation.isValid) {
      return initialReport || null;
    }
    const cached = getCachedFinancialOverview({
      period,
      customStartDate: period === 'custom' ? customStartDate : '',
      customEndDate: period === 'custom' ? customEndDate : '',
    });
    return cached?.result || initialReport || null;
  }, [
    syncedReportEntry,
    activeQueryKey,
    matchesInitial,
    initialReport,
    period,
    customStartDate,
    customEndDate,
    dateRangeValidation.isValid,
  ]);

  const isSyncingPreview =
    dateRangeValidation.isValid && syncDoneKey !== activeQueryKey;

  const activePeriodLabel = useMemo(
    () =>
      resolvePeriodDisplayLabel({
        period,
        customStartDate,
        customEndDate,
        lang,
      }),
    [period, customStartDate, customEndDate, lang],
  );

  const activePeriodCode = useMemo(() => {
    const base =
      periodOptions.find((opt) => opt.id === period) || periodOptions[0];
    return base?.periodCode || 'ALL';
  }, [periodOptions, period]);

  const { sellers: registeredSellers } = useSellers({
    enabled: true,
    channelKey: 'export-modal-sellers',
  });

  const previewAccounts = previewReport?.accounts;
  const availableAccounts = useMemo(() => {
    const list = Array.isArray(previewAccounts) ? previewAccounts : [];
    const filtered = list.filter((acc) => {
      if (!acc) return false;
      const grp = acc.accountType || acc.categoryGroup;
      if (categoryType === 'income') return grp === 'income';
      if (categoryType === 'expense') return grp === 'expense';
      return true;
    });
    if (categoryType === 'expense' && Array.isArray(registeredSellers)) {
      const seenSellerIds = new Set(
        filtered.map((acc) => acc.sellerId).filter(Boolean),
      );
      const seenNames = new Set(
        filtered.map((acc) => String(acc.nameId || acc.categoryName || '').trim().toLowerCase()),
      );
      for (const seller of registeredSellers) {
        if (!seller || seller.isActive === false) continue;
        const lowerName = String(seller.name || '').trim().toLowerCase();
        if (seenSellerIds.has(seller.id) || (lowerName && seenNames.has(lowerName))) {
          continue;
        }
        filtered.push({
          id: seller.id,
          sellerId: seller.id,
          categoryName: seller.name,
          nameId: seller.name,
          nameEn: seller.name,
          accountType: 'expense',
          categoryGroup: 'expense',
          amount: 0,
          frequencyCount: 0,
        });
      }
    }
    filtered.sort((a, b) => {
      const aInc = (a.accountType || a.categoryGroup) === 'income';
      const bInc = (b.accountType || b.categoryGroup) === 'income';
      if (aInc && !bInc) return -1;
      if (!aInc && bInc) return 1;
      return (Number(b.amount) || 0) - (Number(a.amount) || 0);
    });
    return filtered;
  }, [previewAccounts, categoryType, registeredSellers]);

  const effectiveAccountId =
    accountId !== 'all' && availableAccounts.some((acc) => acc.id === accountId)
      ? accountId
      : 'all';

  const posDropdownOptions = useMemo(() => {
    const baseOption = {
      id: 'all',
      label:
        categoryType === 'expense'
          ? isId
            ? 'Semua Seller'
            : 'All Sellers'
          : isId
            ? 'Semua Pos'
            : 'All Accounts',
    };
    const items = availableAccounts.map((acc) => ({
      id: acc.id,
      label: isId
        ? acc.nameId || acc.categoryName
        : acc.nameEn || acc.categoryName,
    }));
    return [baseOption, ...items];
  }, [availableAccounts, categoryType, isId]);

  const inventorySummary = useMemo(() => {
    if (Array.isArray(liveProducts) && liveProducts.length > 0) {
      return computeInventoryValuationSummary(liveProducts);
    }
    return (
      previewReport?.inventoryValuation || computeInventoryValuationSummary([])
    );
  }, [liveProducts, previewReport?.inventoryValuation]);

  const [exportingFormat, setExportingFormat] = useState(null);
  const [error, setError] = useState('');

  const previewSummary = previewReport?.summary;
  const previewMeta = useMemo(() => {
    const intFmt = new Intl.NumberFormat(isId ? 'id-ID' : 'en-US');
    const selectedAcc =
      effectiveAccountId !== 'all'
        ? availableAccounts.find((a) => a.id === effectiveAccountId) || null
        : null;
    const scopedAccounts = selectedAcc ? [selectedAcc] : availableAccounts;

    let trxCount = 0;
    if (selectedAcc) {
      trxCount = Math.max(0, Math.round(Number(selectedAcc.frequencyCount) || 0));
    } else if (categoryType === 'income') {
      trxCount = Math.max(
        0,
        Math.round(
          Number(
            previewSummary?.completedOrdersCount ??
              scopedAccounts.reduce((s, a) => s + (Number(a.frequencyCount) || 0), 0),
          ) || 0,
        ),
      );
    } else if (categoryType === 'expense') {
      trxCount = Math.max(
        0,
        Math.round(
          Number(
            previewSummary?.expenseOrdersCount ??
              scopedAccounts.reduce((s, a) => s + (Number(a.frequencyCount) || 0), 0),
          ) || 0,
        ),
      );
    } else {
      const incTrx = Number(previewSummary?.completedOrdersCount);
      const expTrx = Number(previewSummary?.expenseOrdersCount);
      if (Number.isFinite(incTrx) || Number.isFinite(expTrx)) {
        trxCount = Math.max(
          0,
          Math.round((Number(incTrx) || 0) + (Number(expTrx) || 0)),
        );
      } else {
        trxCount = scopedAccounts.reduce(
          (s, a) => s + Math.max(0, Math.round(Number(a.frequencyCount) || 0)),
          0,
        );
      }
    }

    const activePosCount = scopedAccounts.filter(
      (a) => (Number(a.frequencyCount) || 0) > 0 || (Number(a.amount) || 0) > 0,
    ).length;

    const incomeTotal = scopedAccounts
      .filter((a) => (a.accountType || a.categoryGroup) === 'income')
      .reduce((s, a) => s + Math.max(0, Number(a.amount) || 0), 0);
    const expenseTotal = scopedAccounts
      .filter((a) => (a.accountType || a.categoryGroup) === 'expense')
      .reduce((s, a) => s + Math.max(0, Number(a.amount) || 0), 0);

    const hasFinancialRows = trxCount > 0 || activePosCount > 0;
    const canExportWithStock =
      includeInventory && (inventorySummary?.activeProductsCount || 0) > 0;

    const countText = `${intFmt.format(trxCount)} ${isId ? 'transaksi' : 'transactions'}`;
    let summaryLine = countText;
    if (categoryType === 'income') {
      summaryLine = `${countText} \u2022 ${isId ? 'Pendapatan' : 'Revenue'} ${formatRupiah(incomeTotal)}`;
    } else if (categoryType === 'expense') {
      const prefix = selectedAcc
        ? isId
          ? selectedAcc.nameId || selectedAcc.categoryName
          : selectedAcc.nameEn || selectedAcc.categoryName
        : `${intFmt.format(activePosCount)} seller`;
      summaryLine = `${prefix} \u2022 ${countText} \u2022 ${isId ? 'Pengeluaran' : 'Expenses'} ${formatRupiah(expenseTotal)}`;
    } else {
      summaryLine = `${countText} \u2022 ${isId ? 'Pendapatan' : 'Revenue'} ${formatRupiah(incomeTotal)} \u2022 ${isId ? 'Pengeluaran' : 'Expenses'} ${formatRupiah(expenseTotal)}`;
    }

    return {
      posCount: activePosCount,
      trxCount,
      isEmptyFinancial: !hasFinancialRows,
      canDownload: hasFinancialRows || canExportWithStock,
      summaryLine,
    };
  }, [
    isId,
    effectiveAccountId,
    availableAccounts,
    categoryType,
    previewSummary,
    includeInventory,
    inventorySummary?.activeProductsCount,
  ]);

  const handleSelectCategoryType = (nextType) => {
    setCategoryType(nextType);
    setAccountId('all');
    setIncludeInventory(nextType === 'all');
  };

  const handleDownload = async (format) => {
    if (exportingFormat || !canExport) return;
    if (period === 'custom' && !dateRangeValidation.isValid) {
      setError(
        dateRangeValidation.message ||
          (isId ? 'Rentang tanggal tidak valid.' : 'Invalid date range.'),
      );
      return;
    }

    setError('');
    setExportingFormat(format);
    try {
      await onRunExport({
        format,
        period,
        customStartDate: period === 'custom' ? customStartDate : '',
        customEndDate: period === 'custom' ? customEndDate : '',
        periodLabel: activePeriodLabel,
        periodCode: activePeriodCode,
        categoryType,
        accountId: effectiveAccountId,
        includeInventory,
      });
      onClose();
    } catch (err) {
      setError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyiapkan file ekspor laporan.',
          context: 'Financial Export',
        }),
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const disableDownloadButtons =
    Boolean(exportingFormat) ||
    !canExport ||
    !dateRangeValidation.isValid ||
    !previewMeta.canDownload;

  return (
    <InventoryModalShell
      titleId="financial-export-modal-title"
      title={isId ? 'Unduh Laporan' : 'Download Report'}
      subtitle={outletName}
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <div className="min-w-0 space-y-4">
        {/* Periode */}
        <div className="min-w-0">
          <span className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Periode' : 'Period'}
          </span>
          <PeriodDropdown
            variant="inline"
            buttonId="export-period-btn"
            period={period}
            onChangePeriod={(val) => {
              setPeriod(val);
              setError('');
            }}
            customStartDate={customStartDate}
            onChangeCustomStartDate={(val) => {
              setCustomStartDate(val);
              setError('');
            }}
            customEndDate={customEndDate}
            onChangeCustomEndDate={(val) => {
              setCustomEndDate(val);
              setError('');
            }}
            dateRangeError={
              period === 'custom' && !dateRangeValidation.isValid
                ? dateRangeValidation.message
                : ''
            }
            lang={lang}
          />
        </div>

        {/* Kategori */}
        <div className="min-w-0 space-y-2.5">
          <span className="block text-xs font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Kategori' : 'Category'}
          </span>

          {/* Tipe: Semua | Pemasukan | Pengeluaran Seller */}
          <div
            role="group"
            aria-label={isId ? 'Tipe kategori' : 'Category type'}
            className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1"
          >
            {CATEGORY_TYPE_OPTIONS.map((opt) => {
              const active = categoryType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectCategoryType(opt.id)}
                  aria-pressed={active}
                  className={`min-h-[36px] min-w-0 rounded-xl px-1.5 text-[11px] font-bold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] sm:px-2.5 sm:text-xs ${
                    active
                      ? 'bg-[var(--app-primary)] text-white shadow-xs'
                      : 'text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  {isId ? opt.labelId : opt.labelEn}
                </button>
              );
            })}
          </div>

          {/* Pos Keuangan / Filter Seller Dropdown */}
          <div>
            <label
              htmlFor="export-account-btn"
              className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
            >
              {categoryType === 'expense'
                ? isId
                  ? 'Filter Seller'
                  : 'Filter Seller'
                : isId
                  ? 'Pos Keuangan'
                  : 'Account'}
            </label>
            <FilterDropdown
              buttonId="export-account-btn"
              value={effectiveAccountId}
              onChange={setAccountId}
              options={posDropdownOptions}
              icon={Layers}
              ariaLabel={
                categoryType === 'expense'
                  ? isId
                    ? 'Pilih Seller'
                    : 'Select Seller'
                  : isId
                    ? 'Pilih Pos Keuangan'
                    : 'Select Account'
              }
              lang={lang}
            />
          </div>

          {/* Toggle Posisi Stok (Realtime) */}
          <button
            type="button"
            role="switch"
            aria-checked={includeInventory}
            onClick={() => setIncludeInventory((prev) => !prev)}
            className="flex min-h-[42px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2 text-left transition-colors hover:border-[var(--app-primary-border)]"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Package
                className={`h-4 w-4 shrink-0 ${
                  includeInventory
                    ? 'text-[var(--app-primary-accent)]'
                    : 'text-[var(--app-text-muted)]'
                }`}
                aria-hidden="true"
              />
              <span className="truncate text-xs font-bold text-[var(--app-text-primary)]">
                {isId
                  ? 'Sertakan Posisi Stok (Realtime)'
                  : 'Include Stock Position (Realtime)'}
              </span>
            </span>

            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                includeInventory
                  ? 'bg-[var(--app-primary)]'
                  : 'bg-[var(--app-border-hover)]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                  includeInventory ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </span>
          </button>
        </div>

        {/* Ringkasan Data */}
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
            previewMeta.isEmptyFinancial
              ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
              : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)]'
          }`}
        >
          {isSyncingPreview ? (
            <Loader2
              className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin"
              aria-hidden="true"
            />
          ) : (
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-80"
              aria-hidden="true"
            />
          )}
          <p className="min-w-0 flex-1 break-words font-semibold leading-relaxed tabular-nums">
            {previewMeta.isEmptyFinancial
              ? isId
                ? 'Belum ada data pada filter ini'
                : 'No data matching this filter'
              : previewMeta.summaryLine}
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="text-xs font-semibold text-[var(--app-danger-text)]"
          >
            {error}
          </p>
        )}

        {/* Unduh (3 Tombol Sejajar) */}
        <div className="border-t border-[var(--app-divider)] pt-3">
          <p className="mb-2 text-xs font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Unduh' : 'Download'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={disableDownloadButtons}
              onClick={() => void handleDownload('pdf')}
              className="flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-2xl bg-[var(--app-primary)] px-3 py-2 text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exportingFormat === 'pdf' ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate text-xs font-extrabold">
                {exportingFormat === 'pdf'
                  ? isId
                    ? 'Menyiapkan...'
                    : 'Preparing...'
                  : 'PDF'}
              </span>
            </button>

            <button
              type="button"
              disabled={disableDownloadButtons}
              onClick={() => void handleDownload('xlsx')}
              className="flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2 text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exportingFormat === 'xlsx' ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-[var(--app-success-text)]"
                  aria-hidden="true"
                />
              ) : (
                <FileSpreadsheet
                  className="h-4 w-4 shrink-0 text-[var(--app-success-text)]"
                  aria-hidden="true"
                />
              )}
              <span className="truncate text-xs font-extrabold">
                {exportingFormat === 'xlsx'
                  ? isId
                    ? 'Menyiapkan...'
                    : 'Preparing...'
                  : 'Excel'}
              </span>
            </button>

            <button
              type="button"
              disabled={disableDownloadButtons}
              onClick={() => void handleDownload('csv')}
              className="flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2 text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exportingFormat === 'csv' ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-[var(--app-text-secondary)]"
                  aria-hidden="true"
                />
              ) : (
                <FileText
                  className="h-4 w-4 shrink-0 text-[var(--app-text-secondary)]"
                  aria-hidden="true"
                />
              )}
              <span className="truncate text-xs font-extrabold">
                {exportingFormat === 'csv'
                  ? isId
                    ? 'Menyiapkan...'
                    : 'Preparing...'
                  : 'CSV'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </InventoryModalShell>
  );
}
