import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  Mail,
  Phone,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import FilterDropdown from '../components/common/FilterDropdown';
import ReceiptPreview from '../components/transactions/ReceiptPreview';
import {
  CustomerDeleteModal,
  CustomerDetailModal,
  CustomerFormModal,
} from '../components/customers/CustomerModals';
import { DASHBOARD_COPY } from '../constants/dashboardData';
import { normalizeRoleKey } from '../constants/permissions';
import { TRANSACTION_COPY } from '../constants/transactionData';
import { useAuth } from '../context/authStore';
import { forceRedirectToLogin, isSessionExpiredError } from '../utils/authSession';
import { useCustomers } from '../hooks/useCustomers';
import { useOutletSettings } from '../hooks/useOutletSettings';
import {
  computeCustomerDirectoryStats,
  CUSTOMER_TYPES,
  fetchCompletedIncomeTransactions,
  formatWhatsAppUrl,
  getCustomerTypeBadgeMeta,
  matchesCustomerSearch,
} from '../services/customerService';
import { exportCustomersCsv } from '../services/exportService';
import { getProducts } from '../services/productService';
import {
  getCategoriesForType,
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import { formatRupiah } from '../utils/currency';
import { formatWibDateOnly } from '../utils/transactionValidation';

const ROUTE_BY_MENU = {
  dashboard: '/dashboard',
  'pos-entry': '/catat-transaksi',
  transactions: '/riwayat-transaksi',
  customers: '/pelanggan',
  inventory: '/menu-inventaris',
  reports: '/laporan-keuangan',
  'outlet-settings': '/pengaturan-gerai',
  'access-control': '/kelola-hak-akses',
  'help-center': '/pusat-bantuan',
};

export default function PelangganPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const isId = lang === 'ID';
  const navigate = useNavigate();
  const { userIdentity, session } = useAuth();
  const activeUserRole = normalizeRoleKey(
    userIdentity?.roleId || session?.role || 'cashier',
  );
  const isOwnerRole = activeUserRole === 'owner';

  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const txCopy = TRANSACTION_COPY[lang] || TRANSACTION_COPY.ID;
  const { settings: outletSettings } = useOutletSettings({ autoFetch: true });

  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );
  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'Reguler' | 'Member' | 'Reseller'
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'highest_spend' | 'most_orders'

  const [completedTransactions, setCompletedTransactions] = useState(() =>
    getRecentTransactions().filter(
      (t) => t.type === 'income' && t.status === 'completed' && !t.isDemoSeed,
    ),
  );
  const [loadingTransactions, setLoadingTransactions] = useState(false);

  const [formModalState, setFormModalState] = useState({
    open: false,
    customer: null,
  });
  const [detailCustomer, setDetailCustomer] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [receiptModalState, setReceiptModalState] = useState(null);

  const refreshTimerRef = useRef(null);

  const loadCompletedTransactions = useCallback(async () => {
    try {
      const rows = await fetchCompletedIncomeTransactions({ period: 'all' });
      setCompletedTransactions(rows);
    } catch (err) {
      if (isSessionExpiredError(err)) {
        void forceRedirectToLogin('session_expired');
      }
    }
  }, []);

  const scheduleTransactionRefresh = useCallback(() => {
    if (refreshTimerRef.current) {
      window.clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = window.setTimeout(() => {
      void loadCompletedTransactions();
    }, 220);
  }, [loadCompletedTransactions]);

  const {
    customers,
    loading: loadingCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
  } = useCustomers({
    enabled: true,
    channelKey: 'customers-directory',
    onTransactionsChanged: scheduleTransactionRefresh,
  });

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setLoadingTransactions(true);
      loadCompletedTransactions().finally(() => {
        if (active) setLoadingTransactions(false);
      });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (refreshTimerRef.current) {
        window.clearTimeout(refreshTimerRef.current);
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [loadCompletedTransactions]);

  const showToast = useCallback((message) => {
    setToastMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage('');
    }, 3800);
  }, []);

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'customers') {
      return;
    }
    const targetRoute = ROUTE_BY_MENU[menuId];
    if (targetRoute) {
      navigate(targetRoute);
      return;
    }
    navigate('/dashboard', { state: { openSection: menuId } });
  };

  const directoryStats = useMemo(
    () => computeCustomerDirectoryStats(customers, completedTransactions),
    [customers, completedTransactions],
  );

  const filteredCustomers = useMemo(() => {
    const activeCustomers = (customers || []).filter(
      (c) => c && c.isActive !== false,
    );
    const q = (searchQuery || topbarSearch).trim();

    const filtered = activeCustomers.filter((cust) => {
      if (typeFilter !== 'all' && cust.customerType !== typeFilter) {
        return false;
      }
      return matchesCustomerSearch(cust, q, { includeAddress: true });
    });

    return [...filtered].sort((a, b) => {
      const statA = directoryStats.byCustomerId.get(a.id);
      const statB = directoryStats.byCustomerId.get(b.id);
      if (sortBy === 'highest_spend') {
        const diff = (statB?.totalSpend || 0) - (statA?.totalSpend || 0);
        if (diff !== 0) return diff;
      }
      if (sortBy === 'most_orders') {
        const diff = (statB?.completedCount || 0) - (statA?.completedCount || 0);
        if (diff !== 0) return diff;
      }
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      return timeB - timeA;
    });
  }, [customers, directoryStats.byCustomerId, searchQuery, sortBy, topbarSearch, typeFilter]);

  const handleSaveCustomer = async (payload) => {
    if (formModalState.customer?.id) {
      const updated = await updateCustomer(formModalState.customer.id, payload, lang);
      if (detailCustomer?.id === updated.id) {
        setDetailCustomer(updated);
      }
      showToast(
        isId
          ? `Profil pelanggan "${updated.name}" berhasil diperbarui.`
          : `Customer "${updated.name}" updated successfully.`,
      );
      return;
    }

    const created = await createCustomer(payload, lang);
    showToast(
      isId
        ? `Pelanggan baru "${created.name}" berhasil ditambahkan.`
        : `New customer "${created.name}" added successfully.`,
    );
  };

  const handleDeleteCustomer = async (customerId) => {
    await deleteCustomer(customerId, lang);
    if (detailCustomer?.id === customerId) {
      setDetailCustomer(null);
    }
    showToast(
      isId
        ? 'Pelanggan dihapus. Riwayat transaksi terdahulu tetap aman.'
        : 'Customer deleted. Existing transaction records remain preserved.',
    );
  };

  const handleExportCustomers = () => {
    if (filteredCustomers.length === 0) {
      showToast(
        isId
          ? 'Belum ada data pelanggan untuk diekspor.'
          : 'No customer data available to export.',
      );
      return;
    }
    const res = exportCustomersCsv(
      filteredCustomers,
      directoryStats.byCustomerId,
      lang,
    );
    showToast(
      isId
        ? `Berhasil mengekspor ${res.exportedCount} pelanggan ke ${res.filename}.`
        : `Exported ${res.exportedCount} customers to ${res.filename}.`,
    );
  };

  const handleOpenReceipt = (trx) => {
    if (!trx) return;
    const allCats = getCategoriesForType(trx.type || 'income');
    const matchedCat = allCats.find((c) => c.id === trx.category);
    const categoryLabel = matchedCat
      ? isId
        ? matchedCat.labelId
        : matchedCat.labelEn
      : isId
        ? trx.categoryBadgeId || trx.category
        : trx.categoryBadgeEn || trx.category;

    setReceiptModalState({
      isDraft: false,
      categoryLabel,
      data: trx,
    });
  };

  const recentTrxList = useMemo(() => getRecentTransactions(), []);
  const topbarTransactions = useMemo(
    () =>
      recentTrxList.slice(0, 12).map((trx) => ({
        id: `#${trx.id}`,
        menu: trx.description,
        customer: trx.customerName || trx.paymentLabel,
        cashier: trx.cashierName || userIdentity?.fullName || 'Kasir',
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [recentTrxList, userIdentity?.fullName],
  );

  const activeDetailCustomer = useMemo(() => {
    if (!detailCustomer) return null;
    return customers.find((c) => c.id === detailCustomer.id) || detailCustomer;
  }, [customers, detailCustomer]);

  const { kpis } = directoryStats;
  const isBusy = loadingCustomers || loadingTransactions;

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="customers"
      onSelectMenu={handleSidebarNavigation}
      onLogout={() => navigate('/login')}
      searchQuery={topbarSearch}
      setSearchQuery={setTopbarSearch}
      transactions={topbarTransactions}
      menus={getProducts()}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications(markAllSharedNotificationsRead())
      }
      onMarkNotificationRead={(id) =>
        setNotifications(markSharedNotificationRead(id))
      }
      onInspectTransaction={(item) => {
        if (item?.rawTransaction) {
          handleOpenReceipt(item.rawTransaction);
        } else {
          navigate('/riwayat-transaksi');
        }
      }}
    >
      <div className="space-y-6">
        {/* Toast notification */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl border border-[var(--app-success-border)] bg-[var(--app-card-bg)] px-4 py-3 text-xs font-bold text-[var(--app-text-primary)] shadow-xl"
          >
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[var(--app-success-text)]"
              aria-hidden="true"
            />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-subtle)] text-[var(--app-primary-accent)]">
                <Users className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-2xl">
                  {isId ? 'Pelanggan' : 'Customers'}
                </h1>
                <p className="text-xs text-[var(--app-text-secondary)]">
                  {isId
                    ? 'Daftar pelanggan, kontak, dan total belanja.'
                    : 'Customer directory, contacts, and total spend.'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCustomers}
              disabled={filteredCustomers.length === 0}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Unduh CSV' : 'Download CSV'}</span>
            </button>
            <button
              type="button"
              onClick={() => setFormModalState({ open: true, customer: null })}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary-accent)] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>{isId ? '+ Tambah Pelanggan' : '+ Add Customer'}</span>
            </button>
          </div>
        </header>

        {/* 1. 4 KPI Cards Realtime */}
        <section
          aria-label={isId ? 'Ringkasan Pelanggan' : 'Customer KPI Summary'}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-[var(--app-shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Total Pelanggan' : 'Total Customers'}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--app-primary-subtle)] text-[var(--app-primary-accent)]">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {kpis.totalCustomers}
            </p>
            <p className="mt-1 text-[11px] text-[var(--app-text-muted)]">
              {isId ? 'Terdaftar di toko' : 'Saved in store'}
            </p>
          </article>

          <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-[var(--app-shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Aktif Bulan Ini' : 'Active This Month'}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {kpis.activeCustomersThisMonth}
            </p>
            <p className="mt-1 text-[11px] text-[var(--app-text-muted)]">
              {isId ? 'Sudah belanja bulan ini' : 'Ordered this month'}
            </p>
          </article>

          <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-[var(--app-shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Transaksi Pelanggan' : 'Customer Orders'}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-300">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {kpis.registeredTransactionsCount}
            </p>
            <p className="mt-1 text-[11px] text-[var(--app-text-muted)]">
              {isId ? 'Pesanan selesai' : 'Completed orders'}
            </p>
          </article>

          <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-[var(--app-shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Pelanggan Teratas' : 'Top Customer'}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-300">
                <Award className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 truncate text-lg font-extrabold text-[var(--app-text-primary)]">
              {kpis.topCustomer ? kpis.topCustomer.name : '-'}
            </p>
            <p className="mt-1 truncate text-[11px] font-semibold text-[var(--app-primary-accent)] tabular-nums">
              {kpis.topCustomer
                ? `${formatRupiah(kpis.topCustomer.totalSpend, true)} • ${kpis.topCustomer.completedCount}x`
                : isId
                  ? 'Belum ada transaksi pelanggan'
                  : 'No customer spend yet'}
            </p>
          </article>
        </section>

        {/* 2. Toolbar & Filter */}
        <section className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-[var(--app-shadow-card)]">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Search */}
            <div className="relative flex-1 lg:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isId
                    ? 'Cari nama, HP, atau email...'
                    : 'Search name, phone, or email...'
                }
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Filter Tipe & Sort */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label={isId ? 'Filter tipe pelanggan' : 'Filter customer type'}
                className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1"
              >
                {['all', ...CUSTOMER_TYPES].map((option) => {
                  const active = typeFilter === option;
                  const label =
                    option === 'all' ? (isId ? 'Semua' : 'All') : option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setTypeFilter(option)}
                      className={`min-h-[30px] rounded-lg px-2.5 text-xs font-bold transition-colors ${
                        active
                          ? 'bg-[var(--app-card-bg)] text-[var(--app-primary-accent)] shadow-2xs'
                          : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <FilterDropdown
                buttonId="customers-sort-select"
                value={sortBy}
                onChange={setSortBy}
                options={[
                  { id: 'newest', label: isId ? 'Terbaru' : 'Newest' },
                  {
                    id: 'highest_spend',
                    label: isId ? 'Belanja Tertinggi' : 'Highest Spend',
                  },
                  {
                    id: 'most_orders',
                    label: isId ? 'Paling Sering' : 'Most Frequent',
                  },
                ]}
                ariaLabel={isId ? 'Urutkan' : 'Sort'}
                lang={lang}
                align="right"
                compact
                className="min-w-[148px]"
              />
            </div>
          </div>

          {/* 3. Desktop Table & Mobile Cards */}
          <div className="mt-4">
            {filteredCustomers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--app-border)] px-4 py-12 text-center">
                <Users
                  className="mx-auto mb-2.5 h-8 w-8 text-[var(--app-text-muted)] opacity-60"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-[var(--app-text-primary)]">
                  {isBusy
                    ? isId
                      ? 'Memuat data pelanggan...'
                      : 'Loading customers...'
                    : customers.length === 0
                      ? isId
                        ? 'Belum ada pelanggan terdaftar'
                        : 'No registered customers yet'
                      : isId
                        ? 'Tidak ada pelanggan yang sesuai dengan filter'
                        : 'No customers match your filter'}
                </p>
                <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
                  {customers.length === 0
                    ? isId
                      ? 'Tambahkan pelanggan pertama agar kasir dapat memilihnya saat transaksi.'
                      : 'Add your first customer so cashiers can pick them during checkout.'
                    : isId
                      ? 'Coba ubah kata kunci pencarian atau pilih filter Semua.'
                      : 'Try adjusting your search query or selecting All types.'}
                </p>
                {customers.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setFormModalState({ open: true, customer: null })}
                    className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary-accent)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? '+ Tambah Pelanggan' : '+ Add Customer'}</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[760px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--app-divider)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
                        <th className="px-3 py-3">{isId ? 'Pelanggan' : 'Customer'}</th>
                        <th className="px-3 py-3">{isId ? 'Kontak' : 'Contact'}</th>
                        <th className="px-3 py-3 text-right">{isId ? 'Pesanan' : 'Orders'}</th>
                        <th className="px-3 py-3 text-right">{isId ? 'Total Belanja' : 'Total Spend'}</th>
                        <th className="px-3 py-3">{isId ? 'Terakhir Belanja' : 'Last Order'}</th>
                        <th className="px-3 py-3 text-right">{isId ? 'Aksi' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--app-divider)]">
                      {filteredCustomers.map((cust) => {
                        const stat = directoryStats.byCustomerId.get(cust.id);
                        const badgeMeta = getCustomerTypeBadgeMeta(cust.customerType, lang);
                        const waUrl = formatWhatsAppUrl(cust.phone);
                        const completedCount = stat?.completedCount || 0;
                        const totalSpend = stat?.totalSpend || 0;
                        const lastDate = stat?.lastTransactionAt
                          ? formatWibDateOnly(stat.lastTransactionAt, lang)
                          : '-';

                        return (
                          <tr
                            key={cust.id}
                            className="group transition-colors hover:bg-[var(--app-surface-secondary)]/55"
                          >
                            <td className="px-3 py-3 align-middle">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setDetailCustomer(cust)}
                                  className="text-left text-xs font-extrabold text-[var(--app-text-primary)] hover:text-[var(--app-primary-accent)] hover:underline"
                                >
                                  {cust.name}
                                </button>
                                <span
                                  className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${badgeMeta.badgeClass}`}
                                >
                                  {badgeMeta.label}
                                </span>
                              </div>
                              {cust.address && (
                                <p className="mt-0.5 max-w-[260px] truncate text-[11px] text-[var(--app-text-muted)]">
                                  {cust.address}
                                </p>
                              )}
                            </td>

                            <td className="px-3 py-3 align-middle">
                              {cust.phone || cust.email ? (
                                <div className="space-y-1">
                                  {cust.phone && (
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-semibold text-[var(--app-text-primary)] tabular-nums">
                                        {cust.phone}
                                      </span>
                                      {waUrl && (
                                        <a
                                          href={waUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          title={isId ? 'Hubungi via WhatsApp' : 'Chat on WhatsApp'}
                                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
                                        >
                                          <span>WA</span>
                                          <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                                        </a>
                                      )}
                                    </div>
                                  )}
                                  {cust.email && (
                                    <a
                                      href={`mailto:${cust.email}`}
                                      className="inline-flex max-w-[230px] items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-secondary)] hover:text-[var(--app-primary-accent)] hover:underline"
                                    >
                                      <Mail className="h-3 w-3 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
                                      <span className="truncate">{cust.email}</span>
                                    </a>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-[var(--app-text-muted)]">-</span>
                              )}
                            </td>

                            <td className="px-3 py-3 text-right align-middle text-xs font-bold text-[var(--app-text-primary)] tabular-nums">
                              {completedCount}x
                            </td>

                            <td className="px-3 py-3 text-right align-middle text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                              {formatRupiah(totalSpend, true)}
                            </td>

                            <td className="px-3 py-3 align-middle text-xs text-[var(--app-text-secondary)] tabular-nums">
                              {lastDate}
                            </td>

                            <td className="px-3 py-3 text-right align-middle">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailCustomer(cust)}
                                  title={isId ? 'Detail & Riwayat' : 'Details & History'}
                                  aria-label={isId ? `Detail ${cust.name}` : `Details for ${cust.name}`}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 text-[11px] font-bold text-[var(--app-text-secondary)] hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)]"
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{isId ? 'Detail' : 'Detail'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFormModalState({ open: true, customer: cust })
                                  }
                                  title={isId ? 'Edit' : 'Edit'}
                                  aria-label={isId ? `Edit ${cust.name}` : `Edit ${cust.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)]"
                                >
                                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                {isOwnerRole && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(cust)}
                                    title={isId ? 'Hapus' : 'Delete'}
                                    aria-label={isId ? `Hapus ${cust.name}` : `Delete ${cust.name}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-muted)] hover:border-[var(--app-danger-border)] hover:bg-[var(--app-danger-bg)] hover:text-[var(--app-danger-text)]"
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

                {/* Mobile Card List */}
                <div className="space-y-2.5 md:hidden">
                  {filteredCustomers.map((cust) => {
                    const stat = directoryStats.byCustomerId.get(cust.id);
                    const badgeMeta = getCustomerTypeBadgeMeta(cust.customerType, lang);
                    const waUrl = formatWhatsAppUrl(cust.phone);
                    const completedCount = stat?.completedCount || 0;
                    const totalSpend = stat?.totalSpend || 0;
                    const lastDate = stat?.lastTransactionAt
                      ? formatWibDateOnly(stat.lastTransactionAt, lang)
                      : '-';

                    return (
                      <article
                        key={cust.id}
                        className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/35 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="truncate text-sm font-extrabold text-[var(--app-text-primary)]">
                                {cust.name}
                              </h3>
                              <span
                                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${badgeMeta.badgeClass}`}
                              >
                                {badgeMeta.label}
                              </span>
                            </div>
                            {cust.phone || cust.email ? (
                              <div className="mt-1 space-y-1">
                                {cust.phone && (
                                  <div className="flex items-center gap-2 text-xs text-[var(--app-text-secondary)] tabular-nums">
                                    <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span>{cust.phone}</span>
                                    {waUrl && (
                                      <a
                                        href={waUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-0.5 rounded bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                                      >
                                        <span>WA</span>
                                        <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                                      </a>
                                    )}
                                  </div>
                                )}
                                {cust.email && (
                                  <a
                                    href={`mailto:${cust.email}`}
                                    className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-secondary)] hover:text-[var(--app-primary-accent)] hover:underline"
                                  >
                                    <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{cust.email}</span>
                                  </a>
                                )}
                              </div>
                            ) : (
                              <p className="mt-1 text-[11px] text-[var(--app-text-muted)]">
                                {isId ? 'Tanpa kontak' : 'No contact'}
                              </p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                              {formatRupiah(totalSpend, true)}
                            </p>
                            <p className="text-[11px] text-[var(--app-text-muted)] tabular-nums">
                              {completedCount}x • {lastDate}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-end gap-2 border-t border-[var(--app-divider)] pt-2.5">
                          <button
                            type="button"
                            onClick={() => setDetailCustomer(cust)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 text-[11px] font-bold text-[var(--app-text-primary)]"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Detail' : 'Detail'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFormModalState({ open: true, customer: cust })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 text-[11px] font-bold text-[var(--app-text-secondary)]"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Edit' : 'Edit'}</span>
                          </button>
                          {isOwnerRole && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(cust)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-2.5 text-[11px] font-bold text-[var(--app-danger-text)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isId ? 'Hapus' : 'Delete'}</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </section>

        {/* Modals */}
        <CustomerFormModal
          open={formModalState.open}
          customer={formModalState.customer}
          onSubmit={handleSaveCustomer}
          onClose={() => setFormModalState({ open: false, customer: null })}
          lang={lang}
        />

        <CustomerDeleteModal
          open={Boolean(deleteTarget)}
          customer={deleteTarget}
          onConfirm={handleDeleteCustomer}
          onClose={() => setDeleteTarget(null)}
          lang={lang}
        />

        <CustomerDetailModal
          open={Boolean(activeDetailCustomer)}
          customer={activeDetailCustomer}
          stats={
            activeDetailCustomer
              ? directoryStats.byCustomerId.get(activeDetailCustomer.id)
              : null
          }
          onSelectTransactionReceipt={handleOpenReceipt}
          onEdit={(cust) => setFormModalState({ open: true, customer: cust })}
          onClose={() => setDetailCustomer(null)}
          lang={lang}
        />

        <ReceiptPreview
          lang={lang}
          copy={txCopy}
          receiptData={receiptModalState?.data || null}
          categoryLabel={receiptModalState?.categoryLabel || ''}
          outletSettings={outletSettings}
          isDraft={false}
          onClose={() => setReceiptModalState(null)}
        />
      </div>
    </DashboardLayout>
  );
}
