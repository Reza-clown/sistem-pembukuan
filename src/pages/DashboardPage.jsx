import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FolderOpen,
  ReceiptText,
  RefreshCw,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import KpiCard from '../components/ui/KpiCard';
import SalesChart from '../components/dashboard/SalesChart';
import TopSellingMenu from '../components/dashboard/TopSellingMenu';
import SmartSummary from '../components/dashboard/SmartSummary';
import DemandForecast from '../components/dashboard/DemandForecast';
import SentimentChecker from '../components/dashboard/SentimentChecker';
import RecentTransactions from '../components/dashboard/RecentTransactions';
import {
  RecipeModal,
  RecordSaleModal,
  TransactionDetailModal,
} from '../components/dashboard/DashboardModals';
import {
  DASHBOARD_COPY,
  MODULE_CONTEXT_INFO,
  PERIOD_OPTIONS,
  getDefaultChartModeForPeriod,
} from '../constants/dashboardData';
import {
  buildKpiCardsForExport,
  exportDashboardCsv,
  fetchDashboardAnalytics,
  fetchLatestDashboardTransactions,
  formatCompactRupiah,
  formatRupiah as formatRpcRupiah,
  getCachedDashboardAnalytics,
  getDashboardSnapshot,
  invalidateDashboardAnalyticsCache,
} from '../services/dashboardService';
import { supabase } from '../lib/supabaseClient';
import {
  confirmTransactionPaid,
  createTransaction,
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
  voidTransaction,
} from '../services/transactionService';
import { useAuth } from '../context/authStore';
import { getActiveActorName } from '../utils/userIdentity';
import { DATA_SYNC_EVENT } from '../lib/workspaceSync';
import {
  fetchOutletSettings,
  getOutletSettings,
  OUTLET_SETTINGS_UPDATED_EVENT,
} from '../services/outletSettingsService';
import { getProducts, PRODUCTS_UPDATED_EVENT } from '../services/productService';
import { formatRupiah } from '../utils/currency';
import { formatWibTimeOnly } from '../utils/transactionValidation';

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat data dashboard" className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="surface-card h-36 animate-pulse rounded-2xl p-6"
          />
        ))}
      </div>

      <div className="surface-card h-[340px] animate-pulse rounded-2xl p-6" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="surface-card h-32 animate-pulse rounded-2xl p-5"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="surface-card h-[320px] animate-pulse rounded-2xl p-6 lg:col-span-8" />
        <div className="surface-card h-[320px] animate-pulse rounded-2xl p-6 lg:col-span-4" />
      </div>
    </div>
  );
}

function findCatalogProductForItem(
  catalogProducts,
  { productId, menuLabel },
) {
  if (productId) {
    const byId = catalogProducts.find((p) => p.id === productId);
    if (byId) return byId;
  }
  if (menuLabel) {
    const normalizedMenu = String(menuLabel).trim().toLowerCase();
    return (
      catalogProducts.find((p) =>
        normalizedMenu.startsWith(String(p.name || '').trim().toLowerCase()),
      ) || null
    );
  }
  return null;
}

function buildSyncedTopMenus(baseMenus = [], catalogProducts = getProducts()) {
  const sourceList = Array.isArray(baseMenus) && baseMenus.length > 0 ? baseMenus : [];
  if (sourceList.length === 0) {
    return (Array.isArray(catalogProducts) ? catalogProducts : [])
      .filter((p) => p.isActive !== false)
      .slice(0, 6)
      .map((matched, idx) => ({
        id: matched.id,
        rank: idx + 1,
        name: matched.name,
        soldDisplay: String(Number(matched.monthlySold) || 0),
        soldCount: Number(matched.monthlySold) || 0,
        price: Number(matched.sellingPrice) || 0,
        hpp: Number(matched.hpp) || 0,
        catalogProduct: matched,
      }));
  }
  return sourceList.map((item) => {
    const matched = findCatalogProductForItem(catalogProducts, {
      productId: item.id,
      menuLabel: item.name,
    });
    if (!matched) return item;
    return {
      ...item,
      catalogProduct: matched,
    };
  });
}

function buildSyncedDashboardTransactions(catalogProducts = getProducts()) {
  return getRecentTransactions()
    .filter((trx) => !trx.isDemoSeed)
    .map((trx) => {
      const linkedProduct = findCatalogProductForItem(catalogProducts, {
        productId: trx.menuItems?.[0]?.productId,
        menuLabel: trx.description,
      });
      const docNumber =
        trx.invoiceNumber || trx.transactionCode || trx.receiptNumber || trx.id;
      return {
        id: docNumber,
        rawId: trx.id,
        type: trx.type,
        menu: trx.description || 'Transaksi Toko',
        customer: trx.customerName || trx.paymentLabel || 'Pelanggan Toko',
        time: formatWibTimeOnly(trx.transactionDate || trx.createdAt),
        status: trx.status || 'completed',
        amount: trx.amount,
        paymentMethod: trx.paymentLabel || trx.paymentMethod || 'Tunai Kasir',
        cashier: trx.cashierName || getActiveActorName(),
        channel:
          trx.type === 'expense'
            ? `Beban Toko (${trx.categoryBadgeId || 'Operasional'})`
            : trx.channel || 'Kasir POS',
        product: linkedProduct,
      };
    });
}

export default function DashboardPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { userIdentity, session, permissions: authPermissions } = useAuth();
  const canCreateTx = authPermissions ? Boolean(authPermissions.create) : true;
  const canExportReport = authPermissions ? Boolean(authPermissions.export) : true;
  const baseCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const [liveSettings, setLiveSettings] = useState(() => getOutletSettings());

  const copy = useMemo(() => {
    const activeName =
      userIdentity?.name ||
      session?.name ||
      (lang === 'ID' ? 'Pengguna' : 'User');
    return {
      ...baseCopy,
      greeting: lang === 'ID' ? `Halo, ${activeName}` : `Hello, ${activeName}`,
    };
  }, [baseCopy, lang, userIdentity, session]);

  const [activeMenu, setActiveMenu] = useState(
    () => location.state?.openSection || 'dashboard',
  );
  const [period, setPeriod] = useState('year_2026');
  const [chartRange, setChartRange] = useState(() =>
    getDefaultChartModeForPeriod('year_2026'),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [uiState, setUiState] = useState('ready');

  const initialChartRange = getDefaultChartModeForPeriod('year_2026');
  const initialCachedAnalytics = getCachedDashboardAnalytics('year_2026', initialChartRange);
  const [analyticsState, setAnalyticsState] = useState(() => ({
    key: `year_2026::${initialChartRange}`,
    data: initialCachedAnalytics?.data || null,
  }));

  const [menus, setMenus] = useState(() =>
    buildSyncedTopMenus([], getProducts()),
  );
  const [transactions, setTransactions] = useState(() =>
    buildSyncedDashboardTransactions(getProducts()),
  );
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );

  const [recipeModalMenuId, setRecipeModalMenuId] = useState(() =>
    location.state?.openSection === 'inventory'
      ? getProducts()[0]?.id || null
      : null,
  );
  const [activeTransaction, setActiveTransaction] = useState(null);
  const [recordSaleOpen, setRecordSaleOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [dbErrorMsg, setDbErrorMsg] = useState('');
  const [referenceDate] = useState(() => new Date());

  const toastTimerRef = useRef(null);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef(null);
  const realtimeDebounceRef = useRef(null);
  const [forecastRefreshKey, setForecastRefreshKey] = useState(0);
  const hasRefreshedRecentRef = useRef(false);
  const activeFilterRef = useRef({ period, chartRange });

  useEffect(() => {
    activeFilterRef.current = { period, chartRange };
  }, [period, chartRange]);

  const actorName = getActiveActorName();

  const currentAnalyticsKey = `${period}::${chartRange}`;
  const liveCachedAnalytics = getCachedDashboardAnalytics(period, chartRange);
  const analytics =
    analyticsState.key === currentAnalyticsKey && analyticsState.data
      ? analyticsState.data
      : liveCachedAnalytics?.data || null;
  const isAnalyticsLoading = !analytics;

  const showToast = (message) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 3800);
  };

  const runAnalyticsQuery = useCallback(
    async ({
      targetPeriod,
      targetChartMode,
      force = false,
      silent = false,
      refreshRecent = false,
    }) => {
      const requestId = ++requestIdRef.current;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const [data] = await Promise.all([
          fetchDashboardAnalytics({
            period: targetPeriod,
            chartMode: targetChartMode,
            force,
            signal: controller.signal,
          }),
          refreshRecent ? fetchLatestDashboardTransactions(10) : Promise.resolve(null),
        ]);

        if (requestId !== requestIdRef.current || controller.signal.aborted) {
          return;
        }

        if (refreshRecent) {
          setTransactions(buildSyncedDashboardTransactions(getProducts()));
        }
        setAnalyticsState({
          key: `${targetPeriod}::${targetChartMode}`,
          data,
        });
        setDbErrorMsg('');
        setUiState((prev) => (prev === 'error' ? 'ready' : prev));
      } catch (err) {
        if (
          err?.name === 'AbortError' ||
          controller.signal.aborted ||
          requestId !== requestIdRef.current
        ) {
          return;
        }
        if (!silent) {
          setDbErrorMsg(err?.message || copy.errorSub);
          setUiState('error');
        }
      }
    },
    [copy.errorSub],
  );

  // Fetch aggregated PostgreSQL analytics with SWR caching & race-condition protection
  useEffect(() => {
    const cached = getCachedDashboardAnalytics(period, chartRange);
    const shouldRefreshRecent = !hasRefreshedRecentRef.current;
    if (cached?.isFresh && !shouldRefreshRecent) {
      return undefined;
    }
    hasRefreshedRecentRef.current = true;

    let cancelled = false;
    const executeFetch = async () => {
      if (cancelled) return;
      await runAnalyticsQuery({
        targetPeriod: period,
        targetChartMode: chartRange,
        force: Boolean(cached?.isStale),
        silent: Boolean(cached),
        refreshRecent: true,
      });
    };
    void executeFetch();

    return () => {
      cancelled = true;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [period, chartRange, runAnalyticsQuery]);

  const scheduleRealtimeAnalyticsRefresh = useCallback(
    (delayMs = 650) => {
      if (realtimeDebounceRef.current) {
        clearTimeout(realtimeDebounceRef.current);
      }
      realtimeDebounceRef.current = setTimeout(() => {
        invalidateDashboardAnalyticsCache();
        setForecastRefreshKey((n) => n + 1);
        const { period: currentPeriod, chartRange: currentMode } =
          activeFilterRef.current;
        void runAnalyticsQuery({
          targetPeriod: currentPeriod,
          targetChartMode: currentMode,
          force: true,
          silent: true,
          refreshRecent: true,
        });
      }, delayMs);
    },
    [runAnalyticsQuery],
  );

  useEffect(() => {
    const syncCatalogMedia = (event) => {
      const nextCatalog = Array.isArray(event?.detail)
        ? event.detail
        : getProducts();
      setMenus((prev) => buildSyncedTopMenus(prev, nextCatalog));
      setTransactions(buildSyncedDashboardTransactions(nextCatalog));
    };
    const syncSettings = (event) => {
      setLiveSettings(event?.detail || getOutletSettings());
    };
    const syncWorkspace = (event) => {
      const scope = event?.detail?.scope;
      const nextCatalog = getProducts();
      const latestTopMenus = getDashboardSnapshot({
        period: activeFilterRef.current.period,
        chartRange: activeFilterRef.current.chartRange,
      }).topMenus;
      setMenus(buildSyncedTopMenus(latestTopMenus || [], nextCatalog));
      setTransactions(buildSyncedDashboardTransactions(nextCatalog));
      setLiveSettings(getOutletSettings());
      setNotifications(getSharedNotifications());

      if (
        scope === 'transactions' ||
        scope === 'inventory' ||
        scope === 'inventoryItems' ||
        scope === 'products' ||
        scope === 'stockMovements' ||
        scope === 'recipes'
      ) {
        scheduleRealtimeAnalyticsRefresh(250);
      }
    };
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncCatalogMedia);
    window.addEventListener(OUTLET_SETTINGS_UPDATED_EVENT, syncSettings);
    window.addEventListener(DATA_SYNC_EVENT, syncWorkspace);

    let active = true;
    void fetchOutletSettings()
      .then((fresh) => {
        if (active && fresh) {
          setLiveSettings(fresh);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncCatalogMedia);
      window.removeEventListener(OUTLET_SETTINGS_UPDATED_EVENT, syncSettings);
      window.removeEventListener(DATA_SYNC_EVENT, syncWorkspace);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (realtimeDebounceRef.current) clearTimeout(realtimeDebounceRef.current);
    };
  }, [scheduleRealtimeAnalyticsRefresh]);

  // Debounced Supabase Realtime listener on transactions table
  useEffect(() => {
    const authUserId = userIdentity?.authUserId || session?.authUserId;
    if (!supabase || !authUserId) return undefined;

    const channel = supabase
      .channel('dashboard-transactions-sync')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
        },
        () => {
          scheduleRealtimeAnalyticsRefresh(650);
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'inventory_items',
        },
        () => {
          scheduleRealtimeAnalyticsRefresh(650);
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'menu_items',
        },
        () => {
          scheduleRealtimeAnalyticsRefresh(650);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userIdentity?.authUserId, session?.authUserId, scheduleRealtimeAnalyticsRefresh]);

  const syncedMenus = useMemo(() => {
    const productSales = analytics?.highlights?.productSales;
    if (!Array.isArray(productSales) || productSales.length === 0) {
      return menus;
    }
    const salesById = new Map();
    const salesByName = new Map();
    productSales.forEach((ps) => {
      if (ps.id) salesById.set(ps.id, ps);
      if (ps.name) salesByName.set(String(ps.name).trim().toLowerCase(), ps);
    });
    return menus.map((item) => {
      const matched =
        (item.id && salesById.get(item.id)) ||
        (item.name && salesByName.get(String(item.name).trim().toLowerCase()));
      if (!matched) return item;
      const qty = Number(matched.totalQty) || 0;
      return {
        ...item,
        soldCount: qty,
        soldDisplay: String(qty),
        trxCount: Number(matched.trxCount) || 0,
        totalRevenue: Number(matched.totalRevenue) || 0,
      };
    });
  }, [menus, analytics]);

  const chartSeries = useMemo(() => {
    const pts = Array.isArray(analytics?.chart?.points)
      ? analytics.chart.points
      : [];
    return {
      points: pts,
      totalIncome: analytics?.chart?.totalIncome ?? 0,
      totalProfit: analytics?.chart?.totalProfit ?? 0,
    };
  }, [analytics]);

  const ownerKpiSummary = useMemo(() => {
    const k = analytics?.kpi;
    const revenueVal = Number(k?.totalIncome || 0);
    const totalExpenses = Number(k?.totalExpense || 0);
    const netProfit = Number(k?.netProfit || 0);
    const marginVal = Number(k?.marginPercent || 0);
    const incomeTrxCount = Number(k?.incomeTrxCount || 0);
    const expenseTrxCount = Number(k?.expenseTrxCount || 0);
    const totalTransactionsCount = Number(k?.totalTrxCount || 0);

    const expenseRatioNum =
      revenueVal > 0 ? Math.round((totalExpenses / revenueVal) * 1000) / 10 : 0;
    const expenseRatioPct = expenseRatioNum.toFixed(1);
    const marginPercentText = `${marginVal.toFixed(1).replace('.', lang === 'ID' ? ',' : '.')}%`;

    const revDeltaRaw = k?.previous?.incomeChangePercent;
    const hasRevDelta =
      k?.previous != null &&
      revDeltaRaw !== null &&
      revDeltaRaw !== undefined &&
      Number.isFinite(Number(revDeltaRaw));
    const revDeltaText = hasRevDelta
      ? `${Number(revDeltaRaw) > 0 ? '+' : ''}${String(Number(revDeltaRaw).toFixed(1)).replace('.', lang === 'ID' ? ',' : '.')}%`
      : null;

    const trxDeltaRaw = k?.previous?.trxChangePercent;
    const hasPrevComparison = k?.previous != null && trxDeltaRaw != null;
    const trxDeltaText = hasPrevComparison
      ? `${trxDeltaRaw > 0 ? '+' : ''}${String(trxDeltaRaw).replace('.', lang === 'ID' ? ',' : '.')}%`
      : null;
    const trxDeltaPositive = hasPrevComparison ? trxDeltaRaw >= 0 : true;

    // Factual average revenue per period unit (replaces unrealistic static daily target)
    const activeChartBuckets = Array.isArray(analytics?.chart?.points)
      ? analytics.chart.points.filter((pt) => Number(pt?.income || 0) > 0).length
      : 0;
    let revenueAverageLabel = '';
    if (period === 'today') {
      const avgOrder =
        incomeTrxCount > 0 ? Math.round(revenueVal / incomeTrxCount) : 0;
      revenueAverageLabel =
        lang === 'ID'
          ? `Rata-rata ${formatRupiah(avgOrder)}/nota`
          : `Avg ${formatRupiah(avgOrder)}/order`;
    } else if (
      period === '7d' ||
      period === '30d' ||
      period === 'month' ||
      period === 'last_month'
    ) {
      const dayDivisor =
        period === '7d'
          ? 7
          : period === '30d'
            ? 30
            : period === 'month'
              ? Math.max(1, referenceDate.getDate())
              : Math.max(
                  1,
                  new Date(
                    referenceDate.getFullYear(),
                    referenceDate.getMonth(),
                    0,
                  ).getDate(),
                );
      const avgDaily = Math.round(revenueVal / dayDivisor);
      revenueAverageLabel =
        lang === 'ID'
          ? `Rata-rata ${formatRupiah(avgDaily)}/hr`
          : `Avg ${formatRupiah(avgDaily)}/day`;
    } else {
      const monthDivisor = Math.max(1, activeChartBuckets || 12);
      const avgMonthly = Math.round(revenueVal / monthDivisor);
      revenueAverageLabel =
        lang === 'ID'
          ? `Rata-rata ${formatRupiah(avgMonthly)}/bln`
          : `Avg ${formatRupiah(avgMonthly)}/mo`;
    }

    const monthlyRevenueTarget = Math.max(
      0,
      Number(
        liveSettings?.monthlyRevenueTarget ??
          liveSettings?.dailyRevenueTarget ??
          liveSettings?.bookkeeping?.monthlyRevenueTarget ??
          liveSettings?.bookkeeping?.dailyRevenueTarget ??
          0,
      ) || 0,
    );
    const netMarginTargetPct = Math.max(
      1,
      Math.min(
        100,
        Number(
          liveSettings?.netMarginTarget ??
            liveSettings?.bookkeeping?.netMarginTargetPct ??
            32,
        ) || 32,
      ),
    );

    // Period-aware target label synced from Store Settings -> Target Usaha
    let revenueTargetFooter = revenueAverageLabel;
    if (monthlyRevenueTarget > 0) {
      if (period === 'month' || period === 'last_month' || period === '30d') {
        revenueTargetFooter =
          lang === 'ID'
            ? `Target ${formatRupiah(monthlyRevenueTarget)}/bln`
            : `Target ${formatRupiah(monthlyRevenueTarget)}/mo`;
      } else if (
        period === 'year_2026' ||
        period === 'year_2025' ||
        period === 'year'
      ) {
        const annualTarget = monthlyRevenueTarget * 12;
        revenueTargetFooter =
          lang === 'ID'
            ? `Target ${formatRupiah(annualTarget)}/thn`
            : `Target ${formatRupiah(annualTarget)}/yr`;
      } else if (period === 'all') {
        revenueTargetFooter =
          lang === 'ID'
            ? `Target ${formatRupiah(monthlyRevenueTarget)}/bln`
            : `Target ${formatRupiah(monthlyRevenueTarget)}/mo`;
      }
    }

    return {
      revenueVal,
      totalExpenses,
      netProfit,
      marginVal,
      incomeTrxCount,
      expenseTrxCount,
      totalTransactionsCount,
      expenseRatioNum,
      expenseRatioPct:
        lang === 'ID' ? expenseRatioPct.replace('.', ',') : expenseRatioPct,
      marginPercentText,
      hasRevDelta,
      revDeltaText,
      revDeltaPositive: hasRevDelta ? Number(revDeltaRaw) >= 0 : true,
      revenueAverageLabel,
      revenueTargetFooter,
      trxDeltaText,
      trxDeltaPositive,
      hasPrevComparison,
      expenseBadgeCompact:
        totalExpenses > 0
          ? `${lang === 'ID' ? 'Beban' : 'Exp'} ${formatCompactRupiah(totalExpenses)}`
          : '-',
      monthlyRevenueTarget,
      netMarginTargetPct,
    };
  }, [analytics, lang, liveSettings, period, referenceDate]);

  const filteredTransactions = useMemo(() => {
    const combinedQuery = searchQuery.trim().toLowerCase();
    if (!combinedQuery) return transactions;

    return transactions.filter(
      (trx) =>
        String(trx.id || '').toLowerCase().includes(combinedQuery) ||
        String(trx.menu || '').toLowerCase().includes(combinedQuery) ||
        String(trx.customer || '').toLowerCase().includes(combinedQuery) ||
        String(trx.cashier || '').toLowerCase().includes(combinedQuery),
    );
  }, [transactions, searchQuery]);

  const handleChangePeriod = useCallback((nextPeriod) => {
    const nextChartMode = getDefaultChartModeForPeriod(nextPeriod);
    setPeriod(nextPeriod);
    setChartRange(nextChartMode);
  }, []);

  const handleSelectSidebarMenu = (menuId) => {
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
    setActiveMenu(menuId);
    if (menuId === 'dashboard') {
      setUiState('ready');
    }
  };

  const handleDownloadReport = () => {
    const periodObj =
      PERIOD_OPTIONS.find((item) => item.id === period) ||
      PERIOD_OPTIONS.find((item) => item.id === 'year_2026') ||
      PERIOD_OPTIONS[0];
    const periodLabel = lang === 'ID' ? periodObj.labelId : periodObj.labelEn;

    exportDashboardCsv({
      periodLabel,
      lang,
      kpis: buildKpiCardsForExport(analytics, lang),
      chartPoints: chartSeries.points,
      topMenus: syncedMenus,
      transactions: filteredTransactions,
    });

    showToast(
      lang === 'ID'
        ? `Laporan CSV (${periodLabel}) berhasil diunduh.`
        : `CSV report (${periodLabel}) downloaded.`,
    );
  };

  const handleAddSale = async (saleData) => {
    try {
      const productCategory = saleData.product?.name
        ? `Penjualan ${saleData.product.name}`
        : 'Penjualan Brownies';
      const payStr = String(saleData.paymentMethod || '');
      const isShopee = payStr === 'ShopeePay/Transfer Shopee';
      const isMandiri = payStr === 'Transfer Mandiri';
      const isTransfer = payStr === 'non_cash' || payStr.startsWith('Transfer');
      const qty = Math.max(1, Number(saleData.quantity) || 1);
      const unitPrice = Number(saleData.unitPrice) || Math.round(Number(saleData.amount) / qty);
      const res = await createTransaction({
        type: 'income',
        category: productCategory,
        menuItemId: saleData.product?.id || null,
        productName: saleData.product?.name || null,
        qty,
        unitPrice,
        discountAmount: 0,
        channel: saleData.channel || 'Toko Fisik',
        amount: saleData.amount,
        paymentMethod: isShopee ? 'ShopeePay/Transfer Shopee' : isTransfer ? 'Transfer' : 'Tunai',
        paymentAccountId: isTransfer ? (isMandiri ? 'ACC-MDR-4410' : 'ACC-BCA-8821') : null,
        description: saleData.menu,
        customerName: saleData.customer,
        menuItems: saleData.product
          ? [
              {
                productId: saleData.product.id,
                productName: saleData.product.name,
                quantity: qty,
                unitPrice,
              },
            ]
          : [],
      });
      setTransactions(buildSyncedDashboardTransactions(getProducts()));
      setNotifications(getSharedNotifications());
      invalidateDashboardAnalyticsCache();
      void runAnalyticsQuery({
        targetPeriod: period,
        targetChartMode: chartRange,
        force: true,
        silent: true,
      });
      setUiState('ready');
      showToast(
        lang === 'ID'
          ? `Transaksi ${res.transaction.receiptNumber || res.transaction.id} berhasil disimpan ke database.`
          : `Transaction ${res.transaction.receiptNumber || res.transaction.id} saved to database.`,
      );
    } catch (err) {
      showToast(
        err?.message ||
          (lang === 'ID'
            ? 'Gagal menyimpan transaksi penjualan ke database.'
            : 'Failed to save sales transaction to database.'),
      );
    }
  };

  const handleUpdateTransactionStatus = async (trxId, nextStatus) => {
    const ledgerMatch = getRecentTransactions().find(
      (t) =>
        t.id === trxId ||
        t.invoiceNumber === trxId ||
        t.transactionCode === trxId ||
        t.receiptNumber === trxId ||
        `#${t.id}` === trxId,
    );

    if (nextStatus === 'cancelled' && ledgerMatch) {
      try {
        await voidTransaction(
          ledgerMatch.id,
          lang === 'ID' ? 'Dibatalkan melalui ringkasan Dashboard' : 'Voided from Dashboard',
          actorName,
        );
        setTransactions(buildSyncedDashboardTransactions(getProducts()));
        setNotifications(getSharedNotifications());
        invalidateDashboardAnalyticsCache();
        void runAnalyticsQuery({
          targetPeriod: period,
          targetChartMode: chartRange,
          force: true,
          silent: true,
          refreshRecent: true,
        });
        setActiveTransaction(null);
        showToast(
          lang === 'ID'
            ? `Status ${trxId} diperbarui menjadi ${copy.statusLabels[nextStatus]}.`
            : `${trxId} updated to ${copy.statusLabels[nextStatus]}.`,
        );
        return;
      } catch (err) {
        showToast(err?.message || 'Gagal memperbarui status transaksi di database.');
        return;
      }
    }

    if (nextStatus === 'completed' && ledgerMatch) {
      try {
        await confirmTransactionPaid(ledgerMatch.id, actorName);
        setTransactions(buildSyncedDashboardTransactions(getProducts()));
        setNotifications(getSharedNotifications());
        invalidateDashboardAnalyticsCache();
        void runAnalyticsQuery({
          targetPeriod: period,
          targetChartMode: chartRange,
          force: true,
          silent: true,
          refreshRecent: true,
        });
        setActiveTransaction((prev) =>
          prev && prev.id === trxId ? { ...prev, status: nextStatus } : prev,
        );
        showToast(
          lang === 'ID'
            ? `Status ${trxId} diperbarui menjadi ${copy.statusLabels[nextStatus]}.`
            : `${trxId} updated to ${copy.statusLabels[nextStatus]}.`,
        );
        return;
      } catch (err) {
        showToast(err?.message || 'Gagal memperbarui status transaksi di database.');
        return;
      }
    }

    setTransactions((prev) =>
      prev.map((item) =>
        item.id === trxId ? { ...item, status: nextStatus } : item,
      ),
    );
    setActiveTransaction((prev) =>
      prev && prev.id === trxId ? { ...prev, status: nextStatus } : prev,
    );
    showToast(
      lang === 'ID'
        ? `Status ${trxId} diperbarui menjadi ${copy.statusLabels[nextStatus]}.`
        : `${trxId} updated to ${copy.statusLabels[nextStatus]}.`,
    );
  };

  const handleToggleStockStatus = (menuId) => {
    setMenus((prev) =>
      prev.map((item) => {
        if (item.id !== menuId) return item;
        const nextLow = !item.isLowStock;
        return {
          ...item,
          isLowStock: nextLow,
          stockStatusId: nextLow ? 'Stok Menipis' : 'Tersedia',
          stockStatusEn: nextLow ? 'Low Stock' : 'In Stock',
        };
      }),
    );
    showToast(
      lang === 'ID'
        ? 'Status stok resep berhasil diperbarui.'
        : 'Recipe stock status updated.',
    );
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications(markAllSharedNotificationsRead());
  };

  const handleMarkNotificationRead = (notifId) => {
    setNotifications(markSharedNotificationRead(notifId));
  };

  const activeModuleInfo =
    activeMenu !== 'dashboard' ? MODULE_CONTEXT_INFO[activeMenu] : null;

  const isId = lang === 'ID';

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={copy}
      activeMenu={activeMenu}
      onSelectMenu={handleSelectSidebarMenu}
      onLogout={() => navigate('/login')}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      transactions={transactions}
      menus={syncedMenus}
      notifications={notifications}
      onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
      onMarkNotificationRead={handleMarkNotificationRead}
      onInspectTransaction={(trx) => setActiveTransaction(trx)}
      onOpenRecipeModal={(menu) =>
        setRecipeModalMenuId(menu?.id || menus[0]?.id || 'menu-1')
      }
      uiState={uiState}
      onChangeUiState={setUiState}
      disableAutoStagger={true}
    >
      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="anim-pop-in mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-4 py-3 text-xs font-semibold text-[var(--app-success-text)] shadow-xs"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage('')}
            aria-label={isId ? 'Tutup notifikasi' : 'Dismiss notification'}
            className="rounded-lg p-1 hover:bg-[var(--app-surface-secondary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Contextual Module Banner when navigating via non-Dashboard sidebar items */}
      {activeModuleInfo && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-[var(--app-text-primary)]">
              {isId ? activeModuleInfo.titleId : activeModuleInfo.titleEn}
            </p>
            <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
              {isId ? activeModuleInfo.descId : activeModuleInfo.descEn}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {activeMenu === 'transactions' && canCreateTx && (
              <button
                type="button"
                onClick={() => navigate('/catat-transaksi?type=expense')}
                className="min-h-[38px] rounded-xl bg-[var(--app-danger-solid)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--app-danger-solid-hover)]"
              >
                {isId ? '+ Catat Pengeluaran' : '+ Record Expense'}
              </button>
            )}
            {activeMenu === 'help-center' && (
              <button
                type="button"
                onClick={() => navigate('/pusat-bantuan')}
                className="min-h-[38px] rounded-xl bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
              >
                {isId ? 'Buka Pusat Bantuan' : 'Open Help Center'}
              </button>
            )}
            {activeMenu === 'reports' && canExportReport && (
              <button
                type="button"
                onClick={handleDownloadReport}
                className="min-h-[38px] rounded-xl bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
              >
                {copy.downloadReportBtn}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveMenu('dashboard')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Kembali ke Dashboard' : 'Back to Dashboard'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Dashboard Greeting & Period Filter */}
      <DashboardHeader
        lang={lang}
        copy={copy}
        period={period}
        onChangePeriod={handleChangePeriod}
        onOpenRecordSale={() => navigate('/catat-transaksi')}
        onDownloadReport={handleDownloadReport}
        canCreateTransaction={canCreateTx}
        canExportReport={canExportReport}
      />

      {/* Explicit Loading / Error / Empty States */}
      {uiState === 'loading' && <DashboardSkeleton />}

      {uiState === 'error' && (
        <section
          role="alert"
          className="surface-card flex flex-col items-center justify-center rounded-2xl border-[var(--app-danger-border)] px-6 py-14 text-center"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-[var(--app-text-primary)]">
            {copy.errorTitle}
          </h2>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {dbErrorMsg || copy.errorSub}
          </p>
          <button
            type="button"
            onClick={() => {
              invalidateDashboardAnalyticsCache();
              setUiState('ready');
              void runAnalyticsQuery({
                targetPeriod: period,
                targetChartMode: chartRange,
                force: true,
                silent: false,
                refreshRecent: true,
              });
            }}
            className="btn-press mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{copy.retryBtn}</span>
          </button>
        </section>
      )}

      {uiState === 'empty' && (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-card-bg)] px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <FolderOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId
              ? 'Belum ada data transaksi pada periode ini'
              : 'No transactions recorded for this period'}
          </h2>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Catat transaksi kasir pertama Anda atau tampilkan kembali data ringkasan toko.'
              : 'Record your first cashier sale or restore the store ledger.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/catat-transaksi')}
              className="btn-press min-h-[42px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
            >
              {copy.recordSaleBtn}
            </button>
            <button
              type="button"
              onClick={() => setUiState('ready')}
              className="btn-press min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
            >
              {isId ? 'Muat Data Ringkasan' : 'Load Summary Data'}
            </button>
          </div>
        </section>
      )}

      {uiState === 'ready' && (
        <div className="space-y-6 sm:space-y-7">
          {/* SECTION 1: Business Overview (4 Unified Owner KPIs) */}
          <section
            aria-label={isId ? 'Ringkasan Bisnis Utama' : 'Business Overview'}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <KpiCard
              label={isId ? 'Total Omzet' : 'Total Revenue'}
              icon={Wallet}
              iconTone="primary"
              isLoading={isAnalyticsLoading && !analytics}
              countTriggerKey={`${period}-${lang}`}
              numericValue={ownerKpiSummary.revenueVal}
              formatNumericValue={(val) => formatRpcRupiah(val)}
              badgeText={
                ownerKpiSummary.hasRevDelta
                  ? ownerKpiSummary.revDeltaText
                  : null
              }
              badgeTone={
                ownerKpiSummary.hasRevDelta
                  ? ownerKpiSummary.revDeltaPositive
                    ? 'positive'
                    : 'negative'
                  : 'neutral'
              }
              badgeTrend={
                ownerKpiSummary.hasRevDelta
                  ? ownerKpiSummary.revDeltaPositive
                    ? 'up'
                    : 'down'
                  : null
              }
              footerText={ownerKpiSummary.revenueTargetFooter}
              tooltip={
                isId
                  ? `Total uang masuk toko dari seluruh transaksi aktif pada periode terpilih (Target Bulanan: ${formatRupiah(ownerKpiSummary.monthlyRevenueTarget)}).`
                  : `Total store sales revenue from all active transactions in the selected period (Monthly Target: ${formatRupiah(ownerKpiSummary.monthlyRevenueTarget)}).`
              }
            />

            <KpiCard
              label={isId ? 'Laba Bersih' : 'Net Profit'}
              icon={TrendingUp}
              iconTone={ownerKpiSummary.netProfit < 0 ? 'negative' : 'positive'}
              isLoading={isAnalyticsLoading && !analytics}
              countTriggerKey={`${period}-${lang}`}
              numericValue={ownerKpiSummary.netProfit}
              formatNumericValue={(val) => formatRpcRupiah(val)}
              valueTone={ownerKpiSummary.netProfit < 0 ? 'negative' : 'default'}
              badgeText={
                isId
                  ? `Margin ${ownerKpiSummary.marginPercentText}`
                  : `${ownerKpiSummary.marginPercentText} margin`
              }
              badgeTone={
                ownerKpiSummary.netProfit < 0
                  ? 'negative'
                  : ownerKpiSummary.marginVal >= ownerKpiSummary.netMarginTargetPct &&
                      ownerKpiSummary.revenueVal > 0
                    ? 'positive'
                    : 'warning'
              }
              footerText={`Target ${ownerKpiSummary.netMarginTargetPct}%`}
              tooltip={
                isId
                  ? 'Keuntungan bersih setelah dikurangi modal bahan baku dan biaya operasional toko.'
                  : 'Net profit after deducting ingredient costs and store operating expenses.'
              }
            />

            <KpiCard
              label={isId ? 'Total Pengeluaran' : 'Total Expenses'}
              icon={ReceiptText}
              iconTone="muted"
              isLoading={isAnalyticsLoading && !analytics}
              countTriggerKey={`${period}-${lang}`}
              numericValue={ownerKpiSummary.totalExpenses}
              formatNumericValue={(val) => formatRpcRupiah(val)}
              badgeText={`${ownerKpiSummary.expenseRatioPct}%`}
              badgeTone={
                ownerKpiSummary.expenseRatioNum >= 80 ? 'warning' : 'neutral'
              }
              footerText={isId ? 'dari omzet' : 'of revenue'}
              tooltip={
                isId
                  ? 'Gabungan pembelian bahan baku, kemasan, dan seluruh biaya operasional toko.'
                  : 'Combined raw materials, packaging, and store operating expenses.'
              }
            />

            <KpiCard
              label={isId ? 'Jumlah Transaksi' : 'Transactions'}
              icon={BookOpen}
              iconTone="muted"
              isLoading={isAnalyticsLoading && !analytics}
              countTriggerKey={`${period}-${lang}`}
              numericValue={ownerKpiSummary.totalTransactionsCount}
              formatNumericValue={(val) =>
                val.toLocaleString(isId ? 'id-ID' : 'en-US')
              }
              valueSuffix={isId ? 'Nota' : 'Orders'}
              badgeText={
                ownerKpiSummary.hasPrevComparison
                  ? ownerKpiSummary.trxDeltaText
                  : null
              }
              badgeTone={
                ownerKpiSummary.hasPrevComparison
                  ? ownerKpiSummary.trxDeltaPositive
                    ? 'positive'
                    : 'negative'
                  : 'neutral'
              }
              badgeTrend={
                ownerKpiSummary.hasPrevComparison
                  ? ownerKpiSummary.trxDeltaPositive
                    ? 'up'
                    : 'down'
                  : null
              }
              footerText={
                ownerKpiSummary.hasPrevComparison
                  ? isId
                    ? 'vs periode lalu'
                    : 'vs previous period'
                  : isId
                    ? `${ownerKpiSummary.incomeTrxCount.toLocaleString('id-ID')} masuk • ${ownerKpiSummary.expenseTrxCount.toLocaleString('id-ID')} keluar`
                    : `${ownerKpiSummary.incomeTrxCount.toLocaleString('en-US')} in • ${ownerKpiSummary.expenseTrxCount.toLocaleString('en-US')} out`
              }
              tooltip={
                isId
                  ? 'Total nota transaksi aktif (pemasukan dan pengeluaran) pada periode terpilih.'
                  : 'Total active sales and expense entries in the selected period.'
              }
            />
          </section>

          {/* SECTION 2: Sales Performance (Clean Smooth Line Chart) */}
          <div>
            <SalesChart
              lang={lang}
              copy={copy}
              period={period}
              chartRange={chartRange}
              onChangeChartRange={setChartRange}
              chartSeries={chartSeries}
              isLoading={isAnalyticsLoading}
            />
          </div>

          {/* SECTION 3: Business Insights (Top Menu, Lowest Menu, Low Stock, Activity) */}
          <div className="anim-stagger-2">
            <TopSellingMenu
              lang={lang}
              menus={syncedMenus}
              transactions={filteredTransactions}
              analyticsKpi={analytics?.kpi || null}
              highlights={analytics?.highlights || null}
              isLoading={isAnalyticsLoading && !analytics}
              onOpenRecipeModal={(menu) =>
                setRecipeModalMenuId(menu?.id || syncedMenus[0]?.id || 'menu-1')
              }
              onNavigateInventory={() => navigate('/menu-inventaris')}
              onNavigateHistory={() => navigate('/riwayat-transaksi')}
            />
          </div>

          {/* SECTION 3a: Gemini Smart Summary via FastAPI (api/main.py) */}
          <div className="anim-stagger-2">
            <SmartSummary lang={lang} />
          </div>

          {/* SECTION 3b: TensorFlow.js demand forecast (model from ml/modelling.ipynb) */}
          <div className="anim-stagger-2">
            <DemandForecast lang={lang} refreshKey={forecastRefreshKey} />
          </div>

          {/* SECTION 3c: TensorFlow.js review sentiment (model from sentimen.ipynb) */}
          <div className="anim-stagger-2">
            <SentimentChecker lang={lang} />
          </div>

          {/* SECTION 4: Recent Activities */}
          <div className="anim-stagger-3">
            <RecentTransactions
              lang={lang}
              copy={copy}
              transactions={filteredTransactions}
              onOpenFullHistory={() => navigate('/riwayat-transaksi')}
              onRecordTransaction={() => navigate('/catat-transaksi')}
              onResetFilters={() => setSearchQuery('')}
              onInspectTransaction={(trx) => setActiveTransaction(trx)}
            />
          </div>
        </div>
      )}

      {/* Interactive Modals */}
      {recipeModalMenuId && (
        <RecipeModal
          lang={lang}
          menus={syncedMenus}
          selectedMenuId={recipeModalMenuId}
          onSelectMenuId={setRecipeModalMenuId}
          onToggleStockStatus={handleToggleStockStatus}
          onClose={() => setRecipeModalMenuId(null)}
        />
      )}

      {activeTransaction && (
        <TransactionDetailModal
          lang={lang}
          copy={copy}
          transaction={activeTransaction}
          onUpdateStatus={handleUpdateTransactionStatus}
          onClose={() => setActiveTransaction(null)}
        />
      )}

      {recordSaleOpen && (
        <RecordSaleModal
          lang={lang}
          menus={syncedMenus}
          defaultCashierName={actorName}
          onAddSale={handleAddSale}
          onClose={() => setRecordSaleOpen(false)}
        />
      )}
    </DashboardLayout>
  );
}
