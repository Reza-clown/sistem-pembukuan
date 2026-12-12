import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import FilterDropdown from '../components/common/FilterDropdown';
import PeriodDropdown from '../components/common/PeriodDropdown';
import ReceiptPreview from '../components/transactions/ReceiptPreview';
import {
  SellerDeleteModal,
  SellerDetailModal,
  SellerFormModal,
} from '../components/sellers/SellerModals';
import { DASHBOARD_COPY } from '../constants/dashboardData';
import { normalizeRoleKey } from '../constants/permissions';
import { TRANSACTION_COPY } from '../constants/transactionData';
import { useAuth } from '../context/authStore';
import { useOutletSettings } from '../hooks/useOutletSettings';
import { useSellers } from '../hooks/useSellers';
import { exportFinancialReport } from '../services/exportService';
import {
  getStoreProfileSummary,
} from '../services/permissionService';
import { getProducts } from '../services/productService';
import {
  computeSellerDirectoryStats,
  fetchCompletedExpenseTransactions,
  formatWhatsAppUrl,
  matchesSellerSearch,
} from '../services/sellerService';
import {
  getCategoriesForType,
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import { formatRupiah } from '../utils/currency';
import { getTodayWibKey } from '../utils/dateFormatter';
import { getFinancialPeriodOptions } from '../utils/profitLossCalculator';
import { validateCustomDateRange } from '../utils/financialValidation';
import {
  resolvePeriodDisplayLabel,
} from '../utils/transactionFilters';
import {
  formatWibDateOnly,
} from '../utils/transactionValidation';

const ROUTE_BY_MENU = {
  dashboard: '/dashboard',
  'pos-entry': '/catat-transaksi',
  transactions: '/riwayat-transaksi',
  customers: '/pelanggan',
  sellers: '/seller',
  inventory: '/menu-inventaris',
  reports: '/laporan-keuangan',
  'outlet-settings': '/pengaturan-gerai',
  'access-control': '/kelola-hak-akses',
  'help-center': '/pusat-bantuan',
};

export default function SellerPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const isId = lang === 'ID';
  const navigate = useNavigate();
  const { userIdentity, session, permissions: authPermissions } = useAuth();
  const activeUserRole = normalizeRoleKey(
    userIdentity?.roleId || session?.role || 'cashier',
  );
  const isOwnerRole = activeUserRole === 'owner';
  const canExport = authPermissions ? Boolean(authPermissions.export) : isOwnerRole;

  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const txCopy = TRANSACTION_COPY[lang] || TRANSACTION_COPY.ID;
  const { settings: outletSettings } = useOutletSettings({ autoFetch: true });
  const [storeProfile] = useState(() => getStoreProfileSummary());

  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );
  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef(null);

  const [period, setPeriod] = useState('all');
  const [customStartDate, setCustomStartDate] = useState(() => getTodayWibKey());
  const [customEndDate, setCustomEndDate] = useState(() => getTodayWibKey());
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('highest'); // 'highest' | 'most_trx' | 'name_asc' | 'newest'
  const [referenceDate] = useState(() => new Date());

  const [expenseTransactions, setExpenseTransactions] = useState(() =>
    getRecentTransactions().filter(
      (t) => t.type === 'expense' && t.status === 'completed' && !t.isDemoSeed,
    ),
  );
  const [loadingTrx, setLoadingTrx] = useState(
    () =>
      getRecentTransactions().filter(
        (t) => t.type === 'expense' && t.status === 'completed' && !t.isDemoSeed,
      ).length === 0,
  );

  const [formModalState, setFormModalState] = useState({
    open: false,
    seller: null,
  });
  const [detailSeller, setDetailSeller] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [receiptTrx, setReceiptTrx] = useState(null);

  const showToast = useCallback((message) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 4200);
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    [],
  );

  const loadCompletedExpenses = useCallback(async () => {
    try {
      const list = await fetchCompletedExpenseTransactions({ period: 'all' });
      setExpenseTransactions(list);
    } catch {
      // Keep local fallback when offline
    } finally {
      setLoadingTrx(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchCompletedExpenseTransactions({ period: 'all' })
      .then((list) => {
        if (active) setExpenseTransactions(list);
      })
      .catch(() => {
        // Keep local fallback when offline
      })
      .finally(() => {
        if (active) setLoadingTrx(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleTransactionsChanged = useCallback(() => {
    void loadCompletedExpenses();
    setNotifications(getSharedNotifications());
  }, [loadCompletedExpenses]);

  const { sellers, loading, addSeller, editSeller, removeSeller } = useSellers({
    enabled: true,
    channelKey: 'seller-directory-page',
    onTransactionsChanged: handleTransactionsChanged,
  });

  const periodOptions = useMemo(
    () => getFinancialPeriodOptions(lang, referenceDate),
    [lang, referenceDate],
  );

  const dateRangeValidation = useMemo(() => {
    if (period !== 'custom') return { isValid: true, message: '' };
    return validateCustomDateRange(customStartDate, customEndDate, lang);
  }, [period, customStartDate, customEndDate, lang]);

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

  const activePeriodCode = useMemo(() => {
    const base =
      periodOptions.find((opt) => opt.id === period) || periodOptions[0];
    return base?.periodCode || 'ALL';
  }, [periodOptions, period]);

  const directoryStats = useMemo(
    () =>
      computeSellerDirectoryStats(sellers, expenseTransactions, {
        period,
        customStartDate: period === 'custom' ? customStartDate : '',
        customEndDate: period === 'custom' ? customEndDate : '',
      }),
    [sellers, expenseTransactions, period, customStartDate, customEndDate],
  );

  const combinedSearch = (searchQuery || topbarSearch).trim();

  const filteredSellers = useMemo(() => {
    const list = sellers.filter((s) => {
      if (!s || s.isActive === false) return false;
      if (combinedSearch && !matchesSellerSearch(s, combinedSearch)) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const statA = directoryStats.bySellerId.get(a.id);
      const statB = directoryStats.bySellerId.get(b.id);
      if (sortBy === 'most_trx') {
        const diff = (statB?.completedCount || 0) - (statA?.completedCount || 0);
        if (diff !== 0) return diff;
        return (statB?.totalSpend || 0) - (statA?.totalSpend || 0);
      }
      if (sortBy === 'name_asc') {
        return String(a.name || '').localeCompare(String(b.name || ''));
      }
      if (sortBy === 'newest') {
        return (
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
        );
      }
      // Default: Terbesar (total pengeluaran)
      const diff = (statB?.totalSpend || 0) - (statA?.totalSpend || 0);
      if (diff !== 0) return diff;
      const lastDiff =
        (statB?.lastTransactionMs || 0) - (statA?.lastTransactionMs || 0);
      if (lastDiff !== 0) return lastDiff;
      return (
        new Date(b.createdAt || 0).getTime() -
        new Date(a.createdAt || 0).getTime()
      );
    });

    return list;
  }, [sellers, directoryStats.bySellerId, combinedSearch, sortBy]);

  const handleSelectMenu = (menuId) => {
    const targetRoute = ROUTE_BY_MENU[menuId];
    if (targetRoute) {
      navigate(targetRoute);
      return;
    }
    navigate('/dashboard');
  };

  const handleSaveSeller = async (payload) => {
    if (formModalState.seller?.id) {
      const updated = await editSeller(formModalState.seller.id, payload, lang);
      if (detailSeller?.id === updated.id) {
        setDetailSeller(updated);
      }
      showToast(
        isId
          ? `Data seller "${updated.name}" berhasil diperbarui.`
          : `Seller "${updated.name}" updated.`,
      );
      return updated;
    }

    const created = await addSeller(payload, lang);
    showToast(
      isId
        ? `Seller "${created.name}" berhasil ditambahkan.`
        : `Seller "${created.name}" added.`,
    );
    return created;
  };

  const handleDeleteSeller = async (sellerId) => {
    await removeSeller(sellerId, lang);
    if (detailSeller?.id === sellerId) {
      setDetailSeller(null);
    }
    showToast(isId ? 'Seller berhasil dihapus.' : 'Seller deleted.');
  };

  const handleDownloadSellerReport = async (seller, format, sellerTransactions = []) => {
    const stat = directoryStats.bySellerId.get(seller.id);
    const trxList =
      Array.isArray(sellerTransactions) && sellerTransactions.length > 0
        ? sellerTransactions
        : stat?.transactions || [];
    const totalAmount =
      stat?.totalSpend ??
      trxList.reduce(
        (sum, trx) => sum + Math.max(0, Math.round(Number(trx.totalAmount ?? trx.amount) || 0)),
        0,
      );

    const syntheticAccount = {
      id: seller.id,
      sellerId: seller.id,
      categoryName: seller.name,
      nameId: seller.name,
      nameEn: seller.name,
      accountType: 'expense',
      categoryGroup: 'expense',
      amount: totalAmount,
      frequencyCount: trxList.length,
    };

    const res = await exportFinancialReport({
      format,
      outletName:
        storeProfile?.displayName || storeProfile?.name || 'PumpkinutFood',
      periodCode: activePeriodCode,
      periodLabel: activePeriodLabel,
      accounts: [syntheticAccount],
      summary: {
        netRevenue: 0,
        totalOpex: totalAmount,
        completedOrdersCount: 0,
        expenseOrdersCount: trxList.length,
      },
      products: getProducts(),
      transactions: trxList,
      categoryType: 'expense',
      accountId: seller.id,
      includeInventory: false,
      permissions: authPermissions || { export: canExport },
      lang,
    });
    showToast(
      isId
        ? `Laporan berhasil diunduh: ${res.filename}`
        : `Report downloaded: ${res.filename}`,
    );
  };

  const sortOptions = useMemo(
    () => [
      { id: 'highest', labelId: 'Terbesar', labelEn: 'Highest' },
      { id: 'most_trx', labelId: 'Terbanyak', labelEn: 'Most Frequent' },
      { id: 'name_asc', labelId: 'A–Z', labelEn: 'A–Z' },
      { id: 'newest', labelId: 'Terbaru', labelEn: 'Newest' },
    ],
    [],
  );

  const categoriesMap = useMemo(() => {
    const all = [
      ...getCategoriesForType('income'),
      ...getCategoriesForType('expense'),
    ];
    return Object.fromEntries(all.map((c) => [c.id, c]));
  }, []);

  const activeDetailSeller = useMemo(
    () =>
      detailSeller
        ? sellers.find((s) => s.id === detailSeller.id) || detailSeller
        : null,
    [detailSeller, sellers],
  );

  const { kpis } = directoryStats;
  const intFormatter = useMemo(
    () => new Intl.NumberFormat(isId ? 'id-ID' : 'en-US'),
    [isId],
  );

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="sellers"
      onSelectMenu={handleSelectMenu}
      searchQuery={topbarSearch}
      setSearchQuery={setTopbarSearch}
      notifications={notifications}
      onMarkNotificationRead={(id) => setNotifications(markSharedNotificationRead(id))}
      onMarkAllRead={() => setNotifications(markAllSharedNotificationsRead())}
      onViewAllNotifications={() => navigate('/riwayat-transaksi')}
    >
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-2xl border border-[var(--app-success-border)] bg-[var(--app-card-bg)] px-4 py-3 text-xs font-bold text-[var(--app-text-primary)] shadow-2xl"
        >
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-[var(--app-success-text)]"
            aria-hidden="true"
          />
          <span className="flex-1">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage('')}
            aria-label="Tutup"
            className="rounded-lg p-1 text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* Page Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <nav
              aria-label="Breadcrumb"
              className="mb-1 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[var(--app-text-muted)] uppercase"
            >
              <span>{shellCopy.breadcrumbParent || 'MENU UTAMA'}</span>
              <span aria-hidden="true">&gt;</span>
              <span className="text-[var(--app-primary-accent)]">SELLER</span>
            </nav>
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-[28px]">
              {isId ? 'Seller' : 'Sellers'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PeriodDropdown
              buttonId="seller-period-dropdown"
              period={period}
              onChangePeriod={setPeriod}
              periodOptions={periodOptions}
              customStartDate={customStartDate}
              onChangeCustomStartDate={setCustomStartDate}
              customEndDate={customEndDate}
              onChangeCustomEndDate={setCustomEndDate}
              dateRangeError={
                !dateRangeValidation.isValid ? dateRangeValidation.message : ''
              }
              lang={lang}
              align="right"
              compact
            />

            <button
              type="button"
              onClick={() => setFormModalState({ open: true, seller: null })}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{isId ? 'Tambah Seller' : 'Add Seller'}</span>
            </button>
          </div>
        </header>

        {/* 1. 4 KPI Cards Realtime */}
        <section
          aria-label={isId ? 'Ringkasan Seller' : 'Seller Summary'}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-[var(--app-shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Total Seller' : 'Total Sellers'}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--app-primary-subtle)] text-[var(--app-primary-accent)]">
                <Truck className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {intFormatter.format(kpis.totalSellers)}
            </p>
            <p className="mt-1 text-[11px] text-[var(--app-text-muted)]">
              {isId ? 'Terdaftar di toko' : 'Registered sellers'}
            </p>
          </article>

          <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-[var(--app-shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Seller Aktif' : 'Active Sellers'}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {intFormatter.format(kpis.activeSellersInPeriod)}
            </p>
            <p className="mt-1 text-[11px] text-[var(--app-text-muted)]">
              {activePeriodLabel}
            </p>
          </article>

          <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-[var(--app-shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Total Pengeluaran Seller' : 'Total Seller Expenses'}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-300">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-xl font-extrabold text-[var(--app-danger-text)] tabular-nums sm:text-2xl">
              {formatRupiah(kpis.totalSellerSpend, true)}
            </p>
            <p className="mt-1 text-[11px] text-[var(--app-text-muted)] tabular-nums">
              {intFormatter.format(kpis.totalSellerTransactionsCount)}{' '}
              {isId ? 'transaksi' : 'transactions'}
            </p>
          </article>

          <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-[var(--app-shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Seller Terbesar' : 'Top Seller'}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-300">
                <Award className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 truncate text-lg font-extrabold text-[var(--app-text-primary)]">
              {kpis.topSeller ? kpis.topSeller.name : '-'}
            </p>
            <p className="mt-1 truncate text-[11px] font-semibold text-[var(--app-primary-accent)] tabular-nums">
              {kpis.topSeller
                ? `${formatRupiah(kpis.topSeller.totalSpend, true)} • ${kpis.topSeller.completedCount}x`
                : isId
                  ? 'Belum ada transaksi'
                  : 'No transactions yet'}
            </p>
          </article>
        </section>

        {/* 2. Toolbar & Table */}
        <section className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-[var(--app-shadow-card)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isId ? 'Cari nama, WA, atau email...' : 'Search name, WA, or email...'
                }
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              />
            </div>

            <FilterDropdown
              buttonId="seller-sort-dropdown"
              value={sortBy}
              onChange={setSortBy}
              options={sortOptions}
              ariaLabel={isId ? 'Urutkan seller' : 'Sort sellers'}
              lang={lang}
              align="right"
              compact
            />
          </div>

          <div className="mt-4">
            {loading && sellers.length === 0 ? (
              <div className="py-12 text-center text-xs font-semibold text-[var(--app-text-muted)]">
                {isId ? 'Memuat data seller...' : 'Loading sellers...'}
              </div>
            ) : filteredSellers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] py-12 text-center">
                <Truck
                  className="mx-auto mb-2.5 h-8 w-8 text-[var(--app-text-muted)]"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-[var(--app-text-primary)]">
                  {combinedSearch
                    ? isId
                      ? 'Seller tidak ditemukan'
                      : 'No matching sellers'
                    : isId
                      ? 'Belum ada data seller'
                      : 'No sellers registered yet'}
                </p>
                {!combinedSearch && (
                  <button
                    type="button"
                    onClick={() => setFormModalState({ open: true, seller: null })}
                    className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? '+ Tambah Seller' : '+ Add Seller'}</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--app-divider)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
                        <th className="py-3 pr-3">{isId ? 'Nama Seller' : 'Seller'}</th>
                        <th className="px-3 py-3">{isId ? 'Kontak' : 'Contact'}</th>
                        <th className="px-3 py-3 text-right">
                          {isId ? 'Transaksi' : 'Transactions'}
                        </th>
                        <th className="px-3 py-3 text-right">
                          {isId ? 'Total Pengeluaran' : 'Total Spend'}
                        </th>
                        <th className="px-3 py-3">
                          {isId ? 'Transaksi Terakhir' : 'Last Activity'}
                        </th>
                        <th className="py-3 pl-3 text-right">{isId ? 'Aksi' : 'Action'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--app-divider)] text-xs">
                      {filteredSellers.map((seller) => {
                        const stat = directoryStats.bySellerId.get(seller.id);
                        const waUrl = formatWhatsAppUrl(seller.phone);
                        return (
                          <tr
                            key={seller.id}
                            className="group transition-colors hover:bg-[var(--app-surface-secondary)]/65"
                          >
                            <td className="py-3 pr-3">
                              <p className="font-bold text-[var(--app-text-primary)]">
                                {seller.name}
                              </p>
                              {seller.notes && (
                                <p className="mt-0.5 max-w-[260px] truncate text-[11px] text-[var(--app-text-muted)]">
                                  {seller.notes}
                                </p>
                              )}
                            </td>

                            <td className="px-3 py-3">
                              <div className="space-y-0.5">
                                {seller.phone ? (
                                  <div className="flex items-center gap-1.5">
                                    <Phone
                                      className="h-3 w-3 text-[var(--app-text-muted)]"
                                      aria-hidden="true"
                                    />
                                    <span className="font-medium text-[var(--app-text-primary)] tabular-nums">
                                      {seller.phone}
                                    </span>
                                    {waUrl && (
                                      <a
                                        href={waUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title="Chat WhatsApp"
                                        className="inline-flex items-center gap-0.5 rounded bg-[var(--app-success-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-success-text)] hover:underline"
                                      >
                                        WA
                                        <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                                      </a>
                                    )}
                                  </div>
                                ) : null}
                                {seller.email ? (
                                  <div className="flex items-center gap-1.5">
                                    <Mail
                                      className="h-3 w-3 text-[var(--app-text-muted)]"
                                      aria-hidden="true"
                                    />
                                    <a
                                      href={`mailto:${seller.email}`}
                                      className="max-w-[180px] truncate text-[11px] font-medium text-[var(--app-primary-accent)] hover:underline"
                                    >
                                      {seller.email}
                                    </a>
                                  </div>
                                ) : null}
                                {!seller.phone && !seller.email && (
                                  <span className="text-[var(--app-text-muted)]">-</span>
                                )}
                              </div>
                            </td>

                            <td className="px-3 py-3 text-right font-bold text-[var(--app-text-primary)] tabular-nums">
                              {loadingTrx && !stat
                                ? '...'
                                : `${stat?.completedCount || 0}x`}
                            </td>

                            <td className="px-3 py-3 text-right font-extrabold text-[var(--app-danger-text)] tabular-nums">
                              {formatRupiah(stat?.totalSpend || 0, true)}
                            </td>

                            <td className="px-3 py-3 text-[var(--app-text-secondary)]">
                              {stat?.lastTransactionAt
                                ? formatWibDateOnly(stat.lastTransactionAt, lang)
                                : '-'}
                            </td>

                            <td className="py-3 pl-3">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => setDetailSeller(seller)}
                                  title={isId ? 'Detail' : 'Details'}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-border)] hover:bg-[var(--app-card-bg)] hover:text-[var(--app-primary-accent)]"
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFormModalState({ open: true, seller })
                                  }
                                  title="Edit"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-border)] hover:bg-[var(--app-card-bg)] hover:text-[var(--app-primary-accent)]"
                                >
                                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                {isOwnerRole && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(seller)}
                                    title={isId ? 'Hapus' : 'Delete'}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-danger-border)] hover:bg-[var(--app-danger-bg)] hover:text-[var(--app-danger-text)]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="space-y-3 md:hidden">
                  {filteredSellers.map((seller) => {
                    const stat = directoryStats.bySellerId.get(seller.id);
                    const waUrl = formatWhatsAppUrl(seller.phone);
                    return (
                      <div
                        key={seller.id}
                        className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-[var(--app-text-primary)]">
                              {seller.name}
                            </p>
                            {seller.phone && (
                              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)] tabular-nums">
                                {seller.phone}
                              </p>
                            )}
                            {seller.email && (
                              <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--app-primary-accent)]">
                                {seller.email}
                              </p>
                            )}
                          </div>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-[var(--app-success-bg)] px-2 py-1 text-[11px] font-bold text-[var(--app-success-text)]"
                            >
                              WA
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-2.5 text-xs">
                          <div>
                            <p className="text-[10px] font-semibold text-[var(--app-text-muted)]">
                              {isId ? 'Total Pengeluaran' : 'Total Spend'}
                            </p>
                            <p className="font-extrabold text-[var(--app-danger-text)] tabular-nums">
                              {formatRupiah(stat?.totalSpend || 0, true)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-semibold text-[var(--app-text-muted)]">
                              {isId ? 'Transaksi / Terakhir' : 'Orders / Last'}
                            </p>
                            <p className="font-bold text-[var(--app-text-primary)] tabular-nums">
                              {stat?.completedCount || 0}x •{' '}
                              {stat?.lastTransactionAt
                                ? formatWibDateOnly(stat.lastTransactionAt, lang)
                                : '-'}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailSeller(seller)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)]"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            {isId ? 'Detail' : 'Detail'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFormModalState({ open: true, seller })
                            }
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)]"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          {isOwnerRole && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(seller)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 text-xs font-bold text-[var(--app-danger-text)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      <SellerFormModal
        open={formModalState.open}
        seller={formModalState.seller}
        onSubmit={handleSaveSeller}
        onClose={() => setFormModalState({ open: false, seller: null })}
        lang={lang}
      />

      <SellerDetailModal
        seller={activeDetailSeller}
        stat={
          activeDetailSeller
            ? directoryStats.bySellerId.get(activeDetailSeller.id)
            : null
        }
        canDownloadReport={canExport}
        onDownloadSellerReport={handleDownloadSellerReport}
        onEdit={(seller) => {
          setDetailSeller(null);
          setFormModalState({ open: true, seller });
        }}
        onOpenReceipt={(trx) => setReceiptTrx(trx)}
        onClose={() => setDetailSeller(null)}
        lang={lang}
      />

      <SellerDeleteModal
        seller={deleteTarget}
        onConfirm={handleDeleteSeller}
        onClose={() => setDeleteTarget(null)}
        lang={lang}
      />

      {receiptTrx && (
        <ReceiptPreview
          receiptData={receiptTrx}
          isDraft={false}
          outletSettings={outletSettings}
          categoriesMap={categoriesMap}
          onClose={() => setReceiptTrx(null)}
          lang={lang}
          copy={txCopy}
        />
      )}
    </DashboardLayout>
  );
}
