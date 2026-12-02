import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  History,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import TransactionForm from '../components/transactions/TransactionForm';
import CashRegisterSummary from '../components/transactions/CashRegisterSummary';
import RecentTransactions from '../components/transactions/RecentTransactions';
import ReceiptPreview from '../components/transactions/ReceiptPreview';
import { DASHBOARD_COPY } from '../constants/dashboardData';
import {
  fetchProducts,
  getProducts,
  PRODUCTS_UPDATED_EVENT,
} from '../services/productService';
import { fetchInventoryOverview } from '../services/inventoryService';
import { fetchRecipes } from '../services/recipeService';
import {
  fetchLatestDashboardTransactions,
  invalidateDashboardAnalyticsCache,
} from '../services/dashboardService';
import {
  CASHIER_SOP_ITEMS,
  NON_CASH_ACCOUNTS,
  OUTLET_CASHIER_SESSION,
  TRANSACTION_CATEGORIES,
  TRANSACTION_COPY,
} from '../constants/transactionData';
import { getCategoryIconName } from '../utils/categoryIcons';
import {
  addCustomCategory,
  createTransaction,
  getCategoriesForType,
  getCustomCategories,
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import {
  fetchCashRegisterData,
  getCashRegisterSummary,
  getShiftConfig,
  updateOpeningCashBalance,
} from '../services/cashRegisterService';
import { DATA_SYNC_EVENT } from '../lib/workspaceSync';
import { useAuth } from '../context/authStore';
import { normalizeRoleKey } from '../constants/permissions';
import { useOutletSettings } from '../hooks/useOutletSettings';
import { formatRupiah } from '../utils/currency';
import { getCurrentWibDateTimeLocal } from '../utils/transactionValidation';

function createInitialFormState(initialType = 'income') {
  const isExpense = initialType === 'expense';
  return {
    type: isExpense ? 'expense' : 'income',
    amount: 0,
    transactionDate: getCurrentWibDateTimeLocal(),
    category: isExpense ? 'Bahan Baku' : 'Penjualan Brownies',
    menuItemId: null,
    productName: '',
    qty: 1,
    unitPrice: null,
    discountAmount: 0,
    discountLabel: '',
    subtotalAmount: 0,
    channel: isExpense ? null : 'Toko Fisik',
    description: '',
    paymentMethod: 'Tunai',
    paymentAccountId: null,
    paymentStatus: 'Lunas',
    paymentReference: '',
    receiptNumber: '',
    customerName: '',
    notes: '',
    menuItems: [],
  };
}

function createClearedFormState(flowType = 'income') {
  return createInitialFormState(flowType);
}

function TransactionPageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat halaman catat transaksi"
      className="grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      <div className="surface-card h-[540px] animate-pulse rounded-2xl p-6 lg:col-span-8" />
      <div className="space-y-5 lg:col-span-4">
        <div className="surface-card h-[240px] animate-pulse rounded-2xl p-6" />
        <div className="surface-card h-[240px] animate-pulse rounded-2xl p-6" />
      </div>
    </div>
  );
}

function SimpleDialog({ titleId, title, onClose, children }) {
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
      aria-labelledby={titleId}
    >
      <div
        className="fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-3xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-5 shadow-xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--tx-divider)] pb-3">
          <h3
            id={titleId}
            className="text-base font-extrabold text-[var(--tx-text-primary)]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--tx-text-secondary)] transition-colors hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function CatatTransaksiPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { userIdentity, session } = useAuth();
  const activeUserRole = normalizeRoleKey(
    userIdentity?.roleId || session?.role || 'cashier',
  );
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const copy = TRANSACTION_COPY[lang] || TRANSACTION_COPY.ID;
  const { settings: liveSettings, error: settingsError } = useOutletSettings({
    autoFetch: true,
  });

  const [uiState, setUiState] = useState('ready');
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );

  const [transactions, setTransactions] = useState(() => getRecentTransactions());
  const [catalogProducts, setCatalogProducts] = useState(() => getProducts());
  const [shiftConfig, setShiftConfig] = useState(() => getShiftConfig());

  const [customCategories, setCustomCategories] = useState(() =>
    getCustomCategories(),
  );
  const [formData, setFormData] = useState(() => {
    const queryType = new URLSearchParams(location.search).get('type');
    const requestedType = location.state?.initialType || queryType || 'income';
    return createInitialFormState(requestedType);
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [toastState, setToastState] = useState(null);

  const [receiptModalState, setReceiptModalState] = useState(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [sopModalOpen, setSopModalOpen] = useState(false);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);

  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, savedTransaction = null) => {
    setToastState({ message, savedTransaction });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, 5200);
  }, []);

  useEffect(() => {
    const syncProducts = (event) => {
      setCatalogProducts(
        Array.isArray(event?.detail) ? event.detail : getProducts(),
      );
    };
    const syncWorkspace = () => {
      setTransactions(getRecentTransactions());
      setCatalogProducts(getProducts());
      setShiftConfig(getShiftConfig());
      setCustomCategories(getCustomCategories());
      setNotifications(getSharedNotifications());
    };
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
    window.addEventListener(DATA_SYNC_EVENT, syncWorkspace);

    let active = true;
    Promise.all([
      fetchProducts(),
      fetchRecipes().catch(() => null),
      fetchInventoryOverview().catch(() => null),
      fetchLatestDashboardTransactions(10).catch(() => null),
      fetchCashRegisterData().catch(() => null),
    ])
      .then(() => {
        if (active) syncWorkspace();
      })
      .catch((err) => {
        if (active) {
          setSubmitError(
            err?.message ||
              (lang === 'ID'
                ? 'Gagal menyinkronkan data transaksi dari database Supabase.'
                : 'Failed to sync transaction data from Supabase database.'),
          );
        }
      });

    return () => {
      active = false;
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
      window.removeEventListener(DATA_SYNC_EVENT, syncWorkspace);
    };
  }, [lang]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const topbarMenus = useMemo(
    () =>
      catalogProducts.map((p) => ({
        id: p.id,
        name: p.name,
        price: p.sellingPrice,
        rawProduct: p,
      })),
    [catalogProducts],
  );

  const dynamicProductCategories = useMemo(() => {
    const baseIncome = TRANSACTION_CATEGORIES.income || [];
    const customIncome = customCategories.income || [];
    const seen = new Set(
      [...baseIncome, ...customIncome].map((c) => String(c.id).toLowerCase()),
    );
    const derived = [];

    for (const prod of catalogProducts) {
      if (prod.isActive === false) continue;
      const catName = String(
        prod.category || prod.categoryId || (prod.name ? `Penjualan ${prod.name}` : ''),
      ).trim();
      if (!catName || seen.has(catName.toLowerCase())) continue;
      seen.add(catName.toLowerCase());
      derived.push({
        id: catName,
        productName: prod.name,
        defaultPrice: prod.sellingPrice,
        labelId: catName,
        labelEn: catName,
        badgeId: catName,
        badgeEn: catName,
        icon: getCategoryIconName(catName, 'income'),
      });
    }
    return derived;
  }, [catalogProducts, customCategories]);

  const activeCategories = useMemo(
    () =>
      formData.type === 'income'
        ? [
            ...(TRANSACTION_CATEGORIES.income || []),
            ...dynamicProductCategories,
            ...(customCategories.income || []),
          ]
        : [
            ...(TRANSACTION_CATEGORIES.expense || []),
            ...(customCategories.expense || []),
          ],
    [formData.type, dynamicProductCategories, customCategories],
  );

  const allCategoriesMap = useMemo(() => {
    const combined = [
      ...TRANSACTION_CATEGORIES.income,
      ...dynamicProductCategories,
      ...(customCategories.income || []),
      ...TRANSACTION_CATEGORIES.expense,
      ...(customCategories.expense || []),
    ];
    const map = {};
    for (const cat of combined) {
      map[cat.id] = cat;
    }
    return map;
  }, [dynamicProductCategories, customCategories]);

  const effectiveTransactions = useMemo(
    () => (uiState === 'empty' ? [] : transactions),
    [uiState, transactions],
  );

  const effectiveShiftConfig = useMemo(
    () =>
      uiState === 'empty'
        ? { ...shiftConfig, openingCashBalance: null, includePriorBaseline: false }
        : shiftConfig,
    [uiState, shiftConfig],
  );

  const cashSummary = useMemo(
    () => getCashRegisterSummary(effectiveTransactions, effectiveShiftConfig),
    [effectiveTransactions, effectiveShiftConfig],
  );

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

  const isFormDirty = useMemo(
    () =>
      Boolean(
        formData.amount > 0 ||
          formData.productName ||
          formData.description.trim() ||
          formData.receiptNumber.trim() ||
          formData.customerName.trim() ||
          formData.notes.trim(),
      ),
    [formData],
  );

  const handleChangeFormData = (patch) => {
    setFormData((prev) => {
      const next = { ...prev, ...patch };
      if (patch.type && patch.type !== prev.type) {
        const nextList = getCategoriesForType(patch.type);
        next.category = nextList[0]?.id || '';
        next.menuItems = [];
        next.menuItemId = null;
        next.productName = '';
        next.qty = 1;
        next.unitPrice = null;
        next.discountAmount = 0;
        next.discountLabel = '';
        next.subtotalAmount = 0;
        next.amount = 0;
        next.description = '';
        next.channel = patch.type === 'income' ? 'Toko Fisik' : null;
        if (patch.type === 'expense' && next.paymentMethod === 'ShopeePay/Transfer Shopee') {
          next.paymentMethod = 'Tunai';
          next.paymentAccountId = null;
        }
      }
      return next;
    });
  };

  const handleAddCategory = (type, name) => {
    const created = addCustomCategory(type, name, name);
    setCustomCategories(getCustomCategories());
    return created;
  };

  const handleSubmitTransaction = async ({ openReceiptOnSuccess = false } = {}) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError('');

    try {
      const discountEnabled =
        liveSettings?.discount?.enabled !== undefined
          ? liveSettings.discount.enabled !== false
          : liveSettings?.discountEnabled !== false;
      const allowCashierManual =
        liveSettings?.discount?.allowCashierManual !== undefined
          ? liveSettings.discount.allowCashierManual !== false
          : liveSettings?.allowCashierManualDiscount !== false;
      const defaultDiscountValue = Number(liveSettings?.discount?.defaultValue ?? 0);
      const hasAutoDiscount = discountEnabled && defaultDiscountValue > 0;
      const canApplyDiscount =
        formData.type === 'income' &&
        discountEnabled &&
        (activeUserRole === 'owner' || allowCashierManual || hasAutoDiscount);

      const safeDiscountAmount = canApplyDiscount
        ? Math.max(0, Math.round(Number(formData.discountAmount) || 0))
        : 0;
      const resolvedSubtotal =
        Number(formData.subtotalAmount) > 0
          ? Math.round(Number(formData.subtotalAmount))
          : Math.round(Number(formData.amount) || 0) +
            Math.max(0, Math.round(Number(formData.discountAmount) || 0));
      const safeTotalAmount = canApplyDiscount
        ? Math.max(0, Math.round(Number(formData.amount) || 0))
        : resolvedSubtotal;

      const result = await createTransaction({
        ...formData,
        amount: safeTotalAmount,
        subtotalAmount: resolvedSubtotal,
        discountAmount: safeDiscountAmount,
        discountLabel: canApplyDiscount ? formData.discountLabel : '',
        transactionDate: getCurrentWibDateTimeLocal(),
      });
      setTransactions(result.transactions);
      setCatalogProducts(getProducts());
      setShiftConfig(getShiftConfig());
      setNotifications(getSharedNotifications());
      invalidateDashboardAnalyticsCache();
      if (uiState === 'empty') {
        setUiState('ready');
      }

      const saved = result.transaction;
      const officialDocNo =
        saved.invoiceNumber ||
        saved.transactionCode ||
        saved.receiptNumber ||
        saved.id;
      const amountText = formatRupiah(saved.amount, true);
      const deductedCount = result.inventoryDeduction?.consumedRecords?.length || 0;
      const prodDeducted = result.productStockMutation?.deducted || 0;
      const stockParts = [];
      if (prodDeducted > 0) {
        stockParts.push(
          lang === 'ID'
            ? `Stok ${result.productStockMutation.productName} berkurang ${prodDeducted} pcs.`
            : `${result.productStockMutation.productName} stock reduced by ${prodDeducted} pcs.`,
        );
      }
      if (deductedCount > 0) {
        stockParts.push(
          lang === 'ID'
            ? `Stok ${deductedCount} bahan resep otomatis terpotong.`
            : `${deductedCount} recipe ingredients deducted.`,
        );
      }
      const stockSuffix = stockParts.length > 0 ? ` ${stockParts.join(' ')}` : '';
      showToast(
        (lang === 'ID'
          ? `Transaksi ${officialDocNo} (${amountText} via ${saved.paymentLabel}) berhasil dicatat.`
          : `Transaction ${officialDocNo} (${amountText} via ${saved.paymentLabel}) saved.`) +
          stockSuffix,
        saved,
      );

      setFormData(createClearedFormState(saved.type));
      if (openReceiptOnSuccess) {
        handleOpenSavedReceipt(saved);
      }
    } catch (err) {
      setSubmitError(
        err?.message ||
          (lang === 'ID'
            ? 'Gagal menyimpan transaksi. Data formulir tetap dipertahankan agar Anda dapat mencoba lagi.'
            : 'Failed to save transaction. Your form values were preserved so you can retry.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmReset = () => {
    setFormData((prev) => createClearedFormState(prev.type));
    setSubmitError('');
    setResetConfirmOpen(false);
    showToast(
      lang === 'ID'
        ? 'Formulir dikembalikan ke kondisi awal.'
        : 'Transaction form reset to initial defaults.',
    );
  };

  const handleRequestReset = () => {
    if (isFormDirty || formData.amount > 0) {
      setResetConfirmOpen(true);
    } else {
      handleConfirmReset();
    }
  };

  const handleCancelPage = () => {
    if (isFormDirty) {
      setLeaveConfirmOpen(true);
    } else {
      navigate('/dashboard');
    }
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'pos-entry') {
      setUiState('ready');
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
    if (menuId === 'dashboard') {
      navigate('/dashboard');
      return;
    }
    navigate('/dashboard', { state: { openSection: menuId } });
  };

  const handleOpenDraftReceipt = () => {
    const accountObj = NON_CASH_ACCOUNTS.find(
      (acc) => acc.id === formData.paymentAccountId,
    );
    const paymentLabel =
      formData.paymentMethod === 'Tunai' || formData.paymentMethod === 'cash'
        ? lang === 'ID'
          ? 'Tunai (Laci Kasir)'
          : 'Cash (Drawer)'
        : formData.paymentMethod === 'ShopeePay/Transfer Shopee'
          ? 'ShopeePay / Transfer Shopee'
          : accountObj
            ? accountObj.shortLabel
            : 'Transfer Bank';

    const catObj = allCategoriesMap[formData.category];
    const discountEnabled =
      liveSettings?.discount?.enabled !== undefined
        ? liveSettings.discount.enabled !== false
        : liveSettings?.discountEnabled !== false;
    const allowCashierManual =
      liveSettings?.discount?.allowCashierManual !== undefined
        ? liveSettings.discount.allowCashierManual !== false
        : liveSettings?.allowCashierManualDiscount !== false;
    const defaultDiscountValue = Number(liveSettings?.discount?.defaultValue ?? 0);
    const hasAutoDiscount = discountEnabled && defaultDiscountValue > 0;
    const canApplyDiscount =
      formData.type === 'income' &&
      discountEnabled &&
      (activeUserRole === 'owner' || allowCashierManual || hasAutoDiscount);

    const rawDiscount = Math.max(0, Math.round(Number(formData.discountAmount) || 0));
    const discountAmount = canApplyDiscount ? rawDiscount : 0;
    const rawSubtotal = Math.max(
      0,
      Math.round(Number(formData.subtotalAmount) || Number(formData.amount) + rawDiscount),
    );
    const numericAmount = canApplyDiscount
      ? Math.max(0, Math.round(Number(formData.amount) || 0))
      : rawSubtotal;
    const subtotalAmount = Math.max(numericAmount, rawSubtotal);

    setReceiptModalState({
      isDraft: true,
      categoryLabel: catObj
        ? lang === 'ID'
          ? catObj.labelId
          : catObj.labelEn
        : '-',
      data: {
        ...formData,
        discountAmount,
        discountLabel: discountAmount > 0 ? formData.discountLabel : '',
        subtotalAmount,
        totalAmount: numericAmount,
        amount: numericAmount,
        transactionDate: getCurrentWibDateTimeLocal(),
        paymentLabel,
        cashierName: liveSettings?.owner?.name || OUTLET_CASHIER_SESSION.cashierName,
      },
    });
  };

  const handleOpenSavedReceipt = (trx) => {
    const catObj = allCategoriesMap[trx.category];
    const catLabel = catObj
      ? lang === 'ID'
        ? catObj.labelId
        : catObj.labelEn
      : lang === 'ID'
        ? trx.categoryBadgeId
        : trx.categoryBadgeEn;

    setReceiptModalState({
      isDraft: false,
      categoryLabel: catLabel,
      data: trx,
    });
  };

  const handleUpdateOpeningCash = (amountOrNull) => {
    const updated = updateOpeningCashBalance(amountOrNull);
    setShiftConfig(updated);
    if (uiState === 'empty' && amountOrNull !== null) {
      setUiState('ready');
    }
    showToast(
      amountOrNull === null
        ? lang === 'ID'
          ? 'Laci kas ditandai belum dibuka.'
          : 'Drawer marked as not opened yet.'
        : lang === 'ID'
          ? `Saldo awal kas laci diatur ke ${formatRupiah(amountOrNull, true)}.`
          : `Opening drawer cash set to ${formatRupiah(amountOrNull, true)}.`,
    );
  };

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body:
        lang === 'ID'
          ? 'Gunakan menu Pemasukan untuk setiap penjualan di meja kasir, dan menu Pengeluaran untuk kas keluar operasional seperti bahan baku mendadak. Periksa ulang metode pembayaran agar transaksi transfer bank tidak masuk ke perhitungan kas fisik laci.'
          : 'Use Income for all store sales and Expense for operational costs such as urgent ingredient purchases. Verify payment methods so bank transfers never mix with physical drawer cash.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body:
        lang === 'ID'
          ? 'Pada mode demo frontend ini, data transaksi disimpan di penyimpanan lokal browser (localStorage) pada perangkat Anda. Ketika dihubungkan ke backend API, seluruh transaksi dikirim melalui endpoint terenkripsi dengan audit kasir.'
          : 'In this frontend demo mode, transactions are stored locally in your browser localStorage. Once connected to the backend API, entries are transmitted over authenticated endpoints with cashier audit logs.',
    },
  };

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="pos-entry"
      onSelectMenu={handleSidebarNavigation}
      onLogout={() => navigate('/login')}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      transactions={topbarTransactions}
      menus={topbarMenus}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications(markAllSharedNotificationsRead())
      }
      onMarkNotificationRead={(id) =>
        setNotifications(markSharedNotificationRead(id))
      }
      onInspectTransaction={(item) => {
        if (item?.rawTransaction) {
          handleOpenSavedReceipt(item.rawTransaction);
        }
      }}
      onOpenRecipeModal={() => navigate('/menu-inventaris')}
      onInspectStaff={() =>
        navigate('/dashboard', { state: { openSection: 'staff' } })
      }
      uiState={uiState}
      onChangeUiState={setUiState}
      scrollAreaClassName="bg-[var(--app-page-bg)]"
    >
      <div className="transaction-page text-[var(--tx-text-primary)]">
      {/* Toast Feedback */}
      {toastState && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] px-4 py-3 text-xs font-semibold text-[var(--tx-success-text)] shadow-2xs"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[var(--tx-success-text)]"
              aria-hidden="true"
            />
            <span>{toastState.message}</span>
          </div>
          <div className="flex items-center gap-2">
            {toastState.savedTransaction && (
              <button
                type="button"
                onClick={() => handleOpenSavedReceipt(toastState.savedTransaction)}
                className="rounded-lg border border-[var(--tx-success-border)] bg-[var(--tx-card-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--tx-success-text)] transition-colors hover:bg-[var(--tx-surface-secondary)]"
              >
                {lang === 'ID' ? 'Lihat Slip' : 'View Slip'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setToastState(null)}
              aria-label={lang === 'ID' ? 'Tutup notifikasi' : 'Dismiss notification'}
              className="rounded-lg p-1 transition-colors hover:bg-[var(--tx-surface-secondary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Page Header */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h1 className="text-xl font-extrabold tracking-tight text-[var(--tx-text-primary)] sm:text-2xl">
            {copy.pageTitle}
          </h1>
          <span className="inline-flex items-center rounded-full border border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--tx-success-text)]">
            {lang === 'ID'
              ? liveSettings?.pos?.stationBadgeId || OUTLET_CASHIER_SESSION.cashierStationBadgeId
              : liveSettings?.pos?.stationBadgeEn || OUTLET_CASHIER_SESSION.cashierStationBadgeEn}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/riwayat-transaksi')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <History className="h-3.5 w-3.5 text-[var(--tx-text-secondary)]" aria-hidden="true" />
            <span>{copy.viewHistoryBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setSopModalOpen(true)}
            aria-label={copy.openSopBtn}
            title={copy.openSopBtn}
            className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-secondary)] transition-colors hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleCancelPage}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[var(--tx-text-secondary)]" aria-hidden="true" />
            <span>{copy.cancelBtn}</span>
          </button>
        </div>
      </header>

      {/* UI States (R-27) */}
      {uiState === 'loading' && <TransactionPageSkeleton />}

      {uiState === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-3xl border border-[var(--tx-danger-border)] bg-[var(--tx-card-bg)] px-6 py-14 text-center shadow-2xs"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-[var(--tx-text-primary)]">
            {lang === 'ID'
              ? 'Gagal memuat layanan pencatatan kasir'
              : 'Unable to load cashier recording service'}
          </h2>
          <p className="mt-1 max-w-md text-xs text-[var(--tx-text-secondary)]">
            {lang === 'ID'
              ? 'Koneksi ke buku kas gerai terganggu sementara. Muat ulang untuk melanjutkan pencatatan transaksi.'
              : 'Temporary connection issue with the outlet ledger. Retry to continue recording transactions.'}
          </p>
          <button
            type="button"
            onClick={() => setUiState('ready')}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--tx-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{shellCopy.retryBtn}</span>
          </button>
        </section>
      )}

      {(uiState === 'ready' || uiState === 'empty') && (
        <>
          {uiState === 'empty' && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--tx-warning-border)] bg-[var(--tx-warning-bg)] px-4 py-3 text-xs font-semibold text-[var(--tx-warning-text)]">
              <span>
                {lang === 'ID'
                  ? 'Mode Simulasi Kosong aktif: laci kasir belum dibuka dan riwayat transaksi masih kosong.'
                  : 'Empty Simulation Mode active: drawer is unopened and recent history is empty.'}
              </span>
              <button
                type="button"
                onClick={() => setUiState('ready')}
                className="rounded-xl bg-[var(--tx-primary)] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)]"
              >
                {lang === 'ID' ? 'Kembalikan Data Demo' : 'Restore Demo Data'}
              </button>
            </div>
          )}

          {/* Main 2-column POS Layout */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Left Column (~67%): Main Transaction Form */}
            <div className="lg:col-span-8">
              <TransactionForm
                formData={formData}
                onChangeFormData={handleChangeFormData}
                categories={activeCategories}
                onAddCategory={handleAddCategory}
                existingTransactions={effectiveTransactions}
                onSubmitTransaction={handleSubmitTransaction}
                onSaveAndPrint={() =>
                  handleSubmitTransaction({ openReceiptOnSuccess: true })
                }
                onPreviewReceipt={handleOpenDraftReceipt}
                onRequestReset={handleRequestReset}
                onResetDirect={handleConfirmReset}
                isSubmitting={isSubmitting}
                submitError={submitError || settingsError}
                onClearSubmitError={() => setSubmitError('')}
                discountSettings={liveSettings?.discount}
                userRole={activeUserRole}
                lang={lang}
                copy={copy}
              />
            </div>

            {/* Right Column (~33%): Cash Register & Recent Transactions */}
            <aside
              aria-label={
                lang === 'ID'
                  ? 'Ringkasan Kas dan Aktivitas Terakhir'
                  : 'Cash Register Summary and Recent Activity'
              }
              className="space-y-5 lg:col-span-4"
            >
              <CashRegisterSummary
                summary={cashSummary}
                onUpdateOpeningCash={handleUpdateOpeningCash}
                lang={lang}
                copy={copy}
              />

              <RecentTransactions
                transactions={effectiveTransactions}
                onViewAll={() => navigate('/riwayat-transaksi')}
                onSelectTransaction={handleOpenSavedReceipt}
                copy={copy}
              />
            </aside>
          </div>
        </>
      )}

      {/* Page Footer */}
      <footer className="mt-10 flex flex-col gap-3 border-t border-[var(--tx-divider)] pt-5 text-xs text-[var(--tx-text-secondary)] sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-bold text-[var(--tx-text-primary)]">
            {copy.footerBrand}
          </span>{' '}
          {copy.footerCopyright}
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setFooterInfoTopic('guide')}
            className="font-medium transition-colors hover:text-[var(--tx-primary-accent)] hover:underline"
          >
            {copy.footerGuide}
          </button>
          <button
            type="button"
            onClick={() => setFooterInfoTopic('privacy')}
            className="font-medium transition-colors hover:text-[var(--tx-primary-accent)] hover:underline"
          >
            {copy.footerPrivacy}
          </button>
        </div>
      </footer>

      {/* Receipt Preview & Print Modal */}
      {receiptModalState && (
        <ReceiptPreview
          receiptData={receiptModalState.data}
          isDraft={receiptModalState.isDraft}
          categoryLabel={receiptModalState.categoryLabel}
          onClose={() => setReceiptModalState(null)}
          lang={lang}
        />
      )}

      {/* Reset Confirmation Modal */}
      {resetConfirmOpen && (
        <SimpleDialog
          titleId="reset-confirm-title"
          title={
            lang === 'ID'
              ? 'Konfirmasi Reset Formulir'
              : 'Confirm Form Reset'
          }
          onClose={() => setResetConfirmOpen(false)}
        >
          <p className="text-xs leading-relaxed text-[var(--tx-text-secondary)]">
            {lang === 'ID'
              ? 'Seluruh isian transaksi yang belum disimpan akan dikosongkan dan formulir dikembalikan ke kondisi awal. Lanjutkan reset?'
              : 'All unsaved transaction entries will be cleared and the form will return to its initial state. Continue?'}
          </p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setResetConfirmOpen(false)}
              className="min-h-[40px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-4 py-2 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)]"
            >
              {lang === 'ID' ? 'Kembali Mengisi' : 'Keep Editing'}
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[var(--app-danger-solid)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--app-danger-solid-hover)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'ID' ? 'Ya, Reset Formulir' : 'Yes, Reset Form'}</span>
            </button>
          </div>
        </SimpleDialog>
      )}

      {/* Leave Unsaved Confirmation Modal */}
      {leaveConfirmOpen && (
        <SimpleDialog
          titleId="leave-confirm-title"
          title={
            lang === 'ID'
              ? 'Tinggalkan Pencatatan Transaksi?'
              : 'Leave Transaction Entry?'
          }
          onClose={() => setLeaveConfirmOpen(false)}
        >
          <p className="text-xs leading-relaxed text-[var(--tx-text-secondary)]">
            {lang === 'ID'
              ? 'Anda memiliki data formulir yang belum disimpan. Jika kembali ke Dashboard sekarang, isian tersebut akan hilang.'
              : 'You have unsaved form data. Returning to the Dashboard now will discard these entries.'}
          </p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setLeaveConfirmOpen(false)}
              className="min-h-[40px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-4 py-2 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)]"
            >
              {lang === 'ID' ? 'Lanjutkan Input' : 'Stay on Form'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="min-h-[40px] rounded-xl bg-[var(--tx-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)]"
            >
              {lang === 'ID' ? 'Kembali ke Dashboard' : 'Back to Dashboard'}
            </button>
          </div>
        </SimpleDialog>
      )}

      {/* Cashier SOP Modal */}
      {sopModalOpen && (
        <SimpleDialog
          titleId="cashier-sop-title"
          title={
            lang === 'ID'
              ? 'SOP Kasir UMKM PumpkinutFood'
              : 'PumpkinutFood SME Cashier SOP'
          }
          onClose={() => setSopModalOpen(false)}
        >
          <div className="space-y-3">
            {(CASHIER_SOP_ITEMS[lang] || CASHIER_SOP_ITEMS.ID).map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-3.5"
              >
                <p className="flex items-center gap-2 text-xs font-extrabold text-[var(--tx-text-primary)]">
                  <BookOpen
                    className="h-3.5 w-3.5 text-[var(--tx-primary-accent)]"
                    aria-hidden="true"
                  />
                  <span>{item.title}</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--tx-text-secondary)]">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => setSopModalOpen(false)}
              className="min-h-[40px] rounded-xl bg-[var(--tx-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)]"
            >
              {lang === 'ID' ? 'Mengerti' : 'Understood'}
            </button>
          </div>
        </SimpleDialog>
      )}

      {/* Footer Info Modal */}
      {footerInfoTopic && footerTopicContent[footerInfoTopic] && (
        <SimpleDialog
          titleId="footer-info-title"
          title={footerTopicContent[footerInfoTopic].title}
          onClose={() => setFooterInfoTopic(null)}
        >
          <p className="text-xs leading-relaxed text-[var(--tx-text-secondary)]">
            {footerTopicContent[footerInfoTopic].body}
          </p>
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => setFooterInfoTopic(null)}
              className="min-h-[40px] rounded-xl bg-[var(--tx-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)]"
            >
              {lang === 'ID' ? 'Tutup' : 'Close'}
            </button>
          </div>
        </SimpleDialog>
      )}
      </div>
    </DashboardLayout>
  );
}
