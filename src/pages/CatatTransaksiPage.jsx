import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  History,
  Receipt,
  RefreshCw,
  RotateCcw,
  Wallet,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import TransactionTypeSelector from '../components/transactions/TransactionTypeSelector';
import TransactionForm from '../components/transactions/TransactionForm';
import PosProductCatalog from '../components/transactions/PosProductCatalog';
import PosCurrentOrderPanel from '../components/transactions/PosCurrentOrderPanel';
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
  invalidateTransactionPageCache,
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
import {
  formatWibDateTimeDisplay,
  getCurrentWibDateTimeLocal,
} from '../utils/transactionValidation';

const RECEIPT_PATTERN = /^[A-Za-z0-9\-_./]{3,40}$/;

function formatCompactDateBadge(dateTimeLocal, lang = 'ID') {
  const full = formatWibDateTimeDisplay(
    dateTimeLocal || getCurrentWibDateTimeLocal(),
    lang,
  );
  if (!full || full === '-') return '-';
  return full.replace(/\s+\d{4},/, ',');
}

function createInitialExpenseFormState(initialType = 'income') {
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

function createInitialPosOptions() {
  return {
    channel: 'Toko Fisik',
    paymentMethod: 'Tunai',
    paymentAccountId: null,
    paymentStatus: 'Lunas',
    paymentReference: '',
    customerName: '',
    notes: '',
    receiptNumber: '',
  };
}

function createInitialPosDiscountState() {
  return {
    open: false,
    touchedManually: false,
    mode: null,
    rawValue: '',
  };
}

function distributeProportionalDiscount(items, totalDiscount) {
  const cleanDiscount = Math.max(0, Math.round(Number(totalDiscount) || 0));
  const subtotals = items.map(
    (item) =>
      Math.max(0, Math.round(Number(item.unitPrice) || 0)) *
      Math.max(1, Math.round(Number(item.qty) || 1)),
  );
  const grossTotal = subtotals.reduce((acc, s) => acc + s, 0);

  if (cleanDiscount <= 0 || grossTotal <= 0) {
    return items.map((_, idx) => ({
      lineSubtotal: subtotals[idx],
      lineDiscount: 0,
      lineFinalAmount: subtotals[idx],
    }));
  }

  const cappedDiscount = Math.min(grossTotal, cleanDiscount);
  const rawShares = subtotals.map((sub, idx) => {
    const exact = (sub * cappedDiscount) / grossTotal;
    const floored = Math.min(sub, Math.floor(exact));
    return {
      idx,
      sub,
      floored,
      fraction: exact - floored,
    };
  });

  const allocated = rawShares.reduce((acc, s) => acc + s.floored, 0);
  let remainder = cappedDiscount - allocated;

  if (remainder > 0) {
    const byFraction = [...rawShares]
      .filter((s) => s.floored < s.sub)
      .sort((a, b) => b.fraction - a.fraction || b.sub - a.sub || a.idx - b.idx);
    let cursor = 0;
    const maxLoops = remainder + byFraction.length * 2;
    while (remainder > 0 && byFraction.length > 0 && cursor <= maxLoops) {
      const target = byFraction[cursor % byFraction.length];
      if (target.floored < target.sub) {
        target.floored += 1;
        remainder -= 1;
      }
      cursor += 1;
    }
  }

  return rawShares
    .sort((a, b) => a.idx - b.idx)
    .map((s) => ({
      lineSubtotal: s.sub,
      lineDiscount: s.floored,
      lineFinalAmount: Math.max(0, s.sub - s.floored),
    }));
}

function TransactionPageSkeleton({ isPosMode = true }) {
  if (isPosMode) {
    return (
      <div
        aria-busy="true"
        aria-label="Memuat halaman POS kasir"
        className="flex flex-col gap-6 lg:flex-row lg:items-start"
      >
        <div className="min-w-0 flex-1 space-y-4">
          <div className="surface-card h-24 animate-pulse rounded-2xl p-4" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="surface-card h-52 animate-pulse rounded-2xl p-4"
              />
            ))}
          </div>
        </div>
        <div className="surface-card h-[480px] w-full animate-pulse rounded-2xl p-5 lg:w-[370px] lg:shrink-0 xl:w-[400px]" />
      </div>
    );
  }

  return (
    <div
      aria-busy="true"
      aria-label="Memuat halaman catat pengeluaran"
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
      <div className="relative z-10 max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-5 shadow-xl sm:p-6">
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
  const isId = lang === 'ID';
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
  const [liveWibDateTime, setLiveWibDateTime] = useState(() =>
    getCurrentWibDateTimeLocal(),
  );
  const [activeHeaderPopover, setActiveHeaderPopover] = useState(null);

  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );
  const [transactions, setTransactions] = useState(() =>
    getRecentTransactions(),
  );
  const [catalogProducts, setCatalogProducts] = useState(() => getProducts());
  const [shiftConfig, setShiftConfig] = useState(() => getShiftConfig());
  const [customCategories, setCustomCategories] = useState(() =>
    getCustomCategories(),
  );

  // Flow mode & Expense Form state
  const [formData, setFormData] = useState(() => {
    const queryType = new URLSearchParams(location.search).get('type');
    const requestedType = location.state?.initialType || queryType || 'income';
    return createInitialExpenseFormState(requestedType);
  });

  // POS Multi-Item Cart State (Income mode)
  const [cartItems, setCartItems] = useState([]);
  const [posOptions, setPosOptions] = useState(createInitialPosOptions);
  const [posDiscountState, setPosDiscountState] = useState(
    createInitialPosDiscountState,
  );
  const [posValidationErrors, setPosValidationErrors] = useState({});
  const [posNotesOpen, setPosNotesOpen] = useState(false);
  const [posManualReceiptOpen, setPosManualReceiptOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [toastState, setToastState] = useState(null);

  const [receiptModalState, setReceiptModalState] = useState(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [sopModalOpen, setSopModalOpen] = useState(false);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);

  const toastTimerRef = useRef(null);
  const headerPopoverRef = useRef(null);
  const posSubmitLockRef = useRef(false);

  const isPosIncomeMode = formData.type !== 'expense';

  const showToast = useCallback(
    (message, savedTransaction = null, savedCategoryLabel = null) => {
      setToastState({ message, savedTransaction, savedCategoryLabel });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setToastState(null);
      }, 5400);
    },
    [],
  );

  // Sync live WIB clock in page header
  useEffect(() => {
    const syncClock = () => {
      const next = getCurrentWibDateTimeLocal();
      setLiveWibDateTime((prev) => (prev === next ? prev : next));
    };
    syncClock();
    const timer = window.setInterval(syncClock, 15000);
    window.addEventListener('focus', syncClock);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncClock);
    };
  }, []);

  // Close header popovers on outside click or Escape
  useEffect(() => {
    if (!activeHeaderPopover) return undefined;
    const handleOutsideMouseDown = (event) => {
      if (
        headerPopoverRef.current &&
        !headerPopoverRef.current.contains(event.target)
      ) {
        setActiveHeaderPopover(null);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setActiveHeaderPopover(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideMouseDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [activeHeaderPopover]);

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
        prod.category ||
          prod.categoryId ||
          (prod.name ? `Penjualan ${prod.name}` : ''),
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

  const incomeCategories = useMemo(
    () => [
      ...(TRANSACTION_CATEGORIES.income || []),
      ...dynamicProductCategories,
      ...(customCategories.income || []),
    ],
    [dynamicProductCategories, customCategories],
  );

  const expenseCategories = useMemo(
    () => [
      ...(TRANSACTION_CATEGORIES.expense || []),
      ...(customCategories.expense || []),
    ],
    [customCategories],
  );

  const activeCategories = isPosIncomeMode ? incomeCategories : expenseCategories;

  const allCategoriesMap = useMemo(() => {
    const combined = [...incomeCategories, ...expenseCategories];
    const map = {};
    for (const cat of combined) {
      map[cat.id] = cat;
    }
    return map;
  }, [incomeCategories, expenseCategories]);

  const resolveProductCategoryId = useCallback(
    (product) => {
      if (!product) return 'Penjualan Brownies';
      const expectedName = `Penjualan ${product.name}`.toLowerCase();
      const matchedCat = incomeCategories.find(
        (cat) =>
          (product.category &&
            cat.id.toLowerCase() === product.category.toLowerCase()) ||
          cat.id.toLowerCase() === expectedName ||
          cat.labelId?.toLowerCase() === expectedName ||
          cat.productName?.toLowerCase() ===
            String(product.name || '').toLowerCase(),
      );
      return matchedCat?.id || product.category || `Penjualan ${product.name}`;
    },
    [incomeCategories],
  );

  const resolveProductCategoryLabel = useCallback(
    (product) => {
      const catId = resolveProductCategoryId(product);
      const catObj = allCategoriesMap[catId];
      if (!catObj) return catId;
      return isId ? catObj.labelId : catObj.labelEn;
    },
    [resolveProductCategoryId, allCategoriesMap, isId],
  );

  // Enrich cart items with live Supabase menu_items price, stock, unit, and category
  const resolvedCartItems = useMemo(() => {
    return cartItems.map((entry) => {
      const liveProd = catalogProducts.find(
        (p) =>
          (entry.productId && p.id === entry.productId) ||
          (entry.productName &&
            String(p.name || '').toLowerCase() ===
              String(entry.productName || '').toLowerCase()),
      );
      const unitPrice = liveProd
        ? Math.max(0, Math.round(Number(liveProd.sellingPrice) || 0))
        : Math.max(0, Math.round(Number(entry.unitPrice) || 0));
      const availableStock = liveProd
        ? Math.max(
            0,
            Math.round(Number(liveProd.stock ?? liveProd.stockQty ?? 0) || 0),
          )
        : Math.max(0, Math.round(Number(entry.availableStock ?? 0) || 0));
      const productName = liveProd?.name || entry.productName;
      const category = liveProd
        ? resolveProductCategoryId(liveProd)
        : entry.category || `Penjualan ${productName}`;
      return {
        productId: liveProd?.id || entry.productId,
        productName,
        category,
        unitPrice,
        unit: liveProd?.unit || entry.unit || 'pcs',
        qty: Math.max(1, Math.min(999, Math.round(Number(entry.qty) || 1))),
        availableStock,
      };
    });
  }, [cartItems, catalogProducts, resolveProductCategoryId]);

  // Derived POS Discount Summary obeying 100% Supabase store_settings & RBAC
  const posDiscountSummary = useMemo(() => {
    const discCfg = liveSettings?.discount;
    const enabled =
      discCfg?.enabled !== undefined
        ? discCfg.enabled !== false
        : liveSettings?.discountEnabled !== false;
    const defaultType = discCfg?.defaultType === 'fixed' ? 'fixed' : 'percent';
    const rawDefVal = Number(discCfg?.defaultValue ?? 0);
    const defaultValue = Number.isFinite(rawDefVal)
      ? defaultType === 'percent'
        ? Math.max(0, Math.min(100, rawDefVal))
        : Math.max(0, Math.round(rawDefVal))
      : 0;
    const allowCashierManual =
      discCfg?.allowCashierManual !== undefined
        ? discCfg.allowCashierManual !== false
        : liveSettings?.allowCashierManualDiscount !== false;
    const maxCashierPercent = Math.max(
      0,
      Math.min(
        100,
        Number(
          discCfg?.cashierMaxPercent ??
            discCfg?.cashierMaxDiscountPercent ??
            liveSettings?.cashierMaxDiscountPercent ??
            20,
        ) || 0,
      ),
    );

    const isCashierRole = activeUserRole !== 'owner';
    const hasAutoDiscount = enabled && defaultValue > 0;
    const canManualEditDiscount =
      enabled && (!isCashierRole || allowCashierManual);
    const canUseDiscount = canManualEditDiscount || hasAutoDiscount;

    const subtotal = resolvedCartItems.reduce(
      (sum, item) => sum + item.unitPrice * item.qty,
      0,
    );

    const useAutoDefault =
      canUseDiscount &&
      hasAutoDiscount &&
      (!canManualEditDiscount || !posDiscountState.touchedManually);

    let activeMode = posDiscountState.mode || defaultType;
    let displayInputValue = posDiscountState.rawValue;
    let discountAmount = 0;
    let discountLabel = '';
    let hasDiscountLimitError = false;

    if (!canUseDiscount) {
      discountAmount = 0;
      discountLabel = '';
    } else if (useAutoDefault) {
      activeMode = defaultType;
      displayInputValue = String(defaultValue);
      if (subtotal > 0) {
        if (defaultType === 'percent') {
          discountAmount = Math.min(
            subtotal,
            Math.round((subtotal * defaultValue) / 100),
          );
          discountLabel =
            discountAmount > 0
              ? isId
                ? `Diskon ${defaultValue}%`
                : `${defaultValue}% Discount`
              : '';
        } else {
          discountAmount = Math.min(subtotal, Math.round(defaultValue));
          discountLabel =
            discountAmount > 0
              ? isId
                ? `Potongan ${formatRupiah(discountAmount, false)}`
                : `${formatRupiah(discountAmount, false)} Off`
              : '';
        }
      }
    } else if (canManualEditDiscount) {
      activeMode = posDiscountState.mode || defaultType;
      displayInputValue = posDiscountState.rawValue;

      if (activeMode === 'percent') {
        const parsedPct =
          posDiscountState.rawValue !== ''
            ? Number(String(posDiscountState.rawValue).replace(',', '.'))
            : 0;
        const validPct =
          Number.isFinite(parsedPct) && parsedPct > 0 ? parsedPct : 0;
        const clampedPct = Math.min(100, validPct);

        if (isCashierRole && validPct > maxCashierPercent) {
          hasDiscountLimitError = true;
        }

        if (subtotal > 0 && clampedPct > 0) {
          discountAmount = Math.min(
            subtotal,
            Math.round((subtotal * clampedPct) / 100),
          );
          const cleanPct = Math.round(clampedPct * 100) / 100;
          discountLabel =
            discountAmount > 0
              ? isId
                ? `Diskon ${cleanPct}%`
                : `${cleanPct}% Discount`
              : '';
        }
      } else {
        const rawFixed = Math.max(
          0,
          Math.round(Number(posDiscountState.rawValue) || 0),
        );
        if (
          isCashierRole &&
          rawFixed > 0 &&
          (subtotal <= 0 ||
            (rawFixed / subtotal) * 100 > maxCashierPercent + 0.05)
        ) {
          hasDiscountLimitError = true;
        }
        if (subtotal > 0 && rawFixed > 0) {
          discountAmount = Math.min(subtotal, rawFixed);
          discountLabel =
            discountAmount > 0
              ? isId
                ? `Potongan ${formatRupiah(discountAmount, false)}`
                : `${formatRupiah(discountAmount, false)} Off`
              : '';
        }
      }
    }

    const finalTotal = Math.max(0, subtotal - discountAmount);
    const discountLimitWarning = hasDiscountLimitError
      ? isId
        ? `Maksimal diskon untuk Kasir adalah ${maxCashierPercent}% dari subtotal.`
        : `Maximum discount for Cashier is ${maxCashierPercent}% of subtotal.`
      : '';

    return {
      canUseDiscount,
      canManualEditDiscount,
      hasAutoDiscount,
      isCashierRole,
      maxCashierPercent,
      activeMode,
      displayInputValue,
      subtotal,
      discountAmount,
      discountLabel,
      hasDiscountLimitError,
      discountLimitWarning,
      finalTotal,
    };
  }, [
    liveSettings,
    activeUserRole,
    resolvedCartItems,
    posDiscountState,
    isId,
  ]);

  const effectiveTransactions = useMemo(
    () => (uiState === 'empty' ? [] : transactions),
    [uiState, transactions],
  );

  const effectiveShiftConfig = useMemo(
    () =>
      uiState === 'empty'
        ? {
            ...shiftConfig,
            openingCashBalance: null,
            includePriorBaseline: false,
          }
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

  const handleSwitchFlowType = (nextType) => {
    if (nextType === formData.type) return;
    setActiveHeaderPopover(null);
    setSubmitError('');
    setFormData((prev) => {
      const nextList = getCategoriesForType(nextType);
      return {
        ...prev,
        type: nextType,
        category: nextList[0]?.id || '',
        channel: nextType === 'income' ? 'Toko Fisik' : null,
        paymentMethod:
          nextType === 'expense' &&
          prev.paymentMethod === 'ShopeePay/Transfer Shopee'
            ? 'Tunai'
            : prev.paymentMethod,
        paymentAccountId:
          nextType === 'expense' &&
          prev.paymentMethod === 'ShopeePay/Transfer Shopee'
            ? null
            : prev.paymentAccountId,
      };
    });
  };

  // POS Cart Handlers
  const handleAddCatalogProduct = useCallback(
    (product) => {
      if (!product) return;
      setSubmitError('');
      setCartItems((prev) => {
        const existingIdx = prev.findIndex(
          (item) =>
            (product.id && item.productId === product.id) ||
            String(item.productName || '').toLowerCase() ===
              String(product.name || '').toLowerCase(),
        );
        if (existingIdx >= 0) {
          return prev.map((item, idx) =>
            idx === existingIdx
              ? { ...item, qty: Math.min(999, item.qty + 1) }
              : item,
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            productName: product.name,
            category: resolveProductCategoryId(product),
            unitPrice: Math.max(0, Math.round(Number(product.sellingPrice) || 0)),
            unit: product.unit || 'pcs',
            qty: 1,
            availableStock: Math.max(
              0,
              Math.round(Number(product.stock ?? product.stockQty ?? 0) || 0),
            ),
          },
        ];
      });
    },
    [resolveProductCategoryId],
  );

  const handleUpdateCartItemQty = useCallback((productId, nextQty) => {
    setSubmitError('');
    const cleanQty = Math.round(Number(nextQty) || 0);
    setCartItems((prev) => {
      if (cleanQty <= 0) {
        return prev.filter((item) => item.productId !== productId);
      }
      return prev.map((item) =>
        item.productId === productId
          ? { ...item, qty: Math.min(999, cleanQty) }
          : item,
      );
    });
  }, []);

  const handleApplyPosPreset = useCallback(
    (preset) => {
      if (!preset) return;
      setSubmitError('');
      const prod = preset.matchedProd;
      const targetId = prod?.id || preset.productName;
      const paymentMethod = preset.paymentMethod || 'Tunai';
      const paymentAccountId =
        paymentMethod === 'Transfer'
          ? preset.paymentAccountId ||
            posOptions.paymentAccountId ||
            'ACC-BCA-8821'
          : null;

      setPosOptions((prev) => ({
        ...prev,
        channel: preset.channel || 'Toko Fisik',
        paymentMethod,
        paymentAccountId,
        paymentStatus: 'Lunas',
      }));

      setCartItems((prev) => {
        // If cart only holds this exact product & preset qty, keep qty and just switch channel/payment
        if (
          prev.length === 1 &&
          (prev[0].productId === targetId ||
            String(prev[0].productName || '').toLowerCase() ===
              String(preset.productName || '').toLowerCase()) &&
          prev[0].qty === preset.qty
        ) {
          return prev;
        }

        const existingIdx = prev.findIndex(
          (item) =>
            item.productId === targetId ||
            String(item.productName || '').toLowerCase() ===
              String(preset.productName || '').toLowerCase(),
        );
        if (existingIdx >= 0) {
          return prev.map((item, idx) =>
            idx === existingIdx
              ? { ...item, qty: Math.min(999, item.qty + preset.qty) }
              : item,
          );
        }

        return [
          ...prev,
          {
            productId: targetId,
            productName: prod?.name || preset.productName,
            category: prod ? resolveProductCategoryId(prod) : preset.category,
            unitPrice: preset.unitPrice,
            unit: prod?.unit || 'pcs',
            qty: preset.qty,
            availableStock: prod
              ? Math.max(
                  0,
                  Math.round(Number(prod.stock ?? prod.stockQty ?? 0) || 0),
                )
              : 0,
          },
        ];
      });
    },
    [posOptions.paymentAccountId, resolveProductCategoryId],
  );

  const handleChangePosOptions = useCallback((patch) => {
    setPosOptions((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChangePosDiscountState = useCallback((patch) => {
    setPosDiscountState((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleClearPosValidationError = useCallback((field) => {
    setPosValidationErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const handleResetPosOrder = useCallback(() => {
    setCartItems([]);
    setPosOptions(createInitialPosOptions());
    setPosDiscountState(createInitialPosDiscountState());
    setPosValidationErrors({});
    setPosNotesOpen(false);
    setPosManualReceiptOpen(false);
    setSubmitError('');
    showToast(
      isId
        ? 'Pesanan saat ini dikosongkan.'
        : 'Current order has been cleared.',
    );
  }, [isId, showToast]);

  const handleOpenSavedReceipt = useCallback(
    (trx, explicitCategoryLabel = null) => {
      const catObj = allCategoriesMap[trx.category];
      const catLabel =
        explicitCategoryLabel ||
        (catObj
          ? isId
            ? catObj.labelId
            : catObj.labelEn
          : isId
            ? trx.categoryBadgeId || trx.category
            : trx.categoryBadgeEn || trx.category);

      setReceiptModalState({
        isDraft: false,
        categoryLabel: catLabel,
        data: trx,
      });
    },
    [allCategoriesMap, isId],
  );

  // Multi-Item & Single-Item POS Checkout Save -> public.transactions
  const handleSubmitPosOrder = async ({ openReceiptOnSuccess = false } = {}) => {
    if (
      isSubmitting ||
      posSubmitLockRef.current ||
      resolvedCartItems.length === 0 ||
      posDiscountSummary.hasDiscountLimitError
    ) {
      return;
    }

    const nextValidationErrors = {};
    const trimmedReceipt = String(posOptions.receiptNumber || '').trim();
    if (trimmedReceipt) {
      if (!RECEIPT_PATTERN.test(trimmedReceipt)) {
        nextValidationErrors.receiptNumber = isId
          ? 'Nomor nota hanya boleh berisi huruf, angka, tanda hubung (-), garis miring (/), atau titik (min. 3 karakter).'
          : 'Receipt number may only contain letters, numbers, hyphens, slashes, or dots (min. 3 chars).';
      } else {
        const duplicate = effectiveTransactions.some(
          (trx) =>
            trx.receiptNumber &&
            trx.receiptNumber.toLowerCase() === trimmedReceipt.toLowerCase(),
        );
        if (duplicate) {
          nextValidationErrors.receiptNumber = isId
            ? `Nomor nota "${trimmedReceipt}" sudah pernah dicatat di toko ini.`
            : `Receipt number "${trimmedReceipt}" has already been recorded in this store.`;
        }
      }
    }

    const trimmedNotes = String(posOptions.notes || '').trim();
    if (trimmedNotes.length > 300) {
      nextValidationErrors.notes = isId
        ? 'Catatan tambahan maksimal 300 karakter.'
        : 'Additional notes cannot exceed 300 characters.';
    }

    if (
      posOptions.paymentMethod === 'Transfer' &&
      !posOptions.paymentAccountId
    ) {
      nextValidationErrors.paymentAccountId = isId
        ? 'Pilih rekening bank tujuan.'
        : 'Please choose a destination bank account.';
    }

    if (Object.keys(nextValidationErrors).length > 0) {
      setPosValidationErrors(nextValidationErrors);
      if (nextValidationErrors.receiptNumber || nextValidationErrors.notes) {
        setPosNotesOpen(true);
        if (nextValidationErrors.receiptNumber) {
          setPosManualReceiptOpen(true);
        }
      }
      return;
    }

    setPosValidationErrors({});
    setSubmitError('');
    setIsSubmitting(true);
    posSubmitLockRef.current = true;

    try {
      const txTimestamp = getCurrentWibDateTimeLocal();
      setLiveWibDateTime(txTimestamp);

      const safeTotalDiscount = posDiscountSummary.canUseDiscount
        ? Math.max(0, Math.round(posDiscountSummary.discountAmount || 0))
        : 0;
      const safeDiscountLabel =
        safeTotalDiscount > 0 ? posDiscountSummary.discountLabel : '';

      const allocations = distributeProportionalDiscount(
        resolvedCartItems,
        safeTotalDiscount,
      );

      const savedResults = [];
      for (let i = 0; i < resolvedCartItems.length; i += 1) {
        const item = resolvedCartItems[i];
        const alloc = allocations[i];

        const result = await createTransaction(
          {
            type: 'income',
            category: item.category,
            menuItemId: item.productId,
            productName: item.productName,
            qty: item.qty,
            unitPrice: item.unitPrice,
            subtotalAmount: alloc.lineSubtotal,
            discountAmount: alloc.lineDiscount,
            discountLabel: alloc.lineDiscount > 0 ? safeDiscountLabel : '',
            amount: alloc.lineFinalAmount,
            channel: posOptions.channel || 'Toko Fisik',
            paymentMethod: posOptions.paymentMethod || 'Tunai',
            paymentAccountId: posOptions.paymentAccountId || null,
            paymentStatus: posOptions.paymentStatus || 'Lunas',
            paymentReference: posOptions.paymentReference || '',
            description: `Penjualan ${item.qty} ${item.unit || 'pcs'} ${item.productName}`,
            receiptNumber: trimmedReceipt,
            customerName: posOptions.customerName || '',
            notes: trimmedNotes,
            transactionDate: txTimestamp,
            menuItems: [
              {
                productId: item.productId,
                productName: item.productName,
                quantity: item.qty,
                unitPrice: item.unitPrice,
                lineSubtotal: alloc.lineSubtotal,
                discountAmount: alloc.lineDiscount,
              },
            ],
          },
          { allowBatchReceiptReuse: i > 0 },
        );
        savedResults.push(result);
      }

      const lastResult = savedResults[savedResults.length - 1];
      setTransactions(lastResult.transactions);
      setCatalogProducts(getProducts());
      setShiftConfig(getShiftConfig());
      setNotifications(getSharedNotifications());
      invalidateDashboardAnalyticsCache();
      invalidateTransactionPageCache();
      if (uiState === 'empty') {
        setUiState('ready');
      }

      const firstSaved = savedResults[0].transaction;
      let receiptForSlip = firstSaved;
      let receiptCatLabel = null;

      if (savedResults.length > 1) {
        const docCodes = savedResults.map(
          (r) =>
            r.transaction.invoiceNumber ||
            r.transaction.transactionCode ||
            r.transaction.receiptNumber ||
            r.transaction.id,
        );
        const combinedDocNo =
          trimmedReceipt || `${docCodes[0]} (+${docCodes.length - 1})`;
        const combinedSubtotal = allocations.reduce(
          (acc, a) => acc + a.lineSubtotal,
          0,
        );
        const combinedDiscount = allocations.reduce(
          (acc, a) => acc + a.lineDiscount,
          0,
        );
        const combinedFinalTotal = Math.max(
          0,
          combinedSubtotal - combinedDiscount,
        );

        receiptCatLabel = resolvedCartItems
          .map((it) => `Penjualan ${it.productName}`)
          .join(', ');

        receiptForSlip = {
          ...firstSaved,
          invoiceNumber: combinedDocNo,
          transactionCode: combinedDocNo,
          receiptNumber: trimmedReceipt || combinedDocNo,
          subtotalAmount: combinedSubtotal,
          subtotal: combinedSubtotal,
          discountAmount: combinedDiscount,
          discountLabel: combinedDiscount > 0 ? safeDiscountLabel : null,
          amount: combinedFinalTotal,
          finalAmount: combinedFinalTotal,
          totalAmount: combinedFinalTotal,
          description: resolvedCartItems
            .map((it) => `Penjualan ${it.qty} ${it.unit || 'pcs'} ${it.productName}`)
            .join(', '),
          menuItems: resolvedCartItems.map((it, idx) => ({
            productId: it.productId,
            productName: it.productName,
            quantity: it.qty,
            unitPrice: it.unitPrice,
            lineSubtotal: allocations[idx].lineSubtotal,
            discountAmount: allocations[idx].lineDiscount,
          })),
        };
      }

      const officialDocNo =
        receiptForSlip.invoiceNumber ||
        receiptForSlip.transactionCode ||
        receiptForSlip.receiptNumber ||
        receiptForSlip.id;
      const amountText = formatRupiah(receiptForSlip.amount, true);

      const stockParts = [];
      if (savedResults.length === 1) {
        const prodMut = savedResults[0].productStockMutation;
        if (prodMut?.deducted > 0) {
          stockParts.push(
            isId
              ? `Stok ${prodMut.productName} berkurang ${prodMut.deducted} pcs.`
              : `${prodMut.productName} stock reduced by ${prodMut.deducted} pcs.`,
          );
        }
      } else {
        const mutatedCount = savedResults.filter(
          (r) => (r.productStockMutation?.deducted || 0) > 0,
        ).length;
        if (mutatedCount > 0) {
          stockParts.push(
            isId
              ? `Stok ${mutatedCount} produk menu otomatis diperbarui.`
              : `Stock updated for ${mutatedCount} menu products.`,
          );
        }
      }

      const totalRecipeIngredients = savedResults.reduce(
        (sum, r) => sum + (r.inventoryDeduction?.consumedRecords?.length || 0),
        0,
      );
      if (totalRecipeIngredients > 0) {
        stockParts.push(
          isId
            ? `Stok bahan resep otomatis terpotong.`
            : `Recipe ingredients automatically deducted.`,
        );
      }

      const stockSuffix = stockParts.length > 0 ? ` ${stockParts.join(' ')}` : '';
      showToast(
        (isId
          ? `Transaksi ${officialDocNo} (${amountText} via ${firstSaved.paymentLabel}) berhasil dicatat.`
          : `Transaction ${officialDocNo} (${amountText} via ${firstSaved.paymentLabel}) saved.`) +
          stockSuffix,
        receiptForSlip,
        receiptCatLabel,
      );

      setCartItems([]);
      setPosOptions(createInitialPosOptions());
      setPosDiscountState(createInitialPosDiscountState());
      setPosNotesOpen(false);
      setPosManualReceiptOpen(false);

      if (openReceiptOnSuccess) {
        handleOpenSavedReceipt(receiptForSlip, receiptCatLabel);
      }
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isId
            ? 'Gagal menyimpan pesanan. Data keranjang tetap dipertahankan agar Anda dapat mencoba lagi.'
            : 'Failed to save order. Cart items were preserved so you can retry.'),
      );
    } finally {
      setIsSubmitting(false);
      posSubmitLockRef.current = false;
    }
  };

  // Expense Form Handlers (Tab Pengeluaran)
  const isExpenseDirty = useMemo(
    () =>
      Boolean(
        formData.type === 'expense' &&
          (formData.amount > 0 ||
            formData.description.trim() ||
            formData.receiptNumber.trim() ||
            formData.customerName.trim() ||
            formData.notes.trim()),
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
        if (
          patch.type === 'expense' &&
          next.paymentMethod === 'ShopeePay/Transfer Shopee'
        ) {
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

  const handleSubmitExpenseTransaction = async ({
    openReceiptOnSuccess = false,
  } = {}) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError('');

    try {
      const cleanAmount = Math.max(0, Math.round(Number(formData.amount) || 0));
      const result = await createTransaction({
        ...formData,
        type: 'expense',
        amount: cleanAmount,
        subtotalAmount: cleanAmount,
        discountAmount: 0,
        discountLabel: '',
        transactionDate: getCurrentWibDateTimeLocal(),
      });

      setTransactions(result.transactions);
      setCatalogProducts(getProducts());
      setShiftConfig(getShiftConfig());
      setNotifications(getSharedNotifications());
      invalidateDashboardAnalyticsCache();
      invalidateTransactionPageCache();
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

      showToast(
        isId
          ? `Pengeluaran ${officialDocNo} (${amountText} via ${saved.paymentLabel}) berhasil dicatat.`
          : `Expense ${officialDocNo} (${amountText} via ${saved.paymentLabel}) saved.`,
        saved,
      );

      setFormData(createInitialExpenseFormState('expense'));
      if (openReceiptOnSuccess) {
        handleOpenSavedReceipt(saved);
      }
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isId
            ? 'Gagal menyimpan pengeluaran. Data formulir tetap dipertahankan agar Anda dapat mencoba lagi.'
            : 'Failed to save expense. Your form values were preserved so you can retry.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmReset = () => {
    setFormData((prev) => createInitialExpenseFormState(prev.type));
    setSubmitError('');
    setResetConfirmOpen(false);
    showToast(
      isId
        ? 'Formulir dikembalikan ke kondisi awal.'
        : 'Transaction form reset to initial defaults.',
    );
  };

  const handleRequestReset = () => {
    if (isExpenseDirty || formData.amount > 0) {
      setResetConfirmOpen(true);
    } else {
      handleConfirmReset();
    }
  };

  const handleOpenDraftReceipt = () => {
    const accountObj = NON_CASH_ACCOUNTS.find(
      (acc) => acc.id === formData.paymentAccountId,
    );
    const paymentLabel =
      formData.paymentMethod === 'Tunai' || formData.paymentMethod === 'cash'
        ? isId
          ? 'Tunai (Laci Kasir)'
          : 'Cash (Drawer)'
        : formData.paymentMethod === 'ShopeePay/Transfer Shopee'
          ? 'ShopeePay / Transfer Shopee'
          : accountObj
            ? accountObj.shortLabel
            : 'Transfer Bank';

    const catObj = allCategoriesMap[formData.category];
    const numericAmount = Math.max(0, Math.round(Number(formData.amount) || 0));

    setReceiptModalState({
      isDraft: true,
      categoryLabel: catObj
        ? isId
          ? catObj.labelId
          : catObj.labelEn
        : formData.category || '-',
      data: {
        ...formData,
        discountAmount: 0,
        discountLabel: '',
        subtotalAmount: numericAmount,
        totalAmount: numericAmount,
        amount: numericAmount,
        transactionDate: getCurrentWibDateTimeLocal(),
        paymentLabel,
        cashierName:
          liveSettings?.owner?.name || OUTLET_CASHIER_SESSION.cashierName,
      },
    });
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

  const handleUpdateOpeningCash = (amountOrNull) => {
    const updated = updateOpeningCashBalance(amountOrNull);
    setShiftConfig(updated);
    if (uiState === 'empty' && amountOrNull !== null) {
      setUiState('ready');
    }
    showToast(
      amountOrNull === null
        ? isId
          ? 'Laci kas ditandai belum dibuka.'
          : 'Drawer marked as not opened yet.'
        : isId
          ? `Saldo awal kas laci diatur ke ${formatRupiah(amountOrNull, true)}.`
          : `Opening drawer cash set to ${formatRupiah(amountOrNull, true)}.`,
    );
  };

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Gunakan menu Pemasukan untuk setiap penjualan produk di meja kasir, dan menu Pengeluaran untuk kas keluar operasional seperti bahan baku mendadak. Periksa ulang metode pembayaran agar transaksi transfer bank tidak masuk ke perhitungan kas fisik laci.'
        : 'Use Income for all store product sales and Expense for operational costs such as urgent ingredient purchases. Verify payment methods so bank transfers never mix with physical drawer cash.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Seluruh transaksi yang dicatat tersinkronisasi ke database Supabase toko dengan jejak audit kasir, pemotongan stok produk, dan mutasi stok real-time.'
        : 'All recorded transactions sync directly to the store Supabase database with cashier audit logs, product stock deduction, and real-time stock movements.',
    },
  };

  const compactDateLabel = formatCompactDateBadge(liveWibDateTime, lang);
  const recentCountBadge = Math.min(5, effectiveTransactions.length);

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
                  onClick={() =>
                    handleOpenSavedReceipt(
                      toastState.savedTransaction,
                      toastState.savedCategoryLabel,
                    )
                  }
                  className="rounded-lg border border-[var(--tx-success-border)] bg-[var(--tx-card-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--tx-success-text)] transition-colors hover:bg-[var(--tx-surface-secondary)]"
                >
                  {isId ? 'Lihat Slip' : 'View Slip'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setToastState(null)}
                aria-label={isId ? 'Tutup notifikasi' : 'Dismiss notification'}
                className="rounded-lg p-1 transition-colors hover:bg-[var(--tx-surface-secondary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Compact Page Header: Title + Station Badge, Flow Switch + WIB Timestamp, & Quick Drawer / Recent Popovers */}
        <header className="mb-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Title & Active Cashier Badge */}
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-extrabold tracking-tight text-[var(--tx-text-primary)] sm:text-2xl">
                {copy.pageTitle}
              </h1>
              <span className="inline-flex items-center rounded-full border border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--tx-success-text)]">
                {isId
                  ? liveSettings?.pos?.stationBadgeId ||
                    OUTLET_CASHIER_SESSION.cashierStationBadgeId
                  : liveSettings?.pos?.stationBadgeEn ||
                    OUTLET_CASHIER_SESSION.cashierStationBadgeEn}
              </span>
            </div>

            {/* Right Status & Utility Bar */}
            <div
              ref={headerPopoverRef}
              className="flex shrink-0 flex-wrap items-center gap-2"
            >
              {activeHeaderPopover && (
                <div
                  className="fixed inset-0 z-30 bg-[var(--app-overlay-bg)] sm:hidden"
                  onClick={() => setActiveHeaderPopover(null)}
                  aria-hidden="true"
                />
              )}

              {/* Quick Drawer Cash Pill + Popover (POS Pemasukan mode) */}
              {isPosIncomeMode && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveHeaderPopover((prev) =>
                        prev === 'cash' ? null : 'cash',
                      )
                    }
                    aria-expanded={activeHeaderPopover === 'cash'}
                    aria-haspopup="dialog"
                    className={`btn-press inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] tabular-nums ${
                      !cashSummary.isShiftOpened
                        ? 'border-[var(--tx-warning-border)] bg-[var(--tx-warning-bg)] text-[var(--tx-warning-text)] hover:border-[var(--tx-warning-text)]/50'
                        : activeHeaderPopover === 'cash'
                          ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                          : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-primary-border)] hover:bg-[var(--tx-surface-secondary)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        cashSummary.isShiftOpened
                          ? 'bg-[var(--app-success)]'
                          : 'bg-[var(--app-warning)]'
                      }`}
                    />
                    <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {!cashSummary.isShiftOpened
                        ? isId
                          ? 'Kas Laci: Belum Buka'
                          : 'Drawer: Closed'
                        : isId
                          ? `Kas Laci: ${formatRupiah(cashSummary.physicalCashBalance, true)}`
                          : `Drawer: ${formatRupiah(cashSummary.physicalCashBalance, true)}`}
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 shrink-0 opacity-75 transition-transform ${
                        activeHeaderPopover === 'cash' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {activeHeaderPopover === 'cash' && (
                    <div
                      role="dialog"
                      aria-label={copy.cashRegisterTitle}
                      className="ai-popover-in fixed inset-x-4 top-20 z-40 rounded-2xl shadow-[var(--app-shadow-popover)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px]"
                    >
                      <CashRegisterSummary
                        summary={cashSummary}
                        onUpdateOpeningCash={handleUpdateOpeningCash}
                        lang={lang}
                        copy={copy}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Quick Recent Transactions Button + Popover (POS Pemasukan mode) */}
              {isPosIncomeMode && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveHeaderPopover((prev) =>
                        prev === 'recent' ? null : 'recent',
                      )
                    }
                    aria-expanded={activeHeaderPopover === 'recent'}
                    aria-haspopup="dialog"
                    className={`btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                      activeHeaderPopover === 'recent'
                        ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                        : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-primary-border)] hover:bg-[var(--tx-surface-secondary)]'
                    }`}
                  >
                    <Receipt
                      className="h-3.5 w-3.5 shrink-0 text-[var(--tx-primary-accent)]"
                      aria-hidden="true"
                    />
                    <span>{copy.recentTitle}</span>
                    {recentCountBadge > 0 && (
                      <span className="inline-flex h-4 min-w-[18px] items-center justify-center rounded-full bg-[var(--tx-surface-secondary)] px-1 text-[10px] font-extrabold text-[var(--tx-text-secondary)] tabular-nums">
                        {recentCountBadge}
                      </span>
                    )}
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 shrink-0 opacity-75 transition-transform ${
                        activeHeaderPopover === 'recent' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {activeHeaderPopover === 'recent' && (
                    <div
                      role="dialog"
                      aria-label={copy.recentTitle}
                      className="ai-popover-in fixed inset-x-4 top-20 z-40 rounded-2xl shadow-[var(--app-shadow-popover)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[375px]"
                    >
                      <RecentTransactions
                        transactions={effectiveTransactions}
                        maxItems={5}
                        onViewAll={() => {
                          setActiveHeaderPopover(null);
                          navigate('/riwayat-transaksi');
                        }}
                        onSelectTransaction={(trx) => {
                          setActiveHeaderPopover(null);
                          handleOpenSavedReceipt(trx);
                        }}
                        copy={copy}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Lihat Riwayat */}
              <button
                type="button"
                onClick={() => navigate('/riwayat-transaksi')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
              >
                <History
                  className="h-3.5 w-3.5 text-[var(--tx-text-secondary)]"
                  aria-hidden="true"
                />
                <span>{copy.viewHistoryBtn}</span>
              </button>

              {/* Cashier SOP Help Button */}
              <button
                type="button"
                onClick={() => setSopModalOpen(true)}
                aria-label={copy.openSopBtn}
                title={copy.openSopBtn}
                className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-secondary)] transition-colors hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Sub-bar Left: Pemasukan / Pengeluaran Switch + Live WIB Timestamp */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <TransactionTypeSelector
                value={formData.type}
                onChange={handleSwitchFlowType}
                copy={copy}
              />

              <div
                aria-label={
                  isId
                    ? `Penanda waktu otomatis WIB: ${compactDateLabel}`
                    : `Automatic WIB timestamp: ${compactDateLabel}`
                }
                title={
                  isId
                    ? 'Waktu Indonesia Barat (WIB • otomatis)'
                    : 'Western Indonesian Time (WIB • automatic)'
                }
                className="inline-flex min-h-[38px] cursor-default select-none items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--tx-text-secondary)] tabular-nums"
              >
                <Calendar
                  className="h-3.5 w-3.5 text-[var(--tx-primary-accent)]"
                  aria-hidden="true"
                />
                <span>{compactDateLabel}</span>
              </div>
            </div>
          </div>
        </header>

        {/* UI States (R-27) */}
        {uiState === 'loading' && (
          <TransactionPageSkeleton isPosMode={isPosIncomeMode} />
        )}

        {uiState === 'error' && (
          <section
            role="alert"
            className="flex flex-col items-center justify-center rounded-3xl border border-[var(--tx-danger-border)] bg-[var(--tx-card-bg)] px-6 py-14 text-center shadow-2xs"
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-[var(--tx-text-primary)]">
              {isId
                ? 'Gagal memuat layanan pencatatan kasir'
                : 'Unable to load cashier recording service'}
            </h2>
            <p className="mt-1 max-w-md text-xs text-[var(--tx-text-secondary)]">
              {isId
                ? 'Koneksi ke buku kas toko terganggu sementara. Muat ulang untuk melanjutkan pencatatan transaksi.'
                : 'Temporary connection issue with the store ledger. Retry to continue recording transactions.'}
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
                  {isId
                    ? 'Mode Simulasi Kosong aktif: laci kasir belum dibuka dan riwayat transaksi masih kosong.'
                    : 'Empty Simulation Mode active: drawer is unopened and recent history is empty.'}
                </span>
                <button
                  type="button"
                  onClick={() => setUiState('ready')}
                  className="rounded-xl bg-[var(--tx-primary)] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)]"
                >
                  {isId ? 'Kembalikan Data Demo' : 'Restore Demo Data'}
                </button>
              </div>
            )}

            {isPosIncomeMode ? (
              /* Mode Pemasukan: Modern 2-Column POS Catalog (Left) + Sticky Current Order Checkout (Right) */
              <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                <div className="min-w-0 flex-1">
                  <PosProductCatalog
                    products={catalogProducts}
                    cartItems={resolvedCartItems}
                    activeChannel={posOptions.channel}
                    activePaymentMethod={posOptions.paymentMethod}
                    onAddProduct={handleAddCatalogProduct}
                    onApplyPreset={handleApplyPosPreset}
                    resolveProductCategoryLabel={resolveProductCategoryLabel}
                    lang={lang}
                  />
                </div>

                <aside
                  aria-label={isId ? 'Panel Checkout Pesanan Saat Ini' : 'Current Order Checkout Panel'}
                  className="w-full lg:sticky lg:top-4 lg:w-[370px] lg:shrink-0 xl:w-[400px]"
                >
                  <PosCurrentOrderPanel
                    cartItems={resolvedCartItems}
                    onUpdateItemQty={handleUpdateCartItemQty}
                    posOptions={posOptions}
                    onChangePosOptions={handleChangePosOptions}
                    discountState={posDiscountState}
                    onChangeDiscountState={handleChangePosDiscountState}
                    discountSummary={posDiscountSummary}
                    onResetOrder={handleResetPosOrder}
                    onSubmitOrder={handleSubmitPosOrder}
                    isSubmitting={isSubmitting}
                    submitError={submitError || settingsError}
                    onClearSubmitError={() => setSubmitError('')}
                    validationErrors={posValidationErrors}
                    onClearValidationError={handleClearPosValidationError}
                    notesSectionOpen={posNotesOpen}
                    onToggleNotesSection={setPosNotesOpen}
                    manualReceiptOpen={posManualReceiptOpen}
                    onToggleManualReceipt={setPosManualReceiptOpen}
                    lang={lang}
                    copy={copy}
                  />
                </aside>
              </div>
            ) : (
              /* Mode Pengeluaran: Clean 2-Column Expense Form (Left) + Cash Drawer & Recent Activity (Right) */
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <TransactionForm
                    formData={formData}
                    onChangeFormData={handleChangeFormData}
                    categories={activeCategories}
                    onAddCategory={handleAddCategory}
                    existingTransactions={effectiveTransactions}
                    onSubmitTransaction={handleSubmitExpenseTransaction}
                    onSaveAndPrint={() =>
                      handleSubmitExpenseTransaction({
                        openReceiptOnSuccess: true,
                      })
                    }
                    onPreviewReceipt={handleOpenDraftReceipt}
                    onRequestReset={handleRequestReset}
                    onResetDirect={handleConfirmReset}
                    isSubmitting={isSubmitting}
                    submitError={submitError || settingsError}
                    onClearSubmitError={() => setSubmitError('')}
                    discountSettings={liveSettings?.discount}
                    userRole={activeUserRole}
                    hideFlowHeader={true}
                    lang={lang}
                    copy={copy}
                  />
                </div>

                <aside
                  aria-label={
                    isId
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
            )}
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

        {/* Reset Confirmation Modal (Expense Form) */}
        {resetConfirmOpen && (
          <SimpleDialog
            titleId="reset-confirm-title"
            title={isId ? 'Konfirmasi Reset Formulir' : 'Confirm Form Reset'}
            onClose={() => setResetConfirmOpen(false)}
          >
            <p className="text-xs leading-relaxed text-[var(--tx-text-secondary)]">
              {isId
                ? 'Seluruh isian transaksi yang belum disimpan akan dikosongkan dan formulir dikembalikan ke kondisi awal. Lanjutkan reset?'
                : 'All unsaved transaction entries will be cleared and the form will return to its initial state. Continue?'}
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="min-h-[40px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-4 py-2 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)]"
              >
                {isId ? 'Kembali Mengisi' : 'Keep Editing'}
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[var(--app-danger-solid)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--app-danger-solid-hover)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Ya, Reset Formulir' : 'Yes, Reset Form'}</span>
              </button>
            </div>
          </SimpleDialog>
        )}

        {/* Cashier SOP Modal */}
        {sopModalOpen && (
          <SimpleDialog
            titleId="cashier-sop-title"
            title={
              isId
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
                {isId ? 'Mengerti' : 'Understood'}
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
                {isId ? 'Tutup' : 'Close'}
              </button>
            </div>
          </SimpleDialog>
        )}
      </div>
    </DashboardLayout>
  );
}
