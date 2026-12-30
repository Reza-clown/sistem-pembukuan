import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  RefreshCw,
  Tag,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import ManageCategoriesModal from '../components/common/ManageCategoriesModal';
import { useAuth } from '../context/authStore';
import {
  forceRedirectToLogin,
  getFriendlyPageErrorMessage,
  isSessionExpiredError,
  retryWithSessionCheck,
} from '../utils/authSession';
import { useCustomers } from '../hooks/useCustomers';
import TransactionSummaryCards from '../components/transactions/TransactionSummaryCards';
import TransactionFilterBar from '../components/transactions/TransactionFilterBar';
import TransactionTable from '../components/transactions/TransactionTable';
import ReceiptPreview from '../components/transactions/ReceiptPreview';
import {
  TransactionDetailModal,
  TransactionEditModal,
  TransactionExportModal,
  TransactionVoidModal,
} from '../components/transactions/TransactionHistoryModals';
import {
  DASHBOARD_COPY,
  INITIAL_TOP_MENUS,
} from '../constants/dashboardData';
import {
  OUTLET_CASHIER_SESSION,
  TRANSACTION_CATEGORIES,
  TRANSACTION_HISTORY_COPY,
} from '../constants/transactionData';
import {
  fetchFilteredTransactionKpis,
  fetchFilteredTransactionsForExport,
  fetchPaginatedTransactions,
  getCachedPaginatedTransactions,
  getCustomCategories,
  getRecentTransactions,
  getSharedNotifications,
  invalidateTransactionPageCache,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
  updateTransaction,
  voidTransaction,
} from '../services/transactionService';
import { exportTransactionHistoryReport } from '../services/exportService';
import {
  calculateTransactionKpis,
  getPeriodDropdownOptions,
  ledgerKpisFromDashboard,
  resolvePeriodDisplayLabel,
} from '../utils/transactionFilters';
import { getWibDateKey } from '../utils/transactionValidation';
import {
  buildProductLookup,
  calculateTransactionProductProfit,
} from '../utils/inventoryCalculations';
import { DATA_SYNC_EVENT, dbState } from '../lib/workspaceSync';
import {
  fetchProducts,
  getProducts,
  PRODUCTS_UPDATED_EVENT,
} from '../services/productService';
import { supabase, translateErrorMessage } from '../lib/supabaseClient';
import { normalizeTransactionDiscount } from '../lib/supabaseMappers';
import {
  getCachedDashboardAnalytics,
  invalidateDashboardAnalyticsCache,
} from '../services/dashboardService';

function HistoryPageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="surface-card h-32 animate-pulse rounded-2xl p-5"
          >
            <div className="h-3 w-28 rounded bg-[var(--app-surface-secondary)]" />
            <div className="mt-4 h-7 w-40 rounded bg-[var(--app-surface-secondary)]" />
            <div className="mt-3 h-3.5 w-32 rounded bg-[var(--app-surface-secondary)]" />
          </div>
        ))}
      </div>

      <div className="surface-card h-[74px] animate-pulse rounded-2xl p-4" />

      <div className="surface-card rounded-2xl p-5">
        <div className="mb-4 h-6 w-52 animate-pulse rounded bg-[var(--app-surface-secondary)]" />
        <div className="space-y-3">
          {Array.from({ length: 7 }).map((_, idx) => (
            <div
              key={idx}
              className="h-12 animate-pulse rounded-xl bg-[var(--app-surface-secondary)]"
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
        className="fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3">
          <h3
            id="history-footer-info-title"
            className="text-base font-extrabold text-[var(--app-text-primary)]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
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

export default function RiwayatTransaksiPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const { userIdentity, session, permissions: authPermissions } = useAuth();
  const canCreateTx = authPermissions ? Boolean(authPermissions.create) : true;
  const canExportTx = authPermissions ? Boolean(authPermissions.export) : true;
  const txPermissions = useMemo(
    () => ({
      canCreateTransaction: canCreateTx,
      canExportTransactions: canExportTx,
      canEditTransaction: authPermissions ? Boolean(authPermissions.update) : false,
      canVoidTransaction: authPermissions ? Boolean(authPermissions.archive) : false,
    }),
    [authPermissions, canCreateTx, canExportTx],
  );
  const isId = lang === 'ID';
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const copy = TRANSACTION_HISTORY_COPY[lang] || TRANSACTION_HISTORY_COPY.ID;

  const [fetchStatus, setFetchStatus] = useState('ready');
  const [fetchErrorMessage, setFetchErrorMessage] = useState('');
  const [isRetryingSession, setIsRetryingSession] = useState(false);
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );
  const [transactions, setTransactions] = useState(() => {
    const cachedPage = getCachedPaginatedTransactions(
      { period: 'all', sortBy: 'newest' },
      1,
      7,
    );
    if (cachedPage?.rows?.length) return cachedPage.rows;
    return getRecentTransactions().slice(0, 7);
  });
  const [totalServerEntries, setTotalServerEntries] = useState(() => {
    const cachedPage = getCachedPaginatedTransactions(
      { period: 'all', sortBy: 'newest' },
      1,
      7,
    );
    if (cachedPage && Number.isFinite(cachedPage.totalCount)) {
      return cachedPage.totalCount;
    }
    const cachedDash = getCachedDashboardAnalytics('all')?.data?.kpi;
    if (cachedDash?.totalTrxCount != null) {
      return cachedDash.totalTrxCount;
    }
    return getRecentTransactions().length;
  });
  const [serverKpis, setServerKpis] = useState(() => {
    const cachedDash = getCachedDashboardAnalytics('all')?.data?.kpi;
    return cachedDash ? ledgerKpisFromDashboard(cachedDash) : null;
  });
  const [customCategories, setCustomCategories] = useState(() => getCustomCategories());
  const [referenceDate] = useState(() => new Date());

  // Filter, sort, and pagination state
  const [filterSearch, setFilterSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [period, setPeriod] = useState('all');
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
  const [refreshTick, setRefreshTick] = useState(0);

  // Modals & notifications state
  const [detailTransaction, setDetailTransaction] = useState(null);
  const [editTransaction, setEditTransaction] = useState(null);
  const [voidModalTransaction, setVoidModalTransaction] = useState(null);
  const [receiptModalState, setReceiptModalState] = useState(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);
  const [toastState, setToastState] = useState(null);

  const { customers } = useCustomers({
    enabled: true,
    channelKey: 'history-customers',
  });
  const customerMap = useMemo(() => {
    const map = {};
    for (const c of customers || []) {
      if (c?.id) map[c.id] = c;
    }
    return map;
  }, [customers]);

  const toastTimerRef = useRef(null);
  const pageReqIdRef = useRef(0);
  const realtimeDebounceRef = useRef(null);

  const showToast = useCallback((message, variant = 'success') => {
    setToastState({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, 4800);
  }, []);

  const activeFilters = useMemo(
    () => ({
      searchQuery: debouncedSearch,
      typeFilter,
      period,
      customStartDate,
      customEndDate,
      paymentFilter,
      sortBy,
    }),
    [
      debouncedSearch,
      typeFilter,
      period,
      customStartDate,
      customEndDate,
      paymentFilter,
      sortBy,
    ],
  );

  // Server-side paginated fetch + full-table RPC KPI aggregation across all active filters
  useEffect(() => {
    let active = true;
    const reqId = ++pageReqIdRef.current;

    Promise.all([
      fetchPaginatedTransactions({ ...activeFilters, page, pageSize }),
      fetchFilteredTransactionKpis(activeFilters).catch(() => null),
    ])
      .then(([pageRes, kpiRes]) => {
        if (!active || reqId !== pageReqIdRef.current) return;
        setTransactions(pageRes.rows || []);
        setTotalServerEntries(Number(pageRes.totalCount ?? pageRes.rows?.length ?? 0));
        if (kpiRes) {
          setServerKpis(kpiRes);
        }
        setFetchErrorMessage('');
        setFetchStatus((prev) => (prev === 'loading' || prev === 'error' ? 'ready' : prev));
      })
      .catch((err) => {
        if (!active || reqId !== pageReqIdRef.current) return;
        if (isSessionExpiredError(err)) {
          void forceRedirectToLogin('session_expired');
          return;
        }
        setFetchErrorMessage(
          getFriendlyPageErrorMessage(err, {
            lang: langRef.current,
            fallback:
              langRef.current === 'EN'
                ? 'Failed to load transaction history. Please try again.'
                : 'Gagal memuat riwayat transaksi. Silakan coba lagi.',
            context: 'Riwayat Transaksi',
          }),
        );
        setFetchStatus('error');
      });

    return () => {
      active = false;
    };
  }, [activeFilters, page, pageSize, refreshTick]);

  useEffect(() => {
    const syncLedger = (event) => {
      const scope = event?.detail?.scope;
      if (
        scope === 'transactions' ||
        scope === 'products' ||
        scope === 'inventory' ||
        scope === 'all' ||
        scope === 'reset'
      ) {
        invalidateTransactionPageCache();
        setNotifications(getSharedNotifications());
        setRefreshTick((v) => v + 1);
      }
    };
    const syncProducts = () => {
      invalidateTransactionPageCache();
      setRefreshTick((v) => v + 1);
    };
    window.addEventListener(DATA_SYNC_EVENT, syncLedger);
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);

    return () => {
      window.removeEventListener(DATA_SYNC_EVENT, syncLedger);
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (realtimeDebounceRef.current) clearTimeout(realtimeDebounceRef.current);
    };
  }, []);

  // Supabase Realtime sync for Riwayat Transaksi across tabs/devices
  useEffect(() => {
    const authUserId = userIdentity?.authUserId || session?.authUserId;
    if (!supabase || typeof supabase.channel !== 'function' || !authUserId) {
      return undefined;
    }

    const bumpRealtime = () => {
      if (realtimeDebounceRef.current) {
        window.clearTimeout(realtimeDebounceRef.current);
      }
      realtimeDebounceRef.current = window.setTimeout(() => {
        invalidateTransactionPageCache();
        invalidateDashboardAnalyticsCache();
        setNotifications(getSharedNotifications());
        setRefreshTick((v) => v + 1);
      }, 400);
    };

    const channel = supabase
      .channel('history-transactions-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        bumpRealtime,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'customers' },
        bumpRealtime,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu_items' },
        bumpRealtime,
      )
      .subscribe();

    return () => {
      if (realtimeDebounceRef.current) {
        window.clearTimeout(realtimeDebounceRef.current);
      }
      if (typeof supabase.removeChannel === 'function') {
        supabase.removeChannel(channel);
      }
    };
  }, [userIdentity?.authUserId, session?.authUserId]);

  // Debounce keyword search for API readiness without lagging keystrokes.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filterSearch);
      setPage(1);
    }, 180);
    return () => clearTimeout(timer);
  }, [filterSearch]);

  const reloadLedger = useCallback(async () => {
    await retryWithSessionCheck({
      setRetrying: setIsRetryingSession,
      lang,
      context: 'Riwayat Transaksi Retry',
      fallbackError: copy.errorTitle,
      onValid: async () => {
        invalidateTransactionPageCache();
        setFetchErrorMessage('');
        setFetchStatus('loading');
        const [pageRes, kpiRes] = await Promise.all([
          fetchPaginatedTransactions(
            { ...activeFilters, page, pageSize },
            { force: true },
          ),
          fetchFilteredTransactionKpis(activeFilters, { force: true }),
        ]);
        setTransactions(pageRes.rows || []);
        setTotalServerEntries(Number(pageRes.totalCount ?? 0));
        if (kpiRes) setServerKpis(kpiRes);
        setFetchStatus('ready');
      },
      onError: (friendlyMessage) => {
        setFetchErrorMessage(friendlyMessage);
        setFetchStatus('error');
      },
    });
  }, [activeFilters, page, pageSize, lang, copy.errorTitle]);

  const categoriesMap = useMemo(() => {
    const combined = [
      ...TRANSACTION_CATEGORIES.income,
      ...TRANSACTION_CATEGORIES.expense,
      ...(customCategories.income || []),
      ...(customCategories.expense || []),
    ];
    const map = {};
    for (const cat of combined) {
      map[cat.id] = cat;
    }
    return map;
  }, [customCategories]);

  const periodOptions = useMemo(
    () => getPeriodDropdownOptions(lang),
    [lang],
  );

  const activePeriodMeta = useMemo(
    () => periodOptions.find((opt) => opt.id === period) || periodOptions[0],
    [periodOptions, period],
  );

  const activePeriodLabel = useMemo(
    () =>
      resolvePeriodDisplayLabel({
        period,
        customStartDate,
        customEndDate,
        lang,
        referenceDate,
      }),
    [period, customStartDate, customEndDate, lang, referenceDate],
  );

  const periodShortLabel = useMemo(
    () => String(activePeriodLabel || '').toUpperCase(),
    [activePeriodLabel],
  );

  const cachedActivePage = getCachedPaginatedTransactions(
    activeFilters,
    page,
    pageSize,
  );
  const cachedRows = Array.isArray(cachedActivePage?.rows)
    ? cachedActivePage.rows
    : null;
  const effectiveTransactions = useMemo(
    () => cachedRows || transactions || [],
    [cachedRows, transactions],
  );

  const kpis = useMemo(() => {
    if (serverKpis) return serverKpis;
    const local = calculateTransactionKpis(
      effectiveTransactions,
      activeFilters,
      categoriesMap,
      referenceDate,
    );
    const activeRows = effectiveTransactions.filter((t) => t.status !== 'cancelled');
    const incomeCount = activeRows.filter((t) => t.type !== 'expense').length;
    const expenseCount = activeRows.filter((t) => t.type === 'expense').length;
    const voidCount = effectiveTransactions.length - activeRows.length;
    const productLookup = buildProductLookup(dbState.products || []);
    let productProfit = 0;
    let hppTotal = 0;
    for (const row of activeRows) {
      const calc = calculateTransactionProductProfit(row, productLookup);
      productProfit += calc.profit;
      hppTotal += calc.hppTotal;
    }
    return {
      ...local,
      totalRows: effectiveTransactions.length,
      activeCount: activeRows.length,
      voidCount,
      incomeCount,
      expenseCount,
      productProfit: Math.round(productProfit),
      hppTotal: Math.round(hppTotal),
      productProfitMarginPct:
        local.incomeTotal > 0
          ? Math.round((productProfit / local.incomeTotal) * 1000) / 10
          : 0,
      avgIncome: incomeCount > 0 ? Math.round(local.incomeTotal / incomeCount) : 0,
      expenseRatioPct:
        local.incomeTotal > 0
          ? Math.round((local.expenseTotal / local.incomeTotal) * 1000) / 10
          : 0,
    };
  }, [
    serverKpis,
    effectiveTransactions,
    activeFilters,
    categoriesMap,
    referenceDate,
  ]);

  const effectiveTotalEntries = Number(
    cachedActivePage?.totalCount ?? totalServerEntries,
  );
  const totalPages = Math.max(1, Math.ceil(effectiveTotalEntries / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTransactions = effectiveTransactions;

  const hasActiveFilters = Boolean(
    filterSearch.trim() ||
      typeFilter !== 'all' ||
      period !== 'all' ||
      paymentFilter !== 'all' ||
      sortBy !== 'newest',
  );

  const handleResetFilters = () => {
    setFilterSearch('');
    setDebouncedSearch('');
    setTypeFilter('all');
    setPeriod('all');
    setCustomStartDate(getWibDateKey(new Date()));
    setCustomEndDate(getWibDateKey(new Date()));
    setPaymentFilter('all');
    setSortBy('newest');
    setPage(1);
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'transactions') {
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
    if (menuId === 'customers') {
      navigate('/pelanggan');
      return;
    }
    if (menuId === 'reports') {
      navigate('/laporan-keuangan');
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

  const handleRunExport = async ({
    format,
    period: exportPeriod,
    customStartDate: exportStart,
    customEndDate: exportEnd,
    periodLabel: exportPeriodLabel,
    typeFilter: exportType = 'all',
    paymentFilter: exportPayment,
  }) => {
    try {
      const [exportRows, freshProducts] = await Promise.all([
        fetchFilteredTransactionsForExport({
          period: exportPeriod,
          customStartDate: exportStart,
          customEndDate: exportEnd,
          typeFilter: exportType,
          paymentFilter: exportPayment,
          searchQuery: debouncedSearch,
          sortBy,
          completedOnly: true,
        }),
        fetchProducts().catch(() => null),
      ]);

      const resolvedProducts =
        Array.isArray(freshProducts) && freshProducts.length > 0
          ? freshProducts
          : getProducts();

      const result = await exportTransactionHistoryReport({
        format,
        outletName: userIdentity?.outletName || OUTLET_CASHIER_SESSION.outletName,
        periodCode: exportPeriod,
        periodLabel: exportPeriodLabel,
        categoryType: exportType,
        paymentFilter: exportPayment,
        transactions: exportRows || [],
        customerMap: customerMap || {},
        products: resolvedProducts || [],
        permissions: txPermissions,
        lang,
      });

      setIsExportModalOpen(false);
      showToast(
        isId
          ? `Berhasil mengekspor ${result.exportedCount} transaksi ke ${result.filename}.`
          : `Exported ${result.exportedCount} transactions to ${result.filename}.`,
        'success',
      );
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('[Export Error]', err);
      }
      const msg = translateErrorMessage(err, {
        fallback: 'Gagal mengekspor data transaksi.',
        context: 'Transaction History Export',
      });
      showToast(msg, 'error');
      throw err instanceof Error ? err : new Error(msg);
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

    const discountInfo = normalizeTransactionDiscount(trx);

    setReceiptModalState({
      data: {
        ...trx,
        subtotalAmount: discountInfo.subtotal,
        subtotal: discountInfo.subtotal,
        discountAmount: discountInfo.discountAmount,
        discountLabel: discountInfo.discountLabel || '',
        totalAmount: discountInfo.finalAmount,
        amount: discountInfo.finalAmount,
      },
      categoryLabel,
    });
  };

  const handleSaveEdit = async (trxId, payload) => {
    const res = await updateTransaction(
      trxId,
      payload,
      OUTLET_CASHIER_SESSION.cashierName,
    );
    invalidateTransactionPageCache();
    invalidateDashboardAnalyticsCache();
    setRefreshTick((v) => v + 1);
    setNotifications(getSharedNotifications());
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
    invalidateTransactionPageCache();
    invalidateDashboardAnalyticsCache();
    setRefreshTick((v) => v + 1);
    setNotifications(getSharedNotifications());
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
      (transactions || []).map((trx) => ({
        id: `#${trx?.id ?? ''}`,
        menu: trx?.description || '-',
        customer: trx?.customerName || trx?.paymentLabel || '-',
        cashier: trx?.cashierName || OUTLET_CASHIER_SESSION.cashierName,
        amount: Number(trx?.amount) || 0,
        rawTransaction: trx,
      })),
    [transactions],
  );

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Gunakan filter Periode, Jenis Transaksi, dan Metode Pembayaran untuk menelusuri catatan transaksi toko. Gunakan aksi Batalkan (Void) jika terjadi kesalahan input agar jejak audit tetap tersimpan.'
        : 'Use the Period, Transaction Type, and Payment Method filters to review store records. Use Void instead of hard deletion so audit trails remain intact.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Seluruh catatan transaksi dan riwayat perubahannya tersinkronisasi aman ke pembukuan toko secara waktu nyata.'
        : 'All transaction records and audit history sync securely to the store ledger in real time.',
    },
  };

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
      onInspectStaff={() =>
        navigate('/dashboard', { state: { openSection: 'staff' } })
      }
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
                className="h-4 w-4 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 shrink-0"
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
          {copy.pageSubtitle ? (
            <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
              {copy.pageSubtitle}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canEditTx && (
            <button
              type="button"
              onClick={() => setCategoryManagerOpen(true)}
              disabled={fetchStatus === 'loading' || fetchStatus === 'error'}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
            >
              <Tag className="h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
              <span>{isId ? 'Kelola Kategori' : 'Manage Categories'}</span>
            </button>
          )}

          {canExportTx && (
            <button
              type="button"
              onClick={() => setIsExportModalOpen(true)}
              disabled={fetchStatus === 'loading' || fetchStatus === 'error'}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
              <span>{copy.exportCsvBtn}</span>
            </button>
          )}

          {canCreateTx && (
            <button
              type="button"
              onClick={() => navigate('/catat-transaksi')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>
                {isId ? 'Catat Transaksi' : 'Record Transaction'}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content States */}
      {fetchStatus === 'loading' && (
        <HistoryPageSkeleton
          label={
            isId ? 'Memuat riwayat transaksi' : 'Loading transaction history'
          }
        />
      )}

      {fetchStatus === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-card-bg)] px-6 py-16 text-center shadow-xs"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="max-w-md text-base font-bold text-[var(--app-text-primary)]">
            {copy.errorTitle}
          </h2>
          {fetchErrorMessage && (
            <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
              {fetchErrorMessage}
            </p>
          )}
          <button
            type="button"
            disabled={isRetryingSession}
            onClick={reloadLedger}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-70"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRetryingSession ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {isRetryingSession
                ? isId
                  ? 'Memeriksa sesi...'
                  : 'Checking session...'
                : copy.retryBtn}
            </span>
          </button>
        </section>
      )}

      {fetchStatus === 'ready' && (
        <div className="space-y-5">
          {/* 3 Dynamic KPI Cards (Seragam dengan Laporan Keuangan) */}
          <TransactionSummaryCards
            kpis={kpis}
            periodShortLabel={periodShortLabel}
            periodLabel={activePeriodLabel}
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
            allTransactionsCount={effectiveTotalEntries}
            totalEntries={effectiveTotalEntries}
            activeEntriesCount={kpis.activeCount ?? effectiveTotalEntries}
            voidEntriesCount={kpis.voidCount ?? 0}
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
            customerMap={customerMap}
            permissions={txPermissions}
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
      <footer className="mt-10 flex flex-col gap-3 border-t border-[var(--app-divider)] pt-5 text-xs text-[var(--app-text-muted)] sm:flex-row sm:items-center sm:justify-between">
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

      {/* Detail Modal */}
      {detailTransaction && (
        <TransactionDetailModal
          transaction={detailTransaction}
          categoriesMap={categoriesMap}
          customerMap={customerMap}
          permissions={txPermissions}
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

      {/* Export Data Modal (PDF / Excel / CSV) */}
      {isExportModalOpen && (
        <TransactionExportModal
          initialPeriod={period}
          initialCustomStartDate={customStartDate}
          initialCustomEndDate={customEndDate}
          initialPaymentFilter={paymentFilter}
          initialSearchQuery={debouncedSearch}
          realtimeVersion={refreshTick}
          canExport={canExportTx}
          onRunExport={handleRunExport}
          onClose={() => setIsExportModalOpen(false)}
          lang={lang}
        />
      )}

      <ManageCategoriesModal
        isOpen={categoryManagerOpen}
        onClose={() => setCategoryManagerOpen(false)}
        initialDomain="transaction"
        initialGroup={typeFilter === 'income' ? 'income' : 'expense'}
        onCategoriesChanged={() => setCustomCategories(getCustomCategories())}
        lang={lang}
      />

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
