import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FolderOpen,
  QrCode,
  RefreshCw,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import StatCard from '../components/dashboard/StatCard';
import SalesChart from '../components/dashboard/SalesChart';
import TopSellingMenu from '../components/dashboard/TopSellingMenu';
import RecentTransactions from '../components/dashboard/RecentTransactions';
import BestStaff from '../components/dashboard/BestStaff';
import {
  RecipeModal,
  RecordSaleModal,
  StaffDetailModal,
  TransactionDetailModal,
} from '../components/dashboard/DashboardModals';
import {
  DASHBOARD_COPY,
  INITIAL_TOP_MENUS,
  INITIAL_TRANSACTIONS,
  MODULE_CONTEXT_INFO,
  PERIOD_OPTIONS,
} from '../constants/dashboardData';
import {
  exportDashboardCsv,
  getDashboardSnapshot,
} from '../services/dashboardService';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import {
  calculatePaymentDashboardKpis,
  getPaymentAccounts,
  getPaymentTransactions,
} from '../services/paymentService';
import { getSettlements } from '../services/settlementService';
import { getOutletSettings } from '../services/outletSettingsService';
import { getProducts, PRODUCTS_UPDATED_EVENT } from '../services/productService';
import { formatRupiah } from '../utils/currency';
import { formatWibTimeOnly } from '../utils/transactionValidation';

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat data dashboard" className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#151B28]"
          >
            <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-4 h-7 w-36 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-4 h-4 w-24 rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-[360px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#151B28] lg:col-span-8" />
        <div className="h-[360px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#151B28] lg:col-span-4" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-[320px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#151B28] lg:col-span-8" />
        <div className="h-[320px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#151B28] lg:col-span-4" />
      </div>
    </div>
  );
}

function normalizeMenuSku(sku) {
  return String(sku ?? '')
    .trim()
    .replace(/^#/, '')
    .toUpperCase();
}

function findCatalogProductForItem(
  catalogProducts,
  { productId, sku, menuLabel },
) {
  if (productId) {
    const byId = catalogProducts.find((p) => p.id === productId);
    if (byId) return byId;
  }
  if (sku) {
    const normSku = normalizeMenuSku(sku);
    const bySku = catalogProducts.find(
      (p) => normalizeMenuSku(p.sku) === normSku,
    );
    if (bySku) return bySku;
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

function buildSyncedTopMenus(baseMenus, catalogProducts = getProducts()) {
  return baseMenus.map((item) => {
    const matched = findCatalogProductForItem(catalogProducts, {
      sku: item.sku,
      menuLabel: item.name,
    });
    if (!matched) return item;
    return {
      ...item,
      iconKey: matched.iconKey || item.iconKey,
      photoUrl: matched.photoUrl || '',
      imageId: matched.imageId || null,
      imagePath: matched.imagePath || '',
      imageMeta: matched.imageMeta || null,
      imageSource: matched.imageSource,
      catalogProduct: matched,
    };
  });
}

function buildSyncedDashboardTransactions(catalogProducts = getProducts()) {
  const posItems = getRecentTransactions()
    .filter((trx) => !trx.isDemoSeed)
    .map((trx) => {
      const linkedProduct = findCatalogProductForItem(catalogProducts, {
        productId: trx.menuItems?.[0]?.productId,
        menuLabel: trx.description,
      });
      return {
        id: `#${trx.id}`,
        type: trx.type,
        menu: trx.description,
        customer: trx.customerName || trx.paymentLabel,
        time: formatWibTimeOnly(trx.transactionDate || trx.createdAt),
        status: trx.status || 'completed',
        amount: trx.amount,
        paymentMethod: trx.paymentLabel,
        cashier: trx.cashierName || 'Arif Yuridul Firdaus',
        channel:
          trx.type === 'expense'
            ? `Beban Toko (${trx.categoryBadgeId})`
            : 'Kasir POS',
        iconKey: linkedProduct?.iconKey || 'box',
        product: linkedProduct,
      };
    });

  const seenIds = new Set(posItems.map((item) => item.id));
  const baseItems = INITIAL_TRANSACTIONS.filter(
    (item) => !seenIds.has(item.id),
  ).map((item) => ({
    ...item,
    product: findCatalogProductForItem(catalogProducts, {
      menuLabel: item.menu,
    }),
  }));
  return [...posItems, ...baseItems];
}

export default function DashboardPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const baseCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const liveSettings = useMemo(() => getOutletSettings(), []);
  const copy = useMemo(() => {
    const ownerName = liveSettings?.owner?.name || 'Arif Yuridul Firdaus';
    return {
      ...baseCopy,
      greeting:
        lang === 'ID'
          ? `Selamat Datang Kembali, ${ownerName}!`
          : `Welcome Back, ${ownerName}!`,
    };
  }, [baseCopy, lang, liveSettings]);

  const [activeMenu, setActiveMenu] = useState(
    () => location.state?.openSection || 'dashboard',
  );
  const [period, setPeriod] = useState('year');
  const [chartRange, setChartRange] = useState('7d');
  const [searchQuery, setSearchQuery] = useState('');
  const [tableQuery, setTableQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAllTransactions, setShowAllTransactions] = useState(
    () => location.state?.openSection === 'transactions',
  );
  const [uiState, setUiState] = useState('ready');

  const [menus, setMenus] = useState(() =>
    buildSyncedTopMenus(INITIAL_TOP_MENUS, getProducts()),
  );
  const [transactions, setTransactions] = useState(() =>
    buildSyncedDashboardTransactions(getProducts()),
  );
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );

  const [recipeModalMenuId, setRecipeModalMenuId] = useState(() =>
    location.state?.openSection === 'inventory'
      ? INITIAL_TOP_MENUS[0]?.id || 'menu-1'
      : null,
  );
  const [activeTransaction, setActiveTransaction] = useState(null);
  const [activeStaff, setActiveStaff] = useState(null);
  const [recordSaleOpen, setRecordSaleOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const toastTimerRef = useRef(null);
  const loadTimerRef = useRef(null);

  const showToast = (message) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 3800);
  };

  useEffect(() => {
    const syncCatalogMedia = (event) => {
      const nextCatalog = Array.isArray(event?.detail)
        ? event.detail
        : getProducts();
      setMenus((prev) => buildSyncedTopMenus(prev, nextCatalog));
      setTransactions(buildSyncedDashboardTransactions(nextCatalog));
    };
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncCatalogMedia);
    return () => {
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncCatalogMedia);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (loadTimerRef.current) clearTimeout(loadTimerRef.current);
    };
  }, []);

  const snapshot = useMemo(
    () => getDashboardSnapshot({ period, chartRange }),
    [period, chartRange],
  );

  const paymentSummary = useMemo(
    () =>
      calculatePaymentDashboardKpis(
        getPaymentAccounts(),
        getPaymentTransactions(),
        getSettlements(),
      ),
    [],
  );

  const filteredTransactions = useMemo(() => {
    const combinedQuery = (tableQuery || searchQuery).trim().toLowerCase();

    return transactions.filter((trx) => {
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'expense'
            ? trx.type === 'expense'
            : trx.status === statusFilter;
      const matchesSearch =
        !combinedQuery ||
        trx.id.toLowerCase().includes(combinedQuery) ||
        trx.menu.toLowerCase().includes(combinedQuery) ||
        trx.customer.toLowerCase().includes(combinedQuery) ||
        trx.cashier.toLowerCase().includes(combinedQuery);
      return matchesStatus && matchesSearch;
    });
  }, [transactions, tableQuery, searchQuery, statusFilter]);

  const visibleTransactions = useMemo(() => {
    if (showAllTransactions || tableQuery || searchQuery || statusFilter !== 'all') {
      return filteredTransactions;
    }
    return filteredTransactions.slice(0, 3);
  }, [
    filteredTransactions,
    showAllTransactions,
    tableQuery,
    searchQuery,
    statusFilter,
  ]);

  const handleChangePeriod = (nextPeriod) => {
    setPeriod(nextPeriod);
    if (nextPeriod === '7d') setChartRange('7d');
    if (nextPeriod === 'month') setChartRange('30d');
    if (nextPeriod === 'year') setChartRange('7d');

    if (loadTimerRef.current) clearTimeout(loadTimerRef.current);
    setUiState('loading');
    loadTimerRef.current = setTimeout(() => {
      setUiState('ready');
    }, 180);
  };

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
    setActiveMenu(menuId);
    if (menuId === 'dashboard') {
      setUiState('ready');
    }
  };

  const handleDownloadReport = () => {
    const periodObj =
      PERIOD_OPTIONS.find((item) => item.id === period) || PERIOD_OPTIONS[3];
    const periodLabel = lang === 'ID' ? periodObj.labelId : periodObj.labelEn;

    exportDashboardCsv({
      periodLabel,
      lang,
      kpis: snapshot.kpis,
      chartPoints: snapshot.chartSeries.points,
      topMenus: menus,
      transactions: filteredTransactions,
    });

    showToast(
      lang === 'ID'
        ? `Laporan CSV (${periodLabel}) berhasil diunduh.`
        : `CSV report (${periodLabel}) downloaded.`,
    );
  };

  const handleAddSale = (saleData) => {
    const randomCode = Math.floor(1000000 + Math.random() * 8999999);
    const now = new Date();
    const formattedTime = now.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const newTransaction = {
      id: `#TRX-${randomCode}`,
      menu: saleData.menu,
      customer: saleData.customer,
      time: `Hari Ini, ${formattedTime}`,
      status: 'completed',
      amount: saleData.amount,
      paymentMethod: saleData.paymentMethod,
      cashier: saleData.cashier,
      channel: saleData.channel,
      iconKey: saleData.iconKey,
      product: saleData.product || null,
    };

    setTransactions((prev) => [newTransaction, ...prev]);
    setUiState('ready');
    showToast(
      lang === 'ID'
        ? `Transaksi ${newTransaction.id} berhasil dicatat.`
        : `Transaction ${newTransaction.id} recorded.`,
    );
  };

  const handleUpdateTransactionStatus = (trxId, nextStatus) => {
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
      menus={menus}
      staff={snapshot.staff}
      notifications={notifications}
      onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
      onMarkNotificationRead={handleMarkNotificationRead}
      onInspectTransaction={(trx) => setActiveTransaction(trx)}
      onOpenRecipeModal={(menu) =>
        setRecipeModalMenuId(menu?.id || menus[0]?.id || 'menu-1')
      }
      onInspectStaff={(person) => setActiveStaff(person)}
      uiState={uiState}
      onChangeUiState={setUiState}
    >
      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900 shadow-xs dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage('')}
            aria-label={lang === 'ID' ? 'Tutup notifikasi' : 'Dismiss notification'}
            className="rounded-lg p-1 hover:bg-emerald-200/60 dark:hover:bg-emerald-900/60"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Contextual Module Banner when navigating via non-Dashboard sidebar items */}
      {activeModuleInfo && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-orange-200 bg-orange-50/70 p-4 dark:border-orange-900/60 dark:bg-orange-950/30 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'ID' ? activeModuleInfo.titleId : activeModuleInfo.titleEn}
            </p>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              {lang === 'ID' ? activeModuleInfo.descId : activeModuleInfo.descEn}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeMenu === 'transactions' && (
              <button
                type="button"
                onClick={() => navigate('/catat-transaksi?type=expense')}
                className="min-h-[38px] rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {lang === 'ID' ? '+ Catat Pengeluaran' : '+ Record Expense'}
              </button>
            )}
            {activeMenu === 'help-center' && (
              <button
                type="button"
                onClick={() => navigate('/pusat-bantuan')}
                className="min-h-[38px] rounded-xl bg-[#C24615] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#D9531E]"
              >
                {lang === 'ID' ? 'Buka Pusat Bantuan' : 'Open Help Center'}
              </button>
            )}
            {activeMenu === 'reports' && (
              <button
                type="button"
                onClick={handleDownloadReport}
                className="min-h-[38px] rounded-xl bg-[#C24615] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#D9531E]"
              >
                {copy.downloadReportBtn}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveMenu('dashboard')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'ID' ? 'Kembali ke Dashboard' : 'Back to Dashboard'}</span>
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
      />

      {/* Explicit Loading / Error / Empty States (R-27) */}
      {uiState === 'loading' && <DashboardSkeleton />}

      {uiState === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-14 text-center shadow-xs dark:border-rose-900/50 dark:bg-[#151B28]"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {copy.errorTitle}
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {copy.errorSub}
          </p>
          <button
            type="button"
            onClick={() => setUiState('ready')}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D9531E]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{copy.retryBtn}</span>
          </button>
        </section>
      )}

      {uiState === 'empty' && (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-[#151B28]">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300">
            <FolderOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'ID'
              ? 'Belum ada data transaksi pada periode ini'
              : 'No transactions recorded for this period'}
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {lang === 'ID'
              ? 'Catat transaksi kasir pertama Anda atau tampilkan kembali data ringkasan gerai.'
              : 'Record your first cashier sale or restore the sample outlet ledger.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/catat-transaksi')}
              className="min-h-[42px] rounded-xl bg-[#C24615] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D9531E]"
            >
              {copy.recordSaleBtn}
            </button>
            <button
              type="button"
              onClick={() => setUiState('ready')}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {lang === 'ID' ? 'Muat Data Ringkasan' : 'Load Summary Data'}
            </button>
          </div>
        </section>
      )}

      {uiState === 'ready' && (
        <div className="space-y-5">
          {/* Row 1: 5 Financial KPI Cards */}
          <section aria-label={lang === 'ID' ? 'Ringkasan KPI Finansial' : 'Financial KPI Summary'}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
              {snapshot.kpis.map((kpi) => (
                <StatCard key={kpi.id} kpi={kpi} lang={lang} />
              ))}
            </div>
          </section>

          {/* Row 2: Sales & Cash Flow Chart (8 cols) + Top Selling Menu (4 cols) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <SalesChart
                lang={lang}
                copy={copy}
                chartRange={chartRange}
                onChangeChartRange={setChartRange}
                chartSeries={snapshot.chartSeries}
              />
            </div>

            <div className="lg:col-span-4">
              <TopSellingMenu
                lang={lang}
                copy={copy}
                menus={menus}
                onOpenRecipeModal={(menu) =>
                  setRecipeModalMenuId(menu?.id || menus[0]?.id || 'menu-1')
                }
              />
            </div>
          </div>

          {/* Row 3: Recent Cashier Transactions (8 cols) + Best Staff & Bonus (4 cols) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <RecentTransactions
                lang={lang}
                copy={copy}
                transactions={visibleTransactions}
                totalCount={filteredTransactions.length}
                showAll={showAllTransactions}
                onToggleShowAll={() =>
                  setShowAllTransactions((prev) => !prev)
                }
                localQuery={tableQuery}
                onChangeLocalQuery={setTableQuery}
                statusFilter={statusFilter}
                onChangeStatusFilter={setStatusFilter}
                onResetFilters={() => {
                  setTableQuery('');
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
                onInspectTransaction={(trx) => setActiveTransaction(trx)}
              />
            </div>

            <div className="lg:col-span-4">
              <BestStaff
                lang={lang}
                copy={copy}
                staff={snapshot.staff}
                incentive={snapshot.incentive}
                onInspectStaff={(person) => setActiveStaff(person)}
              />
            </div>
          </div>

          {/* Row 4: Digital Payment & Settlement Snapshot (separated from physical drawer cash) */}
          <section
            aria-label={lang === 'ID' ? 'Ringkasan Pembayaran Digital & Settlement' : 'Digital Payment & Settlement Summary'}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#151B28]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
                >
                  <QrCode className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {lang === 'ID'
                      ? 'Ringkasan Saldo Digital, Settlement & MDR'
                      : 'Digital Balance, Settlement & MDR Snapshot'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'ID'
                      ? 'Terpisah dari kas laci tunai fisik untuk mencegah pencampuran saldo.'
                      : 'Kept strictly separate from physical drawer cash.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/integrasi-qris-bank')}
                className="min-h-[38px] rounded-xl border border-orange-200 bg-orange-50/70 px-3.5 py-1.5 text-xs font-bold text-[#C24615] hover:bg-orange-100 dark:border-orange-900/50 dark:bg-orange-950/40 dark:text-orange-300"
              >
                {lang === 'ID' ? 'Kelola QRIS & Bank' : 'Manage QRIS & Bank'}
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
                <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {lang === 'ID' ? 'Total Pembayaran Digital (Bln Ini)' : 'Digital Gross (This Mo)'}
                </dt>
                <dd className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(paymentSummary.fees.monthlyGrossVolume, true)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
                <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {lang === 'ID' ? 'Saldo Digital Tersedia' : 'Available Digital Balance'}
                </dt>
                <dd className="mt-1 text-sm font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {formatRupiah(paymentSummary.balance.totalAvailableDigital, true)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
                <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {lang === 'ID' ? 'Settlement Hari Ini' : 'Settlement Today'}
                </dt>
                <dd className="mt-1 text-sm font-extrabold text-sky-700 tabular-nums dark:text-sky-300">
                  {formatRupiah(paymentSummary.settlement.todayTotal, true)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/60">
                <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {lang === 'ID' ? 'Biaya MDR & Lainnya (Bln Ini)' : 'MDR & Fees (This Mo)'}
                </dt>
                <dd className="mt-1 text-sm font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
                  {formatRupiah(paymentSummary.fees.totalMonthlyFees, true)}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {/* Interactive Modals */}
      {recipeModalMenuId && (
        <RecipeModal
          lang={lang}
          menus={menus}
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
          menus={menus}
          staff={snapshot.staff}
          onAddSale={handleAddSale}
          onClose={() => setRecordSaleOpen(false)}
        />
      )}

      {activeStaff && (
        <StaffDetailModal
          lang={lang}
          person={activeStaff}
          onClose={() => setActiveStaff(null)}
        />
      )}
    </DashboardLayout>
  );
}
