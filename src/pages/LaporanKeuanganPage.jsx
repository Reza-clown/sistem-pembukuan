import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import FinancialSummaryCards from '../components/finance/FinancialSummaryCards';
import FinancialCategoryTabs from '../components/finance/FinancialCategoryTabs';
import FinancialFilterBar from '../components/finance/FinancialFilterBar';
import ProfitLossTable from '../components/finance/ProfitLossTable';
import FinancialDetailDrawer, {
  AdjustingJournalModal,
} from '../components/finance/FinancialDetailDrawer';
import CashReconciliationCard from '../components/finance/CashReconciliationCard';
import { DASHBOARD_COPY, INITIAL_TOP_MENUS } from '../constants/dashboardData';
import { FINANCIAL_COPY } from '../constants/financialData';
import {
  createAdjustingJournalEntry,
  fetchFinancialOverview,
  getCachedFinancialOverview,
  updateAccountCategoryMeta,
} from '../services/financialService';
import {
  exportAccountDetailCsv,
  exportFinancialReport,
} from '../services/exportService';
import { getStoreProfileSummary } from '../services/permissionService';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import { getFinancialPeriodOptions } from '../utils/profitLossCalculator';
import { validateCustomDateRange } from '../utils/financialValidation';
import { getTodayWibKey } from '../utils/dateFormatter';
import { useAuth } from '../context/authStore';
import { getActiveActorName } from '../utils/userIdentity';

const EMPTY_REPORT_DATA = {
  accounts: [],
  summary: {
    grossRevenue: 0,
    discountsAndReturns: 0,
    netRevenue: 0,
    completedOrdersCount: 0,
    expenseOrdersCount: 0,
    totalActiveCount: 0,
    voidedTransactionsCount: 0,
    totalCogs: 0,
    totalOpex: 0,
    totalCogsAndOpex: 0,
    grossProfit: 0,
    grossMarginPct: 0,
    costToRevenueRatioPct: 0,
    operatingProfitBeforeTax: 0,
    operatingMarginPct: 0,
    netProfitAfterTax: 0,
    netProfitMarginPct: 0,
    revenueDeltaPct: null,
    unusedStockValue: 0,
  },
  cashBank: {
    isShiftOpened: false,
    openingCashBalance: null,
    cashIncomeTotal: 0,
    cashExpenseTotal: 0,
    cashNetTotal: 0,
    physicalCashBalance: 0,
    transferIncomeTotal: 0,
    transferExpenseTotal: 0,
    transferBcaTotal: 0,
    transferMandiriTotal: 0,
    shopeeIncomeTotal: 0,
    nonCashIncomeTotal: 0,
    nonCashExpenseTotal: 0,
    totalTransactionCount: 0,
  },
  cashFlowStatement: {
    openingCashBalance: 0,
    totalCashInflow: 0,
    totalCashOutflow: 0,
    closingCashBalance: 0,
    operating: {
      salesCashReceived: 0,
      rawMaterialPayments: 0,
      payrollPayments: 0,
      opexPayments: 0,
      netOperatingCashFlow: 0,
    },
    investing: {
      equipmentPurchases: 0,
      outletRenovation: 0,
      netInvestingCashFlow: 0,
    },
    financing: {
      ownerCapitalInjection: 0,
      loanRepayment: 0,
      ownerDrawings: 0,
      netFinancingCashFlow: 0,
    },
    channels: {
      physicalDrawerCash: 0,
      bankBca: 0,
      bankMandiri: 0,
      shopeeBalance: 0,
    },
    weeklyTrend: [],
  },
  adjustments: [],
};

function FinancePageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="surface-card h-36 animate-pulse rounded-2xl p-5"
          >
            <div className="h-3 w-28 rounded bg-[var(--app-surface-secondary)]" />
            <div className="mt-4 h-7 w-40 rounded bg-[var(--app-surface-secondary)]" />
            <div className="mt-3 h-3.5 w-32 rounded bg-[var(--app-surface-secondary)]" />
          </div>
        ))}
      </div>

      <div className="surface-card h-12 animate-pulse rounded-2xl p-3" />
      <div className="surface-card h-16 animate-pulse rounded-2xl p-4" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="surface-card h-[480px] animate-pulse rounded-2xl p-5 lg:col-span-8" />
        <div className="lg:col-span-4">
          <div className="surface-card h-[280px] animate-pulse rounded-2xl p-5" />
        </div>
      </div>
    </div>
  );
}

function FooterInfoDialog({ title, body, closeLabel, onClose }) {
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
      aria-labelledby="finance-footer-info-title"
    >
      <div
        className="fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3">
          <h3
            id="finance-footer-info-title"
            className="text-base font-extrabold text-[var(--app-text-primary)]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-[var(--app-text-secondary)]">
          {body}
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LaporanKeuanganPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const isId = lang === 'ID';
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const copy = FINANCIAL_COPY[lang] || FINANCIAL_COPY.ID;

  const { userIdentity, permissions: authPermissions } = useAuth();
  const [storeProfile] = useState(() => getStoreProfileSummary());

  // Filters, Tabs, View Mode & Pagination
  const [activeTab, setActiveTab] = useState('all');
  const [activeViewMode, setActiveViewMode] = useState('ledger');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [period, setPeriod] = useState('all');
  const [customStartDate, setCustomStartDate] = useState(() => getTodayWibKey());
  const [customEndDate, setCustomEndDate] = useState(() => getTodayWibKey());
  const [sortBy, setSortBy] = useState('highest');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [uiState, setUiState] = useState(() =>
    getCachedFinancialOverview({ period: 'all' }) ? 'ready' : 'loading',
  );
  const [reportData, setReportData] = useState(
    () => getCachedFinancialOverview({ period: 'all' })?.result || EMPTY_REPORT_DATA,
  );
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );
  const [referenceDate] = useState(() => new Date());
  const [reloadTick, setReloadTick] = useState(0);

  // Modals, Drawers & Download Dropdown
  const [detailState, setDetailState] = useState(null);
  const [adjustmentModalAccountId, setAdjustmentModalAccountId] = useState(null);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);
  const [toastState, setToastState] = useState(null);

  const toastTimerRef = useRef(null);
  const downloadMenuRef = useRef(null);
  const reqIdRef = useRef(0);

  const showToast = useCallback((message, variant = 'success') => {
    setToastState({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, 4800);
  }, []);

  const dateRangeValidation = useMemo(() => {
    if (period !== 'custom') return { isValid: true, message: '' };
    return validateCustomDateRange(customStartDate, customEndDate, lang);
  }, [period, customStartDate, customEndDate, lang]);

  // Fetch full server-side financial report summary whenever period changes
  useEffect(() => {
    if (period === 'custom' && !dateRangeValidation.isValid) {
      return undefined;
    }

    let active = true;
    const reqId = ++reqIdRef.current;

    const queryParams = {
      period,
      customStartDate: period === 'custom' ? customStartDate : '',
      customEndDate: period === 'custom' ? customEndDate : '',
    };

    const cached = getCachedFinancialOverview(queryParams);

    fetchFinancialOverview(queryParams, { force: reloadTick > 0 })
      .then((res) => {
        if (!active || reqId !== reqIdRef.current) return;
        setReportData(res);
        setNotifications(getSharedNotifications());
        setUiState((prev) => (prev === 'loading' || prev === 'error' ? 'ready' : prev));
      })
      .catch(() => {
        if (!active || reqId !== reqIdRef.current) return;
        if (!cached?.result) {
          setUiState('error');
        }
      });

    return () => {
      active = false;
    };
  }, [period, customStartDate, customEndDate, dateRangeValidation.isValid, reloadTick]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!downloadMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target)) {
        setDownloadMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setDownloadMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [downloadMenuOpen]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const actorName = userIdentity?.name || getActiveActorName();
  const actorPermissions = useMemo(
    () => authPermissions || {},
    [authPermissions],
  );
  const canExport = Boolean(actorPermissions.export);
  const canAdjust = Boolean(
    actorPermissions.financial_access && actorPermissions.update,
  );

  const periodOptions = useMemo(
    () => getFinancialPeriodOptions(lang, referenceDate),
    [lang, referenceDate],
  );
  const activePeriodMeta = useMemo(
    () => periodOptions.find((opt) => opt.id === period) || periodOptions[0],
    [periodOptions, period],
  );

  const isEmptySimulation = uiState === 'empty';
  const activeReport = isEmptySimulation ? EMPTY_REPORT_DATA : reportData;

  const reloadReports = useCallback(() => {
    setUiState('loading');
    setReloadTick((v) => v + 1);
  }, []);

  // Tab counts for the 3 real categories: Semua, Pemasukan, Pengeluaran
  const tabCounts = useMemo(() => {
    const accs = activeReport.accounts || [];
    return {
      all: accs.length,
      income: accs.filter((a) => a.categoryGroup === 'income').length,
      expense: accs.filter((a) => a.categoryGroup === 'expense').length,
    };
  }, [activeReport.accounts]);

  const expenseAccounts = useMemo(
    () => (activeReport.accounts || []).filter((a) => a.categoryGroup === 'expense'),
    [activeReport.accounts],
  );

  // Filter & Search
  const filteredAccounts = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return (activeReport.accounts || []).filter((acc) => {
      if (activeTab !== 'all' && acc.categoryGroup !== activeTab) {
        return false;
      }
      if (q) {
        const haystack = [
          acc.nameId,
          acc.nameEn,
          acc.categoryLabelId,
          acc.categoryLabelEn,
          acc.sourceChannelId,
          acc.sourceChannelEn,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [activeReport.accounts, activeTab, debouncedSearch]);

  // Sorting
  const sortedAccounts = useMemo(() => {
    const list = [...filteredAccounts];
    list.sort((a, b) => {
      if (sortBy === 'lowest') return a.amount - b.amount;
      if (sortBy === 'name_asc') {
        return (isId ? a.nameId : a.nameEn).localeCompare(
          isId ? b.nameId : b.nameEn,
        );
      }
      if (sortBy === 'name_desc') {
        return (isId ? b.nameId : b.nameEn).localeCompare(
          isId ? a.nameId : a.nameEn,
        );
      }
      if (sortBy === 'freq_desc') {
        return (b.frequencyCount || 0) - (a.frequencyCount || 0);
      }
      if (sortBy === 'ratio_desc') {
        return (b.ratioPct || 0) - (a.ratioPct || 0);
      }
      return b.amount - a.amount;
    });
    return list;
  }, [filteredAccounts, sortBy, isId]);

  const totalPages = Math.max(1, Math.ceil(sortedAccounts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedAccounts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedAccounts.slice(start, start + pageSize);
  }, [sortedAccounts, safePage, pageSize]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      activeTab !== 'all' ||
      period !== 'all' ||
      sortBy !== 'highest',
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setActiveTab('all');
    setPeriod('all');
    setCustomStartDate(getTodayWibKey());
    setCustomEndDate(getTodayWibKey());
    setSortBy('highest');
    setPage(1);
    showToast(
      isId
        ? 'Filter laporan dikembalikan ke Semua Periode.'
        : 'All report filters reset to All Periods.',
    );
  };

  const handleRunDownload = async (format) => {
    if (isExporting) return;
    setDownloadMenuOpen(false);
    setIsExporting(true);
    try {
      const res = await exportFinancialReport({
        reportType: 'full_recap',
        format,
        outletName:
          storeProfile?.displayName ||
          storeProfile?.name ||
          'PumpkinutFood Khas Cepu',
        periodCode: activePeriodMeta.periodCode,
        periodLabel: activePeriodMeta.label,
        accounts: sortedAccounts,
        summary: activeReport.summary,
        cashFlowStatement: activeReport.cashFlowStatement,
        cogsBreakdown: [],
        cashRegisterSummary: activeReport.cashBank,
        permissions: actorPermissions,
        lang,
      });
      showToast(
        isId
          ? `Laporan berhasil diunduh: ${res.filename}`
          : `Report downloaded: ${res.filename}`,
      );
    } catch (err) {
      showToast(
        err?.message ||
          (isId
            ? 'Gagal mengunduh laporan keuangan.'
            : 'Failed to download financial report.'),
        'error',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportAccountDetail = (account, sourceData) => {
    try {
      const res = exportAccountDetailCsv(
        account,
        sourceData || { transactions: [], adjustments: [] },
        activePeriodMeta.label,
        lang,
      );
      showToast(
        isId
          ? `Rincian pos ${account.nameId} diekspor ke ${res.filename}.`
          : `Category ${account.nameEn} exported to ${res.filename}.`,
      );
    } catch (err) {
      showToast(err?.message || 'Gagal mengekspor rincian pos.', 'error');
    }
  };

  const handleCreateAdjustment = async (payload) => {
    const res = await createAdjustingJournalEntry(
      payload,
      actorName,
      activeReport.accounts,
    );
    setReloadTick((v) => v + 1);
    setNotifications(getSharedNotifications());
    showToast(
      isId
        ? `Koreksi catatan keuangan ${res.journal.id} berhasil disimpan.`
        : `Financial correction ${res.journal.id} saved to audit trail.`,
    );
  };

  const handleUpdateAccountMeta = async (accountId, patch) => {
    await updateAccountCategoryMeta(
      accountId,
      patch,
      actorName,
      activeReport.accounts,
    );
    setReloadTick((v) => v + 1);
    showToast(
      isId
        ? 'Catatan pos keuangan berhasil diperbarui.'
        : 'Category notes updated.',
    );
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'reports') {
      setUiState('ready');
      return;
    }
    if (menuId === 'dashboard') {
      navigate('/dashboard');
      return;
    }
    if (menuId === 'pos-entry') {
      navigate('/catat-transaksi');
      return;
    }
    if (menuId === 'transactions') {
      navigate('/riwayat-transaksi');
      return;
    }
    if (menuId === 'inventory') {
      navigate('/menu-inventaris');
      return;
    }
    if (menuId === 'outlet-settings') {
      navigate('/pengaturan-gerai');
      return;
    }
    if (menuId === 'access-control') {
      navigate('/kelola-hak-akses');
      return;
    }
    if (menuId === 'help-center') {
      navigate('/pusat-bantuan');
      return;
    }
    navigate('/dashboard', { state: { openSection: menuId } });
  };

  const recentLocalTransactions = useMemo(() => getRecentTransactions(), []);
  const topbarTransactions = useMemo(
    () =>
      recentLocalTransactions.slice(0, 12).map((trx) => ({
        id: `#${trx.id}`,
        menu: trx.description,
        customer: trx.customerName || trx.paymentLabel,
        cashier: trx.cashierName || actorName,
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [recentLocalTransactions, actorName],
  );

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Laporan Keuangan menghitung seluruh transaksi aktif secara langsung dari database sesuai periode terpilih, memisahkan pemasukan per produk dan pengeluaran per kategori operasional.'
        : 'Financial Reports aggregate all active database transactions for the selected period, breaking down revenue by product and expenses by category.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Seluruh angka laporan dihitung langsung dari database Supabase toko dengan mengecualikan transaksi yang dibatalkan (Void).'
        : 'All figures are calculated directly from the store Supabase database excluding voided transactions.',
    },
  };

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="reports"
      onSelectMenu={handleSidebarNavigation}
      onLogout={() => navigate('/login')}
      searchQuery={topbarSearch}
      setSearchQuery={setTopbarSearch}
      transactions={topbarTransactions}
      menus={INITIAL_TOP_MENUS}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications(markAllSharedNotificationsRead())
      }
      onMarkNotificationRead={(id) =>
        setNotifications(markSharedNotificationRead(id))
      }
      onInspectTransaction={() => navigate('/riwayat-transaksi')}
      onOpenRecipeModal={() => navigate('/menu-inventaris')}
      uiState={uiState}
      onChangeUiState={setUiState}
    >
      {/* Toast Notification */}
      {toastState && (
        <div
          role={toastState.variant === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xs ${
            toastState.variant === 'error'
              ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
              : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
          }`}
        >
          <div className="flex items-center gap-2">
            {toastState.variant === 'error' ? (
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[var(--app-danger-text)]"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[var(--app-success-text)]"
                aria-hidden="true"
              />
            )}
            <span>{toastState.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastState(null)}
            aria-label={isId ? 'Tutup notifikasi' : 'Dismiss notification'}
            className="rounded-lg p-1 transition-colors hover:bg-[var(--app-surface-secondary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Clean Page Header & Single Unduh Laporan Dropdown */}
      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider"
          >
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-primary-accent)]"
            >
              {copy.breadcrumbParent}
            </button>
            <span aria-hidden="true" className="text-[var(--app-text-muted)]">
              &gt;
            </span>
            <span className="text-[var(--app-primary-accent)]">
              {copy.breadcrumbCurrent}
            </span>
          </nav>

          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-[28px]">
            {copy.pageTitle}
          </h1>
          <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
            {copy.pageSubtitle}
          </p>
        </div>

        {/* Unified Single Download Dropdown: CSV / Excel / Print (PDF) */}
        <div ref={downloadMenuRef} className="relative shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setDownloadMenuOpen((prev) => !prev)}
            disabled={
              uiState === 'loading' ||
              uiState === 'error' ||
              isExporting ||
              !canExport
            }
            aria-haspopup="menu"
            aria-expanded={downloadMenuOpen}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copy.downloadReportBtn}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                downloadMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {downloadMenuOpen && (
            <div
              role="menu"
              aria-label={copy.downloadReportBtn}
              className="ai-popover-in absolute right-0 top-full z-40 mt-2 w-52 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-[var(--app-shadow-popover)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleRunDownload('csv')}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
              >
                <FileText
                  className="h-4 w-4 text-[var(--app-text-secondary)]"
                  aria-hidden="true"
                />
                <span>{copy.exportCsvBtn}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => void handleRunDownload('xlsx')}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
              >
                <FileSpreadsheet
                  className="h-4 w-4 text-[var(--app-success-text)]"
                  aria-hidden="true"
                />
                <span>{copy.exportExcelBtn}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => void handleRunDownload('pdf')}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
              >
                <Printer
                  className="h-4 w-4 text-[var(--app-primary-accent)]"
                  aria-hidden="true"
                />
                <span>{copy.printReportBtn}</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content States */}
      {uiState === 'loading' && (
        <FinancePageSkeleton
          label={isId ? 'Memuat laporan keuangan' : 'Loading financial reports'}
        />
      )}

      {uiState === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-card-bg)] px-6 py-16 text-center shadow-xs"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="max-w-md text-base font-bold text-[var(--app-text-primary)]">
            {isId
              ? 'Gagal memuat laporan keuangan. Periksa koneksi dan coba kembali.'
              : 'Failed to load financial reports. Check your connection and try again.'}
          </h2>
          <button
            type="button"
            onClick={reloadReports}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{shellCopy.retryBtn}</span>
          </button>
        </section>
      )}

      {(uiState === 'ready' || uiState === 'empty') && (
        <div className="space-y-5">
          {uiState === 'empty' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-xs font-semibold text-[var(--app-warning-text)]">
              <span>
                {isId
                  ? 'Mode Simulasi Kosong aktif untuk memverifikasi kondisi laporan sebelum ada transaksi.'
                  : 'Empty Simulation Mode active to verify empty financial reporting state.'}
              </span>
              <button
                type="button"
                onClick={() => setUiState('ready')}
                className="min-h-[36px] rounded-xl bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
              >
                {isId ? 'Kembalikan Data' : 'Restore Data'}
              </button>
            </div>
          )}

          {/* 4 Core Financial KPI Cards */}
          <FinancialSummaryCards
            summary={activeReport.summary}
            expenseAccounts={expenseAccounts}
            periodShortLabel={activePeriodMeta.shortLabel}
            comparisonLabel={activePeriodMeta.comparisonLabel}
            lang={lang}
          />

          {/* 3 Real Category Tabs (Semua, Pemasukan, Pengeluaran) & Statement Views */}
          <FinancialCategoryTabs
            activeTab={activeTab}
            onSelectTab={(tabId) => {
              setActiveTab(tabId);
              setPage(1);
            }}
            tabCounts={tabCounts}
            activeViewMode={activeViewMode}
            onChangeViewMode={setActiveViewMode}
            onOpenAdjustmentModal={() =>
              setAdjustmentModalAccountId(activeReport.accounts[0]?.id || null)
            }
            canAdjust={canAdjust}
            hasAccounts={activeReport.accounts.length > 0}
            lang={lang}
          />

          {/* Search, Period & Sort Toolbar */}
          <FinancialFilterBar
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
            period={period}
            onChangePeriod={(val) => {
              setPeriod(val);
              setPage(1);
            }}
            periodOptions={periodOptions}
            customStartDate={customStartDate}
            onChangeCustomStartDate={(val) => {
              setCustomStartDate(val);
              setPage(1);
            }}
            customEndDate={customEndDate}
            onChangeCustomEndDate={(val) => {
              setCustomEndDate(val);
              setPage(1);
            }}
            sortBy={sortBy}
            onChangeSortBy={(val) => {
              setSortBy(val);
              setPage(1);
            }}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
            dateRangeError={
              !dateRangeValidation.isValid ? dateRangeValidation.message : ''
            }
            lang={lang}
            copy={copy}
          />

          {/* Two-Column Main Area: 8 Cols Real Category Table + 4 Cols Cash & Bank Summary */}
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <ProfitLossTable
                rows={paginatedAccounts}
                allAccountsCount={activeReport.accounts.length}
                totalEntries={sortedAccounts.length}
                page={safePage}
                pageSize={pageSize}
                totalPages={totalPages}
                onChangePage={(nextPage) =>
                  setPage(Math.max(1, Math.min(totalPages, nextPage)))
                }
                activeViewMode={activeViewMode}
                onChangeViewMode={setActiveViewMode}
                summary={activeReport.summary}
                cashFlowStatement={activeReport.cashFlowStatement}
                onViewDetail={(acc) =>
                  setDetailState({ account: acc, initialTab: 'overview' })
                }
                onViewSourceTransactions={(acc) =>
                  setDetailState({ account: acc, initialTab: 'sources' })
                }
                onViewHistory={(acc) =>
                  setDetailState({ account: acc, initialTab: 'history' })
                }
                onEditCategory={(acc) =>
                  setDetailState({ account: acc, initialTab: 'history' })
                }
                onExportAccountDetail={(acc) => handleExportAccountDetail(acc)}
                onClearFilters={handleResetFilters}
                onNavigatePos={() => navigate('/catat-transaksi')}
                canAdjust={canAdjust}
                lang={lang}
                copy={copy}
              />
            </div>

            {/* Right Sidebar: Ringkasan Kas & Bank */}
            <aside
              aria-label={isId ? 'Ringkasan Kas dan Bank' : 'Cash and Bank Summary'}
              className="lg:col-span-4"
            >
              <CashReconciliationCard
                cashierShift={activeReport.cashBank}
                lang={lang}
                copy={copy}
              />
            </aside>
          </div>
        </div>
      )}

      {/* Page Footer */}
      <footer className="mt-10 flex flex-col gap-3 border-t border-[var(--app-divider)] pt-5 text-xs text-[var(--app-text-secondary)] sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-bold text-[var(--app-text-primary)]">
            {copy.footerBrand}
          </span>{' '}
          {copy.footerCopyright}
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setFooterInfoTopic('guide')}
            className="font-medium hover:text-[var(--app-primary-accent)] hover:underline"
          >
            {copy.footerGuide}
          </button>
          <button
            type="button"
            onClick={() => setFooterInfoTopic('privacy')}
            className="font-medium hover:text-[var(--app-primary-accent)] hover:underline"
          >
            {copy.footerPrivacy}
          </button>
        </div>
      </footer>

      {/* Financial Account Detail Drawer / Modal */}
      {detailState?.account && (
        <FinancialDetailDrawer
          account={
            activeReport.accounts.find((a) => a.id === detailState.account.id) ||
            detailState.account
          }
          initialTab={detailState.initialTab}
          period={period}
          customStartDate={customStartDate}
          customEndDate={customEndDate}
          periodLabel={activePeriodMeta.label}
          allTransactions={recentLocalTransactions}
          stockMovements={[]}
          adjustments={activeReport.adjustments || []}
          canAdjust={canAdjust}
          onOpenAdjustmentForAccount={(accountId) => {
            setDetailState(null);
            setAdjustmentModalAccountId(accountId);
          }}
          onUpdateAccountMeta={handleUpdateAccountMeta}
          onNavigateTransactions={() => {
            setDetailState(null);
            navigate('/riwayat-transaksi');
          }}
          onExportAccountDetail={handleExportAccountDetail}
          onClose={() => setDetailState(null)}
          lang={lang}
        />
      )}

      {/* Adjusting Journal Modal */}
      {adjustmentModalAccountId && (
        <AdjustingJournalModal
          accounts={activeReport.accounts}
          initialAccountId={adjustmentModalAccountId}
          onSubmitJournal={handleCreateAdjustment}
          onClose={() => setAdjustmentModalAccountId(null)}
          lang={lang}
        />
      )}

      {/* Footer Info Dialog */}
      {footerInfoTopic && footerTopicContent[footerInfoTopic] && (
        <FooterInfoDialog
          title={footerTopicContent[footerInfoTopic].title}
          body={footerTopicContent[footerInfoTopic].body}
          closeLabel={copy.closeBtn}
          onClose={() => setFooterInfoTopic(null)}
        />
      )}
    </DashboardLayout>
  );
}
