import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FolderOpen,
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
  fetchDashboardSnapshot,
  getDashboardSnapshot,
} from '../services/dashboardService';
import {
  addSharedNotification,
  createTransaction,
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
  voidTransaction,
} from '../services/transactionService';
import { getTaxSummary } from '../services/taxService';
import { getTodayWibKey } from '../utils/dateFormatter';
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
        id: trx.receiptNumber || `#${trx.id}`,
        type: trx.type,
        menu: trx.description || 'Transaksi Gerai',
        customer: trx.customerName || trx.paymentLabel || 'Pelanggan Gerai',
        time: formatWibTimeOnly(trx.transactionDate || trx.createdAt),
        status: trx.status || 'completed',
        amount: trx.amount,
        paymentMethod: trx.paymentLabel || trx.paymentMethod || 'Tunai Kasir',
        cashier: trx.cashierName || getActiveActorName(),
        channel:
          trx.type === 'expense'
            ? `Beban Toko (${trx.categoryBadgeId || 'Operasional'})`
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
  const { userIdentity, session, activeOutlet } = useAuth();
  const baseCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const [liveSettings, setLiveSettings] = useState(() => getOutletSettings());
  const activeOutletId = activeOutlet?.id || session?.outletId || 'OUTLET-001';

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
  const [period, setPeriod] = useState('year');
  const [chartRange, setChartRange] = useState('7d');
  const [searchQuery, setSearchQuery] = useState('');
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
  const [syncRevision, setSyncRevision] = useState(0);
  const [dbErrorMsg, setDbErrorMsg] = useState('');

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
      setSyncRevision((v) => v + 1);
    };
    const syncSettings = (event) => {
      setLiveSettings(event?.detail || getOutletSettings());
      setSyncRevision((v) => v + 1);
    };
    const syncWorkspace = () => {
      const nextCatalog = getProducts();
      const latestTopMenus = getDashboardSnapshot({ period: 'year', chartRange: '7d' }).topMenus;
      setMenus(buildSyncedTopMenus(latestTopMenus || INITIAL_TOP_MENUS, nextCatalog));
      setTransactions(buildSyncedDashboardTransactions(nextCatalog));
      setLiveSettings(getOutletSettings());
      setNotifications(getSharedNotifications());
      setSyncRevision((v) => v + 1);
    };
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncCatalogMedia);
    window.addEventListener(OUTLET_SETTINGS_UPDATED_EVENT, syncSettings);
    window.addEventListener(DATA_SYNC_EVENT, syncWorkspace);

    let active = true;
    void fetchOutletSettings(activeOutletId)
      .then((fresh) => {
        if (!active || !fresh) return;
        setLiveSettings(fresh);

        const taxEnabled =
          fresh.taxEnabled !== undefined
            ? Boolean(fresh.taxEnabled)
            : fresh.taxScheme !== 'NON_PAJAK';
        if (!taxEnabled || fresh.notifications?.taxDueReminder === false) {
          return;
        }

        const todayKey = getTodayWibKey();
        const todayDay = Number.parseInt(todayKey.slice(8, 10), 10) || 1;
        const monthKey = todayKey.slice(0, 7);
        const dueDay = Math.max(
          1,
          Math.min(
            28,
            Number.parseInt(
              fresh.taxDueDay ?? fresh.taxExtras?.taxDueDay ?? 15,
              10,
            ) || 15,
          ),
        );
        const reminderWindow = Math.max(
          5,
          Number.parseInt(fresh.notifications?.taxReminderDaysBefore ?? 5, 10) || 5,
        );
        const daysRemaining = dueDay - todayDay;
        if (daysRemaining < 0 || daysRemaining > reminderWindow) return;

        const notifId = `notif-tax-due-${activeOutletId}-${monthKey}`;
        if (getSharedNotifications().some((n) => n.id === notifId)) return;

        const summary = getTaxSummary({
          periodKey: monthKey,
          outletId: activeOutletId,
        });
        if (summary?.complianceStatus === 'compliant') return;

        const taxCode = fresh.taxLabel || fresh.taxExtras?.taxLabel || 'PB1';
        const nextList = addSharedNotification({
          id: notifId,
          titleId: `Pengingat Jatuh Tempo Pajak (${taxCode})`,
          titleEn: `Tax Due Date Reminder (${taxCode})`,
          descId:
            daysRemaining === 0
              ? `Hari ini jatuh tempo setor/lapor ${taxCode} (tgl ${dueDay}).`
              : `Jatuh tempo ${taxCode} H-${daysRemaining} (tgl ${dueDay} bulan ini).`,
          descEn:
            daysRemaining === 0
              ? `${taxCode} tax payment is due today (day ${dueDay}).`
              : `${taxCode} tax payment due in ${daysRemaining} day(s) (day ${dueDay}).`,
          timeId: `Jatuh tempo tgl ${dueDay}`,
          timeEn: `Due day ${dueDay}`,
          unread: true,
          type: 'warning',
        });
        setNotifications(nextList);
      })
      .catch(() => {});

    return () => {
      active = false;
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncCatalogMedia);
      window.removeEventListener(OUTLET_SETTINGS_UPDATED_EVENT, syncSettings);
      window.removeEventListener(DATA_SYNC_EVENT, syncWorkspace);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (loadTimerRef.current) clearTimeout(loadTimerRef.current);
    };
  }, [activeOutletId]);

  const snapshot = useMemo(() => {
    void syncRevision;
    return getDashboardSnapshot({ period, chartRange });
  }, [period, chartRange, syncRevision]);

  const ownerKpiSummary = useMemo(() => {
    const byId = Object.fromEntries(snapshot.kpis.map((item) => [item.id, item]));
    const revenue = byId.revenue;
    const netMargin = byId.net_margin;
    const aov = byId.aov;
    const newCustomers = byId.new_customers;

    const revenueVal = Number(revenue?.value || 0);
    const estimatedProfit =
      revenue && netMargin
        ? Math.round(revenueVal * (netMargin.value / 100))
        : 0;
    const totalExpenses = Math.max(0, revenueVal - estimatedProfit);
    const expenseRatioPct =
      revenueVal > 0 ? ((totalExpenses / revenueVal) * 100).toFixed(1) : '0.0';
    const marginPercentText = netMargin
      ? `${netMargin.value.toFixed(1).replace('.', lang === 'ID' ? ',' : '.')}%`
      : '0%';

    const baseOrdersCount =
      aov && aov.value > 0
        ? Math.max(1, Math.round(revenueVal / aov.value))
        : transactions.length;
    const totalTransactionsCount =
      baseOrdersCount + (snapshot.expenseSummary?.expenseCount || 0);

    const dailyRevenueTarget = Math.max(
      0,
      Number(
        liveSettings?.dailyRevenueTarget ??
          liveSettings?.bookkeeping?.dailyRevenueTarget ??
          8000000,
      ) || 0,
    );
    const netMarginTargetPct = Math.max(
      0,
      Math.min(
        100,
        Number(
          liveSettings?.netMarginTarget ??
            liveSettings?.bookkeeping?.netMarginTargetPct ??
            32,
        ) || 32,
      ),
    );

    return {
      revenue,
      netMargin,
      newCustomers,
      estimatedProfit,
      totalExpenses,
      expenseRatioPct:
        lang === 'ID' ? expenseRatioPct.replace('.', ',') : expenseRatioPct,
      marginPercentText,
      totalTransactionsCount,
      dailyRevenueTarget,
      netMarginTargetPct,
    };
  }, [snapshot.kpis, snapshot.expenseSummary, transactions.length, lang, liveSettings]);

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

  const handleAddSale = async (saleData) => {
    try {
      const res = await createTransaction({
        type: 'income',
        category: 'food_sales',
        amount: saleData.amount,
        paymentMethod: saleData.paymentMethod === 'non_cash' ? 'non_cash' : 'cash',
        paymentAccountId: saleData.paymentMethod === 'non_cash' ? 'bca_8821' : null,
        description: saleData.menu,
        customerName: saleData.customer,
        menuItems: saleData.product
          ? [
              {
                productId: saleData.product.id,
                productName: saleData.product.name,
                quantity: 1,
                unitPrice: saleData.amount,
              },
            ]
          : [],
      });
      setTransactions(buildSyncedDashboardTransactions(getProducts()));
      setNotifications(getSharedNotifications());
      setSyncRevision((v) => v + 1);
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
    if (nextStatus === 'cancelled') {
      const ledgerMatch = getRecentTransactions().find(
        (t) => t.id === trxId || t.receiptNumber === trxId || `#${t.id}` === trxId,
      );
      if (ledgerMatch) {
        try {
          await voidTransaction(
            ledgerMatch.id,
            lang === 'ID' ? 'Dibatalkan melalui ringkasan Dashboard' : 'Voided from Dashboard',
          );
          setTransactions(buildSyncedDashboardTransactions(getProducts()));
          setNotifications(getSharedNotifications());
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
            {activeMenu === 'transactions' && (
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
            {activeMenu === 'reports' && (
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
            onClick={async () => {
              setUiState('loading');
              setDbErrorMsg('');
              try {
                await fetchDashboardSnapshot({ period, chartRange });
                setSyncRevision((v) => v + 1);
                setUiState('ready');
              } catch (err) {
                setDbErrorMsg(err?.message || copy.errorSub);
                setUiState('error');
              }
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
              ? 'Catat transaksi kasir pertama Anda atau tampilkan kembali data ringkasan gerai.'
              : 'Record your first cashier sale or restore the sample outlet ledger.'}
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
          {/* SECTION 1: Business Overview (4 Essential Owner KPIs) */}
          <section
            aria-label={isId ? 'Ringkasan Bisnis Utama' : 'Business Overview'}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {ownerKpiSummary.revenue && (
              <StatCard
                kpi={ownerKpiSummary.revenue}
                lang={lang}
                variant="hero"
                staggerIndex={1}
                countTriggerKey={`${period}-${lang}`}
                numericValue={ownerKpiSummary.revenue.value}
                formatNumericValue={(val) => formatRupiah(val)}
                overrideTitle={isId ? 'Total Omzet' : 'Total Revenue'}
                overrideSecondary={
                  ownerKpiSummary.dailyRevenueTarget > 0
                    ? isId
                      ? `Target ${formatRupiah(ownerKpiSummary.dailyRevenueTarget)}/hr`
                      : `Target ${formatRupiah(ownerKpiSummary.dailyRevenueTarget)}/day`
                    : isId
                      ? 'vs periode lalu'
                      : 'vs previous period'
                }
                overrideTooltip={
                  isId
                    ? `Total uang masuk gerai pada periode terpilih (Target Harian Gerai: ${formatRupiah(ownerKpiSummary.dailyRevenueTarget)}).`
                    : `Total outlet sales revenue (Daily Target: ${formatRupiah(ownerKpiSummary.dailyRevenueTarget)}).`
                }
              />
            )}

            {ownerKpiSummary.netMargin && (
              <StatCard
                kpi={ownerKpiSummary.netMargin}
                lang={lang}
                staggerIndex={2}
                countTriggerKey={`${period}-${lang}`}
                numericValue={ownerKpiSummary.estimatedProfit}
                formatNumericValue={(val) => formatRupiah(val)}
                overrideTitle={
                  isId ? 'Laba Bersih' : 'Net Profit'
                }
                overrideBadgeText={
                  isId
                    ? `Margin ${ownerKpiSummary.marginPercentText}`
                    : `${ownerKpiSummary.marginPercentText} margin`
                }
                overrideBadgePositive={
                  ownerKpiSummary.netMargin.value >= ownerKpiSummary.netMarginTargetPct
                }
                overrideSecondary={
                  isId
                    ? `Target ${ownerKpiSummary.netMarginTargetPct}%`
                    : `Target ${ownerKpiSummary.netMarginTargetPct}%`
                }
                overrideTooltip={
                  isId
                    ? 'Perkiraan keuntungan bersih setelah dikurangi modal bahan baku dan biaya operasional toko.'
                    : 'Estimated net profit after deducting ingredient costs and store operating expenses.'
                }
              />
            )}

            <StatCard
              lang={lang}
              staggerIndex={3}
              countTriggerKey={`${period}-${lang}`}
              numericValue={ownerKpiSummary.totalExpenses}
              formatNumericValue={(val) => formatRupiah(val)}
              overrideTitle={isId ? 'Total Pengeluaran' : 'Total Expenses'}
              overrideBadgeText={`${ownerKpiSummary.expenseRatioPct}%`}
              overrideBadgePositive={
                ownerKpiSummary.totalExpenses <=
                (ownerKpiSummary.revenue?.value || 0) * 0.7
              }
              overrideSecondary={isId ? 'dari omzet' : 'of revenue'}
              overrideTooltip={
                isId
                  ? 'Gabungan modal bahan baku terpakai (HPP) dan seluruh pengeluaran operasional toko.'
                  : 'Combined cost of ingredients used (COGS) and store operating expenses.'
              }
            />

            <StatCard
              lang={lang}
              staggerIndex={4}
              countTriggerKey={`${period}-${lang}`}
              numericValue={ownerKpiSummary.totalTransactionsCount}
              formatNumericValue={(val) =>
                `${val.toLocaleString(isId ? 'id-ID' : 'en-US')} ${
                  isId ? 'Nota' : 'Orders'
                }`
              }
              overrideTitle={isId ? 'Jumlah Transaksi' : 'Transactions'}
              overrideBadgeText={
                ownerKpiSummary.newCustomers
                  ? isId
                    ? ownerKpiSummary.newCustomers.change
                    : ownerKpiSummary.newCustomers.changeEn
                  : '+8,4%'
              }
              overrideBadgePositive={
                ownerKpiSummary.newCustomers
                  ? ownerKpiSummary.newCustomers.isPositive
                  : true
              }
              overrideSecondary={
                isId ? 'vs periode lalu' : 'vs previous period'
              }
              overrideTooltip={
                isId
                  ? 'Jumlah nota transaksi penjualan dan pencatatan kas pada periode ini.'
                  : 'Total number of recorded sales receipts and register entries in this period.'
              }
            />
          </section>

          {/* SECTION 2: Sales Performance (Clean Smooth Line Chart) */}
          <div>
            <SalesChart
              lang={lang}
              copy={copy}
              chartRange={chartRange}
              onChangeChartRange={setChartRange}
              chartSeries={snapshot.chartSeries}
              staggerIndex={5}
              period={period}
            />
          </div>

          {/* SECTION 3: Business Insights (Top Menu, Lowest Menu, Low Stock, Activity) */}
          <div className="anim-stagger-2">
            <TopSellingMenu
              lang={lang}
              menus={menus}
              transactions={filteredTransactions}
              onOpenRecipeModal={(menu) =>
                setRecipeModalMenuId(menu?.id || menus[0]?.id || 'menu-1')
              }
              onNavigateInventory={() => navigate('/menu-inventaris')}
              onNavigateHistory={() => navigate('/riwayat-transaksi')}
            />
          </div>

          {/* SECTION 4 & 5: Recent Activities & Staff Performance */}
          <div className="anim-stagger-3 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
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

            <div className="lg:col-span-4">
              <BestStaff
                lang={lang}
                copy={copy}
                staff={snapshot.staff}
                incentive={snapshot.incentive}
                onInspectStaff={(person) => setActiveStaff(person)}
                onNavigateStaffPage={() => navigate('/mitra-gerai-staf')}
              />
            </div>
          </div>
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
          staffMember={activeStaff}
          onClose={() => setActiveStaff(null)}
        />
      )}
    </DashboardLayout>
  );
}
