import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import SingleOutletBadge from '../components/layout/SingleOutletBadge';
import FinancialSummaryCards from '../components/finance/FinancialSummaryCards';
import FinancialCategoryTabs from '../components/finance/FinancialCategoryTabs';
import FinancialFilterBar from '../components/finance/FinancialFilterBar';
import ProfitLossTable from '../components/finance/ProfitLossTable';
import FinancialDetailDrawer, {
  AdjustingJournalModal,
} from '../components/finance/FinancialDetailDrawer';
import CashReconciliationCard from '../components/finance/CashReconciliationCard';
import CashReconciliationModal from '../components/finance/CashReconciliationModal';
import PerformanceMarginCard from '../components/finance/PerformanceMarginCard';
import TaxSummaryCard, {
  TaxManagementModal,
} from '../components/finance/TaxSummaryCard';
import FinancialExportModal from '../components/finance/FinancialExportModal';
import { DASHBOARD_COPY, INITIAL_TOP_MENUS } from '../constants/dashboardData';
import { FINANCIAL_COPY } from '../constants/financialData';
import {
  createAdjustingJournalEntry,
  fetchFinancialOverview,
  updateAccountCategoryMeta,
} from '../services/financialService';
import { getProfitLossReport } from '../services/profitLossService';
import { getCashFlowReport } from '../services/cashFlowService';
import {
  getTaxSummary,
  recordTaxPayment,
  updateTaxConfig,
} from '../services/taxService';
import {
  exportAccountDetailCsv,
  exportFinancialReport,
} from '../services/exportService';
import {
  getActiveCashierShiftState,
  reconcileAndCloseCashierShift,
} from '../services/shiftService';
import { getOutlets, getStaffMembers } from '../services/staffService';
import { getStaffEffectivePermissions } from '../services/permissionService';
import {
  calculatePaymentDashboardKpis,
  getPaymentAccounts,
  getPaymentTransactions,
} from '../services/paymentService';
import { getReconciliationForAccount } from '../services/reconciliationService';
import { getSettlements } from '../services/settlementService';
import { formatRupiah } from '../utils/currency';
import { toRupiahInt } from '../utils/paymentCalculator';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import { getFinancialPeriodOptions } from '../utils/profitLossCalculator';
import { validateCustomDateRange } from '../utils/financialValidation';
import { getCurrentMonthPeriodKey, getTodayWibKey } from '../utils/dateFormatter';

function FinancePageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]"
          >
            <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-4 h-7 w-40 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-3 h-3.5 w-32 rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        ))}
      </div>

      <div className="h-12 animate-pulse rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#151B28]" />
      <div className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#151B28]" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28] lg:col-span-8" />
        <div className="space-y-5 lg:col-span-4">
          <div className="h-[250px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
          <div className="h-[220px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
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
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#151B28] sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3
            id="finance-footer-info-title"
            className="text-base font-extrabold text-slate-900 dark:text-white"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {body}
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl bg-[#121621] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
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

  const [uiState, setUiState] = useState('ready');
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );
  const [referenceDate] = useState(() => new Date());

  // Single active production outlet & Staff RBAC context
  const [outlets] = useState(() => getOutlets());
  const activeOutletId = 'OUTLET-001';
  const [staffList] = useState(() => getStaffMembers());
  const [dataRevision, setDataRevision] = useState(0);

  // Filters, Tabs, View Mode & Pagination
  const [activeTab, setActiveTab] = useState('all');
  const [activeViewMode, setActiveViewMode] = useState('ledger'); // 'ledger' | 'pnl_statement' | 'cash_flow'
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [period, setPeriod] = useState('month');
  const [customStartDate, setCustomStartDate] = useState(() => getTodayWibKey());
  const [customEndDate, setCustomEndDate] = useState(() => getTodayWibKey());
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('highest');
  const [page, setPage] = useState(1);
  const pageSize = 7;

  // Modals & Drawers
  const [detailState, setDetailState] = useState(null);
  const [adjustmentModalAccountId, setAdjustmentModalAccountId] = useState(null);
  const [zReportModalOpen, setZReportModalOpen] = useState(false);
  const [taxModalOpen, setTaxModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [isQuickExporting, setIsQuickExporting] = useState(false);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);
  const [toastState, setToastState] = useState(null);

  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, variant = 'success') => {
    setToastState({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, 4800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const actorStaff = useMemo(
    () => staffList.find((m) => m.role === 'owner') || staffList[0],
    [staffList],
  );

  const digitalLedgerSummary = useMemo(() => {
    const accounts = getPaymentAccounts();
    const payTx = getPaymentTransactions();
    const settlements = getSettlements();
    const kpi = calculatePaymentDashboardKpis(accounts, payTx, settlements);
    const settledNet = settlements
      .filter((s) => s.status === 'success')
      .reduce((sum, s) => sum + toRupiahInt(s.netAmount), 0);
    const recon = getReconciliationForAccount('PAY-002', []);
    return {
      grossPayment: kpi.fees.monthlyGrossVolume,
      mdrTotal: kpi.fees.totalMdrQris,
      transferFees:
        kpi.fees.totalTransferFee +
        kpi.fees.totalSettlementFee +
        kpi.fees.totalGatewayFee,
      netSettlement: Math.max(
        0,
        kpi.fees.monthlyGrossVolume - kpi.fees.totalMonthlyFees,
      ),
      bankReceipts: settledNet,
      reconciliationVariance: recon.summary?.totalDifference || 0,
    };
  }, []);
  const actorPermissions = useMemo(
    () => getStaffEffectivePermissions(actorStaff),
    [actorStaff],
  );

  const canExport = Boolean(actorPermissions.export);
  const canAdjust = Boolean(actorPermissions.financial_access && actorPermissions.update);
  const canAuditShift = Boolean(actorPermissions.shift_management);
  const canEditTax = Boolean(actorPermissions.financial_access);

  const activeOutlet = useMemo(
    () => outlets.find((o) => o.id === activeOutletId) || outlets[0],
    [outlets, activeOutletId],
  );

  const periodOptions = useMemo(
    () => getFinancialPeriodOptions(lang, referenceDate),
    [lang, referenceDate],
  );
  const activePeriodMeta = useMemo(
    () => periodOptions.find((opt) => opt.id === period) || periodOptions[3],
    [periodOptions, period],
  );

  const dateRangeValidation = useMemo(() => {
    if (period !== 'custom') return { isValid: true, message: '' };
    return validateCustomDateRange(customStartDate, customEndDate, lang);
  }, [period, customStartDate, customEndDate, lang]);

  const isEmptySimulation = uiState === 'empty';

  const plReport = useMemo(() => {
    void dataRevision;
    return getProfitLossReport({
      period,
      customStartDate: dateRangeValidation.isValid ? customStartDate : '',
      customEndDate: dateRangeValidation.isValid ? customEndDate : '',
      outletId: activeOutletId,
      referenceDate,
      isEmptySimulation,
    });
  }, [
    dataRevision,
    period,
    dateRangeValidation.isValid,
    customStartDate,
    customEndDate,
    activeOutletId,
    referenceDate,
    isEmptySimulation,
  ]);

  const currentMonthKey = getCurrentMonthPeriodKey(referenceDate);

  const taxSummary = useMemo(() => {
    void dataRevision;
    return getTaxSummary({
      plSummary: plReport.summary,
      periodKey: currentMonthKey,
      period,
      isEmptySimulation,
    });
  }, [dataRevision, plReport.summary, currentMonthKey, period, isEmptySimulation]);

  const cashFlowReport = useMemo(() => {
    void dataRevision;
    return getCashFlowReport({
      plSummary: plReport.summary,
      taxPaidInPeriod: taxSummary.paidAmount,
      period,
      isEmptySimulation,
    });
  }, [dataRevision, plReport.summary, taxSummary.paidAmount, period, isEmptySimulation]);

  const cashierShift = useMemo(() => {
    void dataRevision;
    if (isEmptySimulation) {
      return {
        isShiftOpened: false,
        drawerCode: 'Laci #01',
        cashierName: 'Siti Aminah',
        cashIncomeTotal: 0,
        cashExpenseTotal: 0,
        nonCashIncomeTotal: 0,
        totalTransactionCount: 0,
        history: [],
      };
    }
    return getActiveCashierShiftState(getRecentTransactions());
  }, [dataRevision, isEmptySimulation]);

  const reloadReports = useCallback(async () => {
    setUiState('loading');
    try {
      await fetchFinancialOverview({ period, outletId: activeOutletId });
      setNotifications(getSharedNotifications());
      setDataRevision((v) => v + 1);
      setUiState('ready');
    } catch {
      setUiState('error');
    }
  }, [period, activeOutletId]);

  // Tab counts (always derived dynamically from active accounts)
  const tabCounts = useMemo(() => {
    const accs = plReport.accounts || [];
    return {
      all: accs.length,
      revenue: accs.filter((a) => a.categoryGroup === 'revenue').length,
      cogs: accs.filter((a) => a.categoryGroup === 'cogs').length,
      opex: accs.filter((a) => a.categoryGroup === 'opex').length,
      tax_shu: accs.filter((a) => a.categoryGroup === 'tax_shu').length,
    };
  }, [plReport.accounts]);

  // Filter & Search
  const filteredAccounts = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return (plReport.accounts || []).filter((acc) => {
      if (activeTab !== 'all' && acc.categoryGroup !== activeTab) {
        return false;
      }
      if (statusFilter !== 'all' && acc.status !== statusFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          acc.nameId,
          acc.nameEn,
          acc.displayCode,
          acc.code,
          acc.categoryLabelId,
          acc.categoryLabelEn,
          acc.subCategoryLabelId,
          acc.sourceChannelId,
          acc.notesId,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [plReport.accounts, activeTab, statusFilter, debouncedSearch]);

  // Sorting
  const sortedAccounts = useMemo(() => {
    const list = [...filteredAccounts];
    list.sort((a, b) => {
      if (sortBy === 'lowest') return a.amount - b.amount;
      if (sortBy === 'name_asc') {
        return (isId ? a.nameId : a.nameEn).localeCompare(isId ? b.nameId : b.nameEn);
      }
      if (sortBy === 'name_desc') {
        return (isId ? b.nameId : b.nameEn).localeCompare(isId ? a.nameId : a.nameEn);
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
      period !== 'month' ||
      statusFilter !== 'all' ||
      sortBy !== 'highest',
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setActiveTab('all');
    setPeriod('month');
    setCustomStartDate(getTodayWibKey());
    setCustomEndDate(getTodayWibKey());
    setStatusFilter('all');
    setSortBy('highest');
    setPage(1);
    showToast(
      isId
        ? 'Seluruh filter laporan dikembalikan ke periode Bulan Ini.'
        : 'All report filters reset to This Month.',
    );
  };

  const handleQuickExcelExport = async () => {
    if (isQuickExporting) return;
    setIsQuickExporting(true);
    try {
      const res = await exportFinancialReport({
        reportType: 'full_recap',
        format: 'xlsx',
        outletName: `PumpkinItuFood ${activeOutlet?.shortName || 'Khas Cepu'}`,
        periodCode: activePeriodMeta.periodCode,
        periodLabel: activePeriodMeta.label,
        accounts: sortedAccounts,
        summary: plReport.summary,
        cashFlowStatement: cashFlowReport.statement,
        cogsBreakdown: plReport.cogsBreakdown,
        taxSummary,
        cashRegisterSummary: cashierShift,
        permissions: actorPermissions,
        lang,
      });
      showToast(
        isId
          ? `Laporan berhasil diekspor ke ${res.filename} (${res.sheetCount} lembar kerja).`
          : `Report exported to ${res.filename} (${res.sheetCount} worksheets).`,
      );
    } catch (err) {
      showToast(err?.message || 'Gagal mengekspor laporan Excel.', 'error');
    } finally {
      setIsQuickExporting(false);
    }
  };

  const handleRunModalExport = async ({ reportType, format }) => {
    const res = await exportFinancialReport({
      reportType,
      format,
      outletName: `PumpkinItuFood ${activeOutlet?.shortName || 'Khas Cepu'}`,
      periodCode: activePeriodMeta.periodCode,
      periodLabel: activePeriodMeta.label,
      accounts: sortedAccounts,
      summary: plReport.summary,
      cashFlowStatement: cashFlowReport.statement,
      cogsBreakdown: plReport.cogsBreakdown,
      taxSummary,
      cashRegisterSummary: cashierShift,
      permissions: actorPermissions,
      lang,
    });
    showToast(
      isId
        ? `Laporan berhasil diekspor: ${res.filename}`
        : `Report exported successfully: ${res.filename}`,
    );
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
          ? `Rincian pos ${account.displayCode} diekspor ke ${res.filename}.`
          : `Account ${account.displayCode} exported to ${res.filename}.`,
      );
    } catch (err) {
      showToast(err?.message || 'Gagal mengekspor rincian pos.', 'error');
    }
  };

  const handleCreateAdjustment = async (payload) => {
    const res = await createAdjustingJournalEntry(
      { ...payload, outletId: activeOutletId },
      actorStaff?.name || 'Arif Yuridul Firdaus',
    );
    setDataRevision((v) => v + 1);
    setNotifications(getSharedNotifications());
    showToast(
      isId
        ? `Jurnal penyesuaian ${res.journal.id} berhasil dicatat dan masuk audit trail.`
        : `Adjusting entry ${res.journal.id} posted to audit trail.`,
    );
  };

  const handleUpdateAccountMeta = async (accountId, patch) => {
    await updateAccountCategoryMeta(
      accountId,
      patch,
      actorStaff?.name || 'Arif Yuridul Firdaus',
    );
    setDataRevision((v) => v + 1);
    showToast(
      isId ? 'Data kategori pos berhasil diperbarui.' : 'Account metadata updated.',
    );
  };

  const handleSaveCashReconciliation = async (payload) => {
    const res = await reconcileAndCloseCashierShift(
      { mode: 'reconcile', ...payload },
      actorStaff?.name || 'Arif Yuridul Firdaus',
    );
    setDataRevision((v) => v + 1);
    showToast(
      isId
        ? `Rekonsiliasi kas fisik (${res.opname.id}) berhasil disimpan.`
        : `Cash reconciliation (${res.opname.id}) saved.`,
    );
  };

  const handleCloseShiftZReport = async (payload) => {
    await reconcileAndCloseCashierShift(
      { mode: 'close', ...payload },
      actorStaff?.name || 'Arif Yuridul Firdaus',
    );
    setDataRevision((v) => v + 1);
    showToast(
      isId
        ? 'Shift kasir ditutup & Z-Report berhasil diarsipkan.'
        : 'Cashier shift closed & Z-Report archived.',
    );
  };

  const handleSaveTaxConfig = async (payload) => {
    await updateTaxConfig(payload, actorStaff?.name || 'Arif Yuridul Firdaus');
    setDataRevision((v) => v + 1);
    showToast(
      isId
        ? 'Konfigurasi tarif dan dasar pengenaan pajak diperbarui.'
        : 'Tax rate and taxable base configuration updated.',
    );
  };

  const handleRecordTaxPayment = async (payload) => {
    const res = await recordTaxPayment(
      payload,
      actorStaff?.name || 'Arif Yuridul Firdaus',
    );
    setDataRevision((v) => v + 1);
    setNotifications(getSharedNotifications());
    showToast(
      isId
        ? `Pembayaran pajak (${res.payment.referenceNumber}) berhasil dicatat.`
        : `Tax payment (${res.payment.referenceNumber}) recorded.`,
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
    if (menuId === 'suppliers') {
      navigate('/manajemen-supplier');
      return;
    }
    if (menuId === 'staff') {
      navigate('/mitra-gerai-staf');
      return;
    }
    if (menuId === 'reviews') {
      navigate('/ulasan-kepuasan');
      return;
    }
    if (menuId === 'integrations') {
      navigate('/integrasi-qris-bank');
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

  const topbarTransactions = useMemo(
    () =>
      (plReport.transactions || []).map((trx) => ({
        id: `#${trx.id}`,
        menu: trx.description,
        customer: trx.customerName || trx.paymentLabel,
        cashier: trx.cashierName || actorStaff?.name || 'Arif Yuridul Firdaus',
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [plReport.transactions, actorStaff],
  );

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Rekonsiliasi kas laci memisahkan kas fisik tunai dari transaksi non-tunai (QRIS & Transfer). Saldo sistem tidak berubah otomatis ketika terjadi selisih agar jejak audit tutup buku (Z-Report) tetap terjaga.'
        : 'Drawer reconciliation separates physical cash from QRIS and bank transfers. System balances never auto-adjust on variance to preserve Z-Report audit integrity.',
    },
    tax: {
      title: copy.footerTax,
      body: isId
        ? 'Tarif Pajak Restoran (PB1) atau PPh Final UMKM (0,5%) dapat disesuaikan melalui menu Rekap Faktur Pajak. Status kepatuhan hanya ditandai Taat apabila setoran didukung bukti bayar terverifikasi.'
        : 'Restaurant Tax (PB1) or SME Final Tax (0.5%) rates are configurable in the Tax Recap modal. Compliance reflects verified payment receipts.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Pada mode simulasi lokal ini, pembukuan terhubung dengan Catat Transaksi, Menu & Inventaris, serta Mitra Gerai & Staf melalui penyimpanan browser dan siap dihubungkan ke REST API Node.js.'
        : 'In local simulation mode, reports synchronize live with Transaction Entry, Menu & Inventory, and Staff modules via browser storage, ready for REST API integration.',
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
      staff={staffList}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications(markAllSharedNotificationsRead())
      }
      onMarkNotificationRead={(id) =>
        setNotifications(markSharedNotificationRead(id))
      }
      onInspectTransaction={() => navigate('/riwayat-transaksi')}
      onOpenRecipeModal={() => navigate('/menu-inventaris')}
      onInspectStaff={() => navigate('/mitra-gerai-staf')}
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
              ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {toastState.variant === 'error' ? (
              <AlertCircle
                className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            )}
            <span>{toastState.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastState(null)}
            aria-label={isId ? 'Tutup notifikasi' : 'Dismiss notification'}
            className="rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Page Header & Breadcrumb */}
      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider"
          >
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="text-slate-500 transition-colors hover:text-[#C24615] dark:text-slate-400 dark:hover:text-orange-300"
            >
              {copy.breadcrumbParent}
            </button>
            <span aria-hidden="true" className="text-slate-400">
              &gt;
            </span>
            <span className="text-[#C24615] dark:text-orange-400">
              {copy.breadcrumbCurrent}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
              {copy.pageTitle}
            </h1>

            <SingleOutletBadge outlet={activeOutlet} lang={lang} />
          </div>

          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleQuickExcelExport}
            disabled={uiState === 'loading' || uiState === 'error' || isQuickExporting || !canExport}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-50 dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {isQuickExporting ? (
              <Loader2 className="h-4 w-4 animate-spin text-slate-500" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4 text-slate-500 dark:text-slate-300" aria-hidden="true" />
            )}
            <span>{copy.exportExcelBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            disabled={uiState === 'loading' || uiState === 'error' || !canExport}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{copy.exportFullBtn}</span>
          </button>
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
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-16 text-center shadow-xs dark:border-rose-900/50 dark:bg-[#151B28]"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="max-w-md text-base font-bold text-slate-900 dark:text-white">
            {isId
              ? 'Gagal memuat laporan keuangan. Periksa koneksi dan coba kembali.'
              : 'Failed to load financial reports. Check your connection and try again.'}
          </h2>
          <button
            type="button"
            onClick={reloadReports}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{shellCopy.retryBtn}</span>
          </button>
        </section>
      )}

      {(uiState === 'ready' || uiState === 'empty') && (
        <div className="space-y-5">
          {uiState === 'empty' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                {isId
                  ? 'Mode Simulasi Kosong aktif untuk memverifikasi kondisi laporan sebelum ada transaksi.'
                  : 'Empty Simulation Mode active to verify empty financial reporting state.'}
              </span>
              <button
                type="button"
                onClick={() => setUiState('ready')}
                className="min-h-[36px] rounded-xl bg-[#C24615] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D9531E]"
              >
                {isId ? 'Kembalikan Data Demo' : 'Restore Demo Data'}
              </button>
            </div>
          )}

          {/* 4 Financial KPI Cards */}
          <FinancialSummaryCards
            summary={plReport.summary}
            taxSummary={taxSummary}
            periodShortLabel={activePeriodMeta.shortLabel}
            comparisonLabel={activePeriodMeta.comparisonLabel}
            onOpenTaxModal={() => setTaxModalOpen(true)}
            lang={lang}
            copy={copy}
          />

          {/* Category Tabs & Statement Switchers */}
          <FinancialCategoryTabs
            activeTab={activeTab}
            onSelectTab={(tabId) => {
              setActiveTab(tabId);
              setPage(1);
            }}
            tabCounts={tabCounts}
            activeViewMode={activeViewMode}
            onChangeViewMode={setActiveViewMode}
            onOpenAdjustmentModal={() => setAdjustmentModalAccountId('ACC-001')}
            canAdjust={canAdjust}
            lang={lang}
          />

          {/* Search & Filter Toolbar */}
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
            statusFilter={statusFilter}
            onChangeStatusFilter={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            sortBy={sortBy}
            onChangeSortBy={(val) => {
              setSortBy(val);
              setPage(1);
            }}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
            dateRangeError={!dateRangeValidation.isValid ? dateRangeValidation.message : ''}
            lang={lang}
            copy={copy}
          />

          {/* Two-Column Main Area: 8 Cols Table + 4 Cols Right Sidebar */}
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <ProfitLossTable
                rows={paginatedAccounts}
                allAccountsCount={plReport.accounts.length}
                totalEntries={sortedAccounts.length}
                page={safePage}
                pageSize={pageSize}
                totalPages={totalPages}
                onChangePage={(nextPage) =>
                  setPage(Math.max(1, Math.min(totalPages, nextPage)))
                }
                activeViewMode={activeViewMode}
                onChangeViewMode={setActiveViewMode}
                summary={plReport.summary}
                cashFlowStatement={cashFlowReport.statement}
                taxSummary={taxSummary}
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

            {/* Right Sidebar */}
            <aside
              aria-label={isId ? 'Ringkasan Kas, Margin & Pajak' : 'Cash, Margin & Tax Panel'}
              className="space-y-5 lg:col-span-4"
            >
              <CashReconciliationCard
                cashierShift={cashierShift}
                canAuditShift={canAuditShift}
                onOpenZReportModal={() => setZReportModalOpen(true)}
                lang={lang}
                copy={copy}
              />

              <PerformanceMarginCard
                summary={plReport.summary}
                periodShortLabel={activePeriodMeta.shortLabel}
                onInspectProfitLoss={() => setActiveViewMode('pnl_statement')}
                lang={lang}
                copy={copy}
              />

              <TaxSummaryCard
                taxSummary={taxSummary}
                onOpenTaxModal={() => setTaxModalOpen(true)}
                lang={lang}
                copy={copy}
              />

              <section
                aria-label={isId ? 'Rekap Pembelian Supplier' : 'Supplier Purchase Summary'}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#151B28]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {isId ? 'Pembelian Supplier (PO)' : 'Supplier Purchases (PO)'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('/manajemen-supplier')}
                    className="text-[11px] font-bold text-[#C24615] hover:underline focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-orange-300"
                  >
                    {isId ? 'Kelola Supplier' : 'Manage Suppliers'}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {isId
                    ? 'Tersinkronisasi dengan Master Supplier, PO aktif, dan penerimaan barang masuk ke gudang.'
                    : 'Synced live with Master Supplier, active POs, and confirmed warehouse goods receipts.'}
                </p>
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Supplier Aktif' : 'Active Suppliers'}
                    </dt>
                    <dd className="font-bold text-slate-900 tabular-nums dark:text-white">
                      {plReport.supplierPurchaseSummary?.activeSuppliers ?? 0} /{' '}
                      {plReport.supplierPurchaseSummary?.totalSuppliers ?? 0}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'PO Berjalan' : 'Open POs'}
                    </dt>
                    <dd className="font-bold text-sky-700 tabular-nums dark:text-sky-300">
                      {plReport.supplierPurchaseSummary?.activePoCount ?? 0} PO
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Total Nilai PO' : 'Total PO Value'}
                    </dt>
                    <dd className="font-extrabold text-[#C24615] tabular-nums dark:text-orange-400">
                      {formatRupiah(
                        plReport.supplierPurchaseSummary?.totalPurchaseValue ?? 0,
                        true,
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Nilai Barang Diterima' : 'Confirmed Receipts'}
                    </dt>
                    <dd className="font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatRupiah(
                        plReport.supplierPurchaseSummary?.totalReceivedValue ?? 0,
                        true,
                      )}
                    </dd>
                  </div>
                </dl>
              </section>

              <section
                aria-label={isId ? 'Rekap Pembayaran Digital & MDR' : 'Digital Payment & MDR Summary'}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#151B28]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {isId ? 'Settlement Digital & MDR' : 'Digital Settlement & MDR'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('/integrasi-qris-bank')}
                    className="text-[11px] font-bold text-[#C24615] hover:underline dark:text-orange-300"
                  >
                    {isId ? 'Detail QRIS' : 'QRIS Details'}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {isId
                    ? 'Penerimaan settlement bank dicatat sebagai perpindahan kas internal (non-double counting terhadap omzet penjualan).'
                    : 'Bank settlement clearing is tracked as internal transfer to prevent revenue double counting.'}
                </p>
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">Gross Payment</dt>
                    <dd className="font-bold text-slate-900 tabular-nums dark:text-white">
                      {formatRupiah(digitalLedgerSummary.grossPayment, true)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">Biaya MDR &amp; Transfer</dt>
                    <dd className="font-bold text-rose-700 tabular-nums dark:text-rose-400">
                      -{formatRupiah(digitalLedgerSummary.mdrTotal + digitalLedgerSummary.transferFees, true)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">Net Settlement</dt>
                    <dd className="font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatRupiah(digitalLedgerSummary.netSettlement, true)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Penerimaan Kliring Bank' : 'Bank Clearing Receipts'}
                    </dt>
                    <dd className="font-bold text-sky-700 tabular-nums dark:text-sky-300">
                      {formatRupiah(digitalLedgerSummary.bankReceipts, true)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Selisih Rekonsiliasi BCA' : 'BCA Recon Variance'}
                    </dt>
                    <dd className="font-bold text-amber-700 tabular-nums dark:text-amber-300">
                      {formatRupiah(Math.abs(digitalLedgerSummary.reconciliationVariance), true)}
                    </dd>
                  </div>
                </dl>
              </section>
            </aside>
          </div>
        </div>
      )}

      {/* Page Footer */}
      <footer className="mt-10 flex flex-col gap-3 border-t border-slate-200/80 pt-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {copy.footerBrand}
          </span>{' '}
          {copy.footerCopyright}
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setFooterInfoTopic('guide')}
            className="font-medium hover:text-[#C24615] hover:underline dark:hover:text-orange-300"
          >
            {copy.footerGuide}
          </button>
          <button
            type="button"
            onClick={() => setFooterInfoTopic('tax')}
            className="font-medium hover:text-[#C24615] hover:underline dark:hover:text-orange-300"
          >
            {copy.footerTax}
          </button>
          <button
            type="button"
            onClick={() => setFooterInfoTopic('privacy')}
            className="font-medium hover:text-[#C24615] hover:underline dark:hover:text-orange-300"
          >
            {copy.footerPrivacy}
          </button>
        </div>
      </footer>

      {/* Financial Account Detail Drawer / Modal */}
      {detailState?.account && (
        <FinancialDetailDrawer
          account={
            plReport.accounts.find((a) => a.id === detailState.account.id) ||
            detailState.account
          }
          initialTab={detailState.initialTab}
          periodLabel={activePeriodMeta.label}
          allTransactions={plReport.transactions}
          stockMovements={plReport.stockMovements}
          goodsReceipts={plReport.goodsReceipts}
          adjustments={plReport.adjustments}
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
          accounts={plReport.accounts}
          initialAccountId={adjustmentModalAccountId}
          onSubmitJournal={handleCreateAdjustment}
          onClose={() => setAdjustmentModalAccountId(null)}
          lang={lang}
        />
      )}

      {/* Cash Reconciliation & Z-Report Modal */}
      {zReportModalOpen && (
        <CashReconciliationModal
          cashierShift={cashierShift}
          canAuditShift={canAuditShift}
          onSaveReconciliation={handleSaveCashReconciliation}
          onCloseShiftZReport={handleCloseShiftZReport}
          onClose={() => setZReportModalOpen(false)}
          lang={lang}
        />
      )}

      {/* Tax Management & Payment Modal */}
      {taxModalOpen && (
        <TaxManagementModal
          taxSummary={taxSummary}
          canEditConfig={canEditTax}
          onSaveTaxConfig={handleSaveTaxConfig}
          onRecordPayment={handleRecordTaxPayment}
          onDownloadTaxRecap={() =>
            handleRunModalExport({ reportType: 'tax', format: 'xlsx' })
          }
          onClose={() => setTaxModalOpen(false)}
          lang={lang}
        />
      )}

      {/* Full Report Export Modal */}
      {exportModalOpen && (
        <FinancialExportModal
          periodLabel={activePeriodMeta.label}
          periodCode={activePeriodMeta.periodCode}
          outletName={`PumpkinItuFood ${activeOutlet?.shortName || 'Khas Cepu'}`}
          canExport={canExport}
          onRunExport={handleRunModalExport}
          onClose={() => setExportModalOpen(false)}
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
