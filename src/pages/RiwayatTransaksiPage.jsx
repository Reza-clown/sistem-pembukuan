import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import TransactionSummaryCards from '../components/transactions/TransactionSummaryCards';
import TransactionFilterBar from '../components/transactions/TransactionFilterBar';
import TransactionTable from '../components/transactions/TransactionTable';
import ReceiptPreview from '../components/transactions/ReceiptPreview';
import {
  TransactionDetailModal,
  TransactionEditModal,
  TransactionVoidModal,
} from '../components/transactions/TransactionHistoryModals';
import {
  BEST_STAFF,
  DASHBOARD_COPY,
  INITIAL_TOP_MENUS,
} from '../constants/dashboardData';
import {
  OUTLET_CASHIER_SESSION,
  TRANSACTION_CATEGORIES,
  TRANSACTION_HISTORY_COPY,
} from '../constants/transactionData';
import {
  exportTransactionsCsv,
  fetchTransactionLedger,
  getCustomCategories,
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
  updateTransaction,
  voidTransaction,
} from '../services/transactionService';
import {
  calculateTransactionKpis,
  filterTransactions,
  getPeriodDropdownOptions,
  sortTransactions,
} from '../utils/transactionFilters';
import {
  formatWibTimeOnly,
  getWibDateKey,
  toWibIsoString,
} from '../utils/transactionValidation';

function HistoryPageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]"
          >
            <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-4 h-7 w-40 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-3 h-3.5 w-32 rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        ))}
      </div>

      <div className="h-[74px] animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#151B28]" />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]">
        <div className="mb-4 h-6 w-52 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        <div className="space-y-3">
          {Array.from({ length: 7 }).map((_, idx) => (
            <div
              key={idx}
              className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function FooterInfoDialog({ title, body, closeLabel, onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-footer-info-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#151B28] sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3
            id="history-footer-info-title"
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

export default function RiwayatTransaksiPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const isId = lang === 'ID';
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const copy = TRANSACTION_HISTORY_COPY[lang] || TRANSACTION_HISTORY_COPY.ID;

  const [uiState, setUiState] = useState('ready');
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );
  const [transactions, setTransactions] = useState(() => getRecentTransactions());
  const [customCategories] = useState(() => getCustomCategories());
  const [referenceDate] = useState(() => new Date());
  const [lastSyncedAt, setLastSyncedAt] = useState(() => toWibIsoString());

  // Filter, sort, and pagination state
  const [filterSearch, setFilterSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [period, setPeriod] = useState('month');
  const [customStartDate, setCustomStartDate] = useState(() =>
    getWibDateKey(new Date()),
  );
  const [customEndDate, setCustomEndDate] = useState(() =>
    getWibDateKey(new Date()),
  );
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(7);

  // Modals & notifications state
  const [detailTransaction, setDetailTransaction] = useState(null);
  const [editTransaction, setEditTransaction] = useState(null);
  const [voidModalTransaction, setVoidModalTransaction] = useState(null);
  const [receiptModalState, setReceiptModalState] = useState(null);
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

  // Debounce keyword search for API readiness without lagging keystrokes.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filterSearch);
      setPage(1);
    }, 150);
    return () => clearTimeout(timer);
  }, [filterSearch]);

  const reloadLedger = useCallback(async () => {
    setUiState('loading');
    try {
      const res = await fetchTransactionLedger({
        searchQuery: debouncedSearch,
        typeFilter,
        period,
        customStartDate,
        customEndDate,
        paymentFilter,
        sortBy,
        page,
        pageSize,
      });
      setTransactions(res.transactions);
      setLastSyncedAt(res.lastSyncedAt);
      setUiState('ready');
    } catch {
      setUiState('error');
    }
  }, [
    debouncedSearch,
    typeFilter,
    period,
    customStartDate,
    customEndDate,
    paymentFilter,
    sortBy,
    page,
    pageSize,
  ]);

  const categoriesMap = useMemo(() => {
    const combined = [
      ...TRANSACTION_CATEGORIES.income,
      ...(customCategories.income || []),
      ...TRANSACTION_CATEGORIES.expense,
      ...(customCategories.expense || []),
    ];
    const map = {};
    for (const cat of combined) {
      map[cat.id] = cat;
    }
    return map;
  }, [customCategories]);

  const periodOptions = useMemo(
    () => getPeriodDropdownOptions(lang, referenceDate),
    [lang, referenceDate],
  );

  const activePeriodMeta = useMemo(
    () => periodOptions.find((opt) => opt.id === period) || periodOptions[3],
    [periodOptions, period],
  );

  const periodShortLabel = useMemo(() => {
    if (period === 'month') return isId ? 'BULAN INI' : 'THIS MONTH';
    if (period === 'last_month') return isId ? 'BULAN LALU' : 'LAST MONTH';
    if (period === 'today') return isId ? 'HARI INI' : 'TODAY';
    if (period === '7d') return isId ? '7 HARI' : '7 DAYS';
    if (period === '30d') return isId ? '30 HARI' : '30 DAYS';
    if (period === 'year') return isId ? 'TAHUN INI' : 'THIS YEAR';
    return isId ? 'KUSTOM' : 'CUSTOM';
  }, [period, isId]);

  const effectiveTransactions = useMemo(
    () => (uiState === 'empty' ? [] : transactions),
    [uiState, transactions],
  );

  const activeFilters = useMemo(
    () => ({
      searchQuery: debouncedSearch,
      typeFilter,
      period,
      customStartDate,
      customEndDate,
      paymentFilter,
    }),
    [
      debouncedSearch,
      typeFilter,
      period,
      customStartDate,
      customEndDate,
      paymentFilter,
    ],
  );

  const filteredTransactions = useMemo(
    () =>
      filterTransactions(
        effectiveTransactions,
        activeFilters,
        categoriesMap,
        referenceDate,
      ),
    [effectiveTransactions, activeFilters, categoriesMap, referenceDate],
  );

  const sortedTransactions = useMemo(
    () => sortTransactions(filteredTransactions, sortBy),
    [filteredTransactions, sortBy],
  );

  const kpis = useMemo(
    () =>
      calculateTransactionKpis(
        effectiveTransactions,
        activeFilters,
        categoriesMap,
        referenceDate,
      ),
    [effectiveTransactions, activeFilters, categoriesMap, referenceDate],
  );

  const totalPages = Math.max(1, Math.ceil(sortedTransactions.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedTransactions = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedTransactions.slice(start, start + pageSize);
  }, [sortedTransactions, safePage, pageSize]);

  const hasActiveFilters = Boolean(
    filterSearch.trim() ||
      typeFilter !== 'all' ||
      period !== 'month' ||
      paymentFilter !== 'all' ||
      sortBy !== 'newest',
  );

  const handleResetFilters = () => {
    setFilterSearch('');
    setDebouncedSearch('');
    setTypeFilter('all');
    setPeriod('month');
    setCustomStartDate(getWibDateKey(new Date()));
    setCustomEndDate(getWibDateKey(new Date()));
    setPaymentFilter('all');
    setSortBy('newest');
    setPage(1);
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'transactions') {
      setUiState('ready');
      return;
    }
    if (menuId === 'pos-entry') {
      navigate('/catat-transaksi');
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
    if (menuId === 'reports') {
      navigate('/laporan-keuangan');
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
    if (menuId === 'dashboard') {
      navigate('/dashboard');
      return;
    }
    navigate('/dashboard', { state: { openSection: menuId } });
  };

  const handleExportCsv = () => {
    try {
      const result = exportTransactionsCsv({
        transactions: sortedTransactions,
        categoriesMap,
        periodLabel: activePeriodMeta?.label || 'Bulan Ini',
        lang,
      });
      showToast(
        isId
          ? `Berhasil mengekspor ${result.exportedCount} transaksi ke ${result.filename}.`
          : `Exported ${result.exportedCount} transactions to ${result.filename}.`,
        'success',
      );
    } catch (err) {
      showToast(
        err?.message ||
          (isId
            ? 'Gagal mengekspor data transaksi.'
            : 'Failed to export transactions.'),
        'error',
      );
    }
  };

  const handleOpenReceipt = (trx) => {
    const catObj = categoriesMap[trx.category];
    const categoryLabel = catObj
      ? isId
        ? catObj.labelId
        : catObj.labelEn
      : isId
        ? trx.categoryBadgeId || trx.category
        : trx.categoryBadgeEn || trx.category;

    setReceiptModalState({
      data: trx,
      categoryLabel,
    });
  };

  const handleSaveEdit = async (trxId, payload) => {
    const res = await updateTransaction(
      trxId,
      payload,
      OUTLET_CASHIER_SESSION.cashierName,
    );
    setTransactions(res.transactions);
    setNotifications(getSharedNotifications());
    setLastSyncedAt(toWibIsoString());
    if (detailTransaction?.id === trxId) {
      setDetailTransaction(res.transaction);
    }
    showToast(
      isId
        ? `Perubahan pada ${trxId} berhasil disimpan.`
        : `Updates to ${trxId} saved successfully.`,
      'success',
    );
  };

  const handleConfirmVoid = async (trxId, reason) => {
    const res = await voidTransaction(
      trxId,
      reason,
      OUTLET_CASHIER_SESSION.cashierName,
    );
    setTransactions(res.transactions);
    setNotifications(getSharedNotifications());
    setLastSyncedAt(toWibIsoString());
    if (detailTransaction?.id === trxId) {
      setDetailTransaction(res.transaction);
    }
    showToast(
      isId
        ? `Transaksi ${trxId} berhasil dibatalkan (Void) dan dicatat di audit trail.`
        : `Transaction ${trxId} voided and logged in the audit trail.`,
      'success',
    );
  };

  const topbarTransactions = useMemo(
    () =>
      transactions.map((trx) => ({
        id: `#${trx.id}`,
        menu: trx.description,
        customer: trx.customerName || trx.paymentLabel,
        cashier: trx.cashierName || OUTLET_CASHIER_SESSION.cashierName,
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [transactions],
  );

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Gunakan filter Periode, Jenis Arus Kas, dan Metode Pembayaran untuk menelusuri mutasi kas gerai. Gunakan aksi Batalkan (Void) jika terjadi kesalahan input agar jejak audit tetap tersimpan tanpa menghapus catatan keuangan.'
        : 'Use the Period, Cash Flow Type, and Payment Method filters to audit store ledger entries. Use Void instead of hard deletion so financial audit trails remain intact.',
    },
    tax: {
      title: copy.footerTax,
      body: isId
        ? 'Ekspor CSV menyertakan seluruh transaksi sesuai filter aktif beserta pemisahan kategori pemasukan dan beban operasional untuk mempermudah rekap pajak UMKM bulanan.'
        : 'CSV exports include every transaction matching your active filters with clear income and operating expense categories for monthly SME tax filing.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Mode demo ini menyimpan seluruh catatan transaksi dan riwayat perubahan secara lokal di browser perangkat Anda (localStorage) hingga terhubung ke backend REST API.'
        : 'This demo mode stores transactions and audit history locally in your browser (localStorage) until connected to the backend REST API.',
    },
  };

  const lastSyncedTimeWib = formatWibTimeOnly(lastSyncedAt);

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="transactions"
      onSelectMenu={handleSidebarNavigation}
      onLogout={() => navigate('/login')}
      searchQuery={topbarSearch}
      setSearchQuery={setTopbarSearch}
      transactions={topbarTransactions}
      menus={INITIAL_TOP_MENUS}
      staff={BEST_STAFF}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications(markAllSharedNotificationsRead())
      }
      onMarkNotificationRead={(id) =>
        setNotifications(markSharedNotificationRead(id))
      }
      onInspectTransaction={(item) => {
        if (item?.rawTransaction) {
          setDetailTransaction(item.rawTransaction);
        }
      }}
      onOpenRecipeModal={() => navigate('/menu-inventaris')}
      onInspectStaff={() =>
        navigate('/dashboard', { state: { openSection: 'staff' } })
      }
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

          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
            {copy.pageTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={uiState === 'loading' || uiState === 'error'}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-50 dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4 text-slate-500 dark:text-slate-300" aria-hidden="true" />
            <span>{copy.exportCsvBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/catat-transaksi')}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>
              {isId ? 'Catat Transaksi' : 'Record Transaction'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content States */}
      {uiState === 'loading' && (
        <HistoryPageSkeleton
          label={
            isId ? 'Memuat riwayat transaksi' : 'Loading transaction history'
          }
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
            {copy.errorTitle}
          </h2>
          <button
            type="button"
            onClick={reloadLedger}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{copy.retryBtn}</span>
          </button>
        </section>
      )}

      {(uiState === 'ready' || uiState === 'empty') && (
        <div className="space-y-5">
          {uiState === 'empty' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                {isId
                  ? 'Mode Simulasi Kosong aktif untuk memverifikasi tampilan saat buku kas belum memiliki transaksi.'
                  : 'Empty Simulation Mode active to preview the ledger before transactions are created.'}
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

          {/* 4 Dynamic Financial KPI Cards */}
          <TransactionSummaryCards
            kpis={kpis}
            periodShortLabel={periodShortLabel}
            comparisonLabel={activePeriodMeta?.comparisonLabel || (isId ? 'periode lalu' : 'prior period')}
            lang={lang}
            copy={copy}
          />

          {/* Horizontal Filter Toolbar */}
          <TransactionFilterBar
            searchQuery={filterSearch}
            onChangeSearch={(value) => setFilterSearch(value)}
            typeFilter={typeFilter}
            onChangeTypeFilter={(next) => {
              setTypeFilter(next);
              setPage(1);
            }}
            period={period}
            onChangePeriod={(next) => {
              setPeriod(next);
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
            paymentFilter={paymentFilter}
            onChangePaymentFilter={(next) => {
              setPaymentFilter(next);
              setPage(1);
            }}
            sortBy={sortBy}
            onChangeSortBy={(next) => {
              setSortBy(next);
              setPage(1);
            }}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
            lang={lang}
            copy={copy}
          />

          {/* Main Transaction Ledger Table & Pagination */}
          <TransactionTable
            transactions={paginatedTransactions}
            allTransactionsCount={effectiveTransactions.length}
            totalEntries={sortedTransactions.length}
            page={safePage}
            pageSize={pageSize}
            totalPages={totalPages}
            onChangePage={(nextPage) =>
              setPage(Math.max(1, Math.min(totalPages, nextPage)))
            }
            onChangePageSize={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            categoriesMap={categoriesMap}
            permissions={OUTLET_CASHIER_SESSION.permissions}
            lastSyncedTimeWib={lastSyncedTimeWib}
            onViewDetail={(trx) => setDetailTransaction(trx)}
            onPrintReceipt={handleOpenReceipt}
            onEditTransaction={(trx) => setEditTransaction(trx)}
            onVoidTransaction={(trx) => setVoidModalTransaction(trx)}
            onClearFilters={handleResetFilters}
            onNavigateCreate={() => navigate('/catat-transaksi')}
            lang={lang}
            copy={copy}
          />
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

      {/* Detail Modal */}
      {detailTransaction && (
        <TransactionDetailModal
          transaction={detailTransaction}
          categoriesMap={categoriesMap}
          permissions={OUTLET_CASHIER_SESSION.permissions}
          onClose={() => setDetailTransaction(null)}
          onPrintReceipt={(trx) => {
            setDetailTransaction(null);
            handleOpenReceipt(trx);
          }}
          onEdit={(trx) => {
            setDetailTransaction(null);
            setEditTransaction(trx);
          }}
          onVoid={(trx) => {
            setDetailTransaction(null);
            setVoidModalTransaction(trx);
          }}
          lang={lang}
          copy={copy}
        />
      )}

      {/* Edit Modal */}
      {editTransaction && (
        <TransactionEditModal
          transaction={editTransaction}
          existingTransactions={transactions}
          onSaveEdit={handleSaveEdit}
          onClose={() => setEditTransaction(null)}
          lang={lang}
          copy={copy}
        />
      )}

      {/* Void / Cancel Modal */}
      {voidModalTransaction && (
        <TransactionVoidModal
          transaction={voidModalTransaction}
          onConfirmVoid={handleConfirmVoid}
          onClose={() => setVoidModalTransaction(null)}
          lang={lang}
          copy={copy}
        />
      )}

      {/* Receipt Preview & Print Modal */}
      {receiptModalState && (
        <ReceiptPreview
          receiptData={receiptModalState.data}
          isDraft={false}
          categoryLabel={receiptModalState.categoryLabel}
          onClose={() => setReceiptModalState(null)}
          lang={lang}
        />
      )}

      {/* Footer Topic Info Modal */}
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
