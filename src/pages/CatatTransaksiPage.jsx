import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  History,
  Receipt,
  RotateCcw,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import TransactionTypeSelector from '../components/transactions/TransactionTypeSelector';
import TransactionForm from '../components/transactions/TransactionForm';
import PosProductCatalog from '../components/transactions/PosProductCatalog';
import PosCurrentOrderPanel from '../components/transactions/PosCurrentOrderPanel';
import {
  PosCancelOrderModal,
  PosCustomerNoteModal,
  PosDraftsModal,
  PosQrisModal,
} from '../components/transactions/PosModals';
import RecentTransactions from '../components/transactions/RecentTransactions';
import ReceiptPreview from '../components/transactions/ReceiptPreview';
import { DASHBOARD_COPY } from '../constants/dashboardData';
import {
  fetchProducts,
  getProducts,
  PRODUCTS_UPDATED_EVENT,
} from '../services/productService';
import { fetchInventoryOverview } from '../services/inventoryService';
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
  completePosDraft,
  createTransaction,
  deletePosDraft,
  fetchDraftTransactions,
  getCategoriesForType,
  getCustomCategories,
  getDraftTransactions,
  getRecentTransactions,
  getSharedNotifications,
  invalidateTransactionPageCache,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
  savePosDraft,
} from '../services/transactionService';
import { DATA_SYNC_EVENT, dbState, emitDataSync } from '../lib/workspaceSync';
import { supabase, translateErrorMessage } from '../lib/supabaseClient';
import { mapProductFromDb, mapStoreSettingsFromDb } from '../lib/supabaseMappers';
import { OUTLET_SETTINGS_UPDATED_EVENT } from '../services/outletSettingsService';
import { useAuth } from '../context/authStore';
import { normalizeRoleKey } from '../constants/permissions';
import { useCustomers } from '../hooks/useCustomers';
import { useSellers } from '../hooks/useSellers';
import { useOutletSettings } from '../hooks/useOutletSettings';
import { computeCustomerDirectoryStats } from '../services/customerService';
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
    category: isExpense ? 'Pengeluaran Seller' : 'Penjualan Produk',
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
    sellerId: null,
    sellerName: '',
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
    customerId: null,
    customerName: '',
    customerType: '',
    customerPhone: '',
    customerEmail: '',
    notes: '',
    receiptNumber: '',
    cashExactMode: false,
    cashAmountPaid: '',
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
  const {
    customers: registeredCustomers,
    createCustomer: createPosCustomer,
  } = useCustomers({
    enabled: true,
    channelKey: 'pos-customers',
  });
  const {
    sellers: registeredSellers,
    addSeller: createExpenseSeller,
  } = useSellers({
    enabled: true,
    channelKey: 'pos-sellers',
  });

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
  const [drafts, setDrafts] = useState(() => getDraftTransactions());
  const [catalogProducts, setCatalogProducts] = useState(() => getProducts());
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
  const [activeDraftId, setActiveDraftId] = useState(null);
  const [posOptions, setPosOptions] = useState(createInitialPosOptions);
  const [posDiscountState, setPosDiscountState] = useState(
    createInitialPosDiscountState,
  );
  const [posValidationErrors, setPosValidationErrors] = useState({});
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [draftsModalOpen, setDraftsModalOpen] = useState(false);
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [cancelOrderModalOpen, setCancelOrderModalOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [toastState, setToastState] = useState(null);

  const [receiptModalState, setReceiptModalState] = useState(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [sopModalOpen, setSopModalOpen] = useState(false);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);

  const toastTimerRef = useRef(null);
  const headerPopoverRef = useRef(null);
  const posSubmitLockRef = useRef(false);
  const realtimeRefreshTimerRef = useRef(null);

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
      setDrafts(getDraftTransactions());
      setCatalogProducts(getProducts());
      setCustomCategories(getCustomCategories());
      setNotifications(getSharedNotifications());
    };
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
    window.addEventListener(DATA_SYNC_EVENT, syncWorkspace);

    let active = true;
    Promise.all([
      fetchProducts(),
      fetchInventoryOverview().catch(() => null),
      fetchLatestDashboardTransactions(10).catch(() => null),
      fetchDraftTransactions().catch(() => null),
    ])
      .then(() => {
        if (active) syncWorkspace();
      })
      .catch((err) => {
        if (active) {
          setSubmitError(
            translateErrorMessage(err, {
              fallback: 'Gagal menyinkronkan data transaksi dari database.',
              context: 'POS Sync',
            }),
          );
        }
      });

    return () => {
      active = false;
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
      window.removeEventListener(DATA_SYNC_EVENT, syncWorkspace);
    };
  }, [lang]);

  // Supabase Realtime Sync for POS catalog stock, transactions/drafts, and store settings
  useEffect(() => {
    const authUserId = userIdentity?.authUserId || session?.authUserId;
    if (!supabase || !authUserId) return undefined;

    const scheduleTransactionsSync = () => {
      if (realtimeRefreshTimerRef.current) {
        window.clearTimeout(realtimeRefreshTimerRef.current);
      }
      realtimeRefreshTimerRef.current = window.setTimeout(() => {
        invalidateDashboardAnalyticsCache();
        invalidateTransactionPageCache();
        Promise.all([
          fetchLatestDashboardTransactions(10).catch(() => null),
          fetchDraftTransactions().catch(() => null),
        ]).then(() => {
          setTransactions(getRecentTransactions());
          setDrafts(getDraftTransactions());
        });
      }, 300);
    };

    const channel = supabase
      .channel('pos-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu_items' },
        (payload) => {
          if (payload.eventType === 'DELETE' && payload.old?.id) {
            const nextList = getProducts().filter((p) => p.id !== payload.old.id);
            dbState.products = nextList;
            setCatalogProducts(nextList);
            window.dispatchEvent(
              new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: nextList }),
            );
            return;
          }
          if (payload.new?.id) {
            const mapped = mapProductFromDb(payload.new);
            const current = getProducts();
            const exists = current.some((p) => p.id === mapped.id);
            const nextList = exists
              ? current.map((p) => (p.id === mapped.id ? mapped : p))
              : [...current, mapped].sort(
                  (a, b) => (a.catalogOrder ?? 999) - (b.catalogOrder ?? 999),
                );
            dbState.products = nextList;
            setCatalogProducts(nextList);
            window.dispatchEvent(
              new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: nextList }),
            );
            return;
          }
          void fetchProducts();
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        () => {
          scheduleTransactionsSync();
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'store_settings' },
        (payload) => {
          if (payload.new?.id === 1) {
            const mapped = mapStoreSettingsFromDb(payload.new);
            if (mapped) {
              dbState.storeSettings = mapped;
              emitDataSync('storeSettings');
              window.dispatchEvent(
                new CustomEvent(OUTLET_SETTINGS_UPDATED_EVENT, { detail: mapped }),
              );
            }
          }
        },
      )
      .subscribe();

    return () => {
      if (realtimeRefreshTimerRef.current) {
        window.clearTimeout(realtimeRefreshTimerRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [userIdentity?.authUserId, session?.authUserId]);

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
      const hpp = liveProd
        ? Math.max(0, Math.round(Number(liveProd.hpp) || 0))
        : Math.max(0, Math.round(Number(entry.hpp ?? entry.costPrice) || 0));
      const availableStock = liveProd
        ? Math.max(
            0,
            Math.round(Number(liveProd.stock ?? liveProd.stockQty ?? 0) || 0),
          )
        : Math.max(0, Math.round(Number(entry.availableStock ?? 0) || 0));
      const productName = liveProd?.name || entry.productName;
      return {
        productId: liveProd?.id || entry.productId,
        productName,
        category: 'Penjualan Produk',
        unitPrice,
        hpp,
        unit: liveProd?.unit || entry.unit || 'pcs',
        qty: Math.max(1, Math.min(999, Math.round(Number(entry.qty) || 1))),
        availableStock,
        trackStock: liveProd ? liveProd.trackStock !== false : entry.trackStock !== false,
        itemNote: entry.itemNote || '',
        imageUrl: liveProd ? liveProd.imageUrl || null : entry.imageUrl || null,
      };
    });
  }, [cartItems, catalogProducts]);

  // Derived POS Discount & Tax Summary obeying 100% Supabase store_settings & RBAC
  const posDiscountSummary = useMemo(() => {
    const discCfg = liveSettings?.discount;
    const enabled =
      discCfg?.enabled !== undefined
        ? discCfg.enabled !== false
        : liveSettings?.discountEnabled !== false;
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
    const hasAutoDiscount = false;
    const canManualEditDiscount =
      enabled && (!isCashierRole || allowCashierManual);
    const canUseDiscount = canManualEditDiscount;

    const subtotal = resolvedCartItems.reduce(
      (sum, item) => sum + item.unitPrice * item.qty,
      0,
    );

    const activeMode = posDiscountState.mode || 'percent';
    const displayInputValue = posDiscountState.rawValue;
    let discountAmount = 0;
    let discountLabel = '';
    let hasDiscountLimitError = false;

    if (canManualEditDiscount) {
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

    const taxEnabled = Boolean(
      liveSettings?.taxEnabled ?? liveSettings?.bookkeeping?.taxEnabled ?? false,
    );
    const taxRate = taxEnabled
      ? Math.max(
          0,
          Math.min(
            100,
            Number(liveSettings?.taxRate ?? liveSettings?.bookkeeping?.taxRate ?? 11) || 0,
          ),
        )
      : 0;
    const taxableBase = Math.max(0, subtotal - discountAmount);
    const taxAmount =
      taxEnabled && taxRate > 0 ? Math.round((taxableBase * taxRate) / 100) : 0;
    const finalTotal = taxableBase + taxAmount;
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
      taxEnabled,
      taxRate,
      taxAmount,
      finalTotal,
    };
  }, [
    liveSettings,
    activeUserRole,
    resolvedCartItems,
    posDiscountState,
    isId,
  ]);

  const customerTxCounts = useMemo(() => {
    const { byCustomerId } = computeCustomerDirectoryStats(
      registeredCustomers,
      transactions,
    );
    const counts = {};
    byCustomerId.forEach((stat, id) => {
      counts[id] = stat.completedCount;
    });
    return counts;
  }, [registeredCustomers, transactions]);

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
        paymentMethod: prev.paymentMethod,
        paymentAccountId: prev.paymentAccountId,
      };
    });
  };

  // POS Cart Handlers
  const handleAddCatalogProduct = useCallback(
    (product) => {
      if (!product) return;
      setSubmitError('');
      const trackStock = product.trackStock !== false;
      const availableStock = Math.max(
        0,
        Math.round(Number(product.stock ?? product.stockQty ?? 0) || 0),
      );
      if (trackStock && availableStock <= 0) {
        setSubmitError(
          isId
            ? `Stok ${product.name} sedang habis (0 ${product.unit || 'pcs'}).`
            : `${product.name} is currently out of stock.`,
        );
        return;
      }

      setCartItems((prev) => {
        const existingIdx = prev.findIndex(
          (item) =>
            (product.id && item.productId === product.id) ||
            String(item.productName || '').toLowerCase() ===
              String(product.name || '').toLowerCase(),
        );
        if (existingIdx >= 0) {
          const currentQty = Math.max(1, Number(prev[existingIdx].qty) || 1);
          if (trackStock && currentQty >= availableStock) {
            setSubmitError(
              isId
                ? `Stok ${product.name} tidak mencukupi (tersisa ${availableStock} ${product.unit || 'pcs'}).`
                : `Insufficient stock for ${product.name} (${availableStock} ${product.unit || 'pcs'} left).`,
            );
            return prev;
          }
          return prev.map((item, idx) =>
            idx === existingIdx
              ? {
                  ...item,
                  availableStock,
                  trackStock,
                  qty: trackStock
                    ? Math.min(availableStock, item.qty + 1)
                    : Math.min(999, item.qty + 1),
                }
              : item,
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            productName: product.name,
            category: 'Penjualan Produk',
            hpp: Math.max(0, Math.round(Number(product.hpp) || 0)),
            unitPrice: Math.max(0, Math.round(Number(product.sellingPrice) || 0)),
            unit: product.unit || 'pcs',
            qty: 1,
            availableStock,
            trackStock,
            itemNote: '',
            imageUrl: product.imageUrl || null,
          },
        ];
      });
    },
    [isId],
  );

  const handleUpdateCartItemQty = useCallback(
    (productId, nextQty) => {
      setSubmitError('');
      const cleanQty = Math.round(Number(nextQty) || 0);
      setCartItems((prev) => {
        if (cleanQty <= 0) {
          return prev.filter((item) => item.productId !== productId);
        }
        return prev.map((item) => {
          if (item.productId !== productId) return item;
          const liveProd = catalogProducts.find((p) => p.id === productId);
          const trackStock = liveProd
            ? liveProd.trackStock !== false
            : item.trackStock !== false;
          const availableStock = liveProd
            ? Math.max(0, Math.round(Number(liveProd.stock ?? liveProd.stockQty ?? 0) || 0))
            : Math.max(0, Math.round(Number(item.availableStock ?? 0) || 0));
          if (trackStock && cleanQty > availableStock) {
            setSubmitError(
              isId
                ? `Stok ${item.productName} tidak mencukupi (tersisa ${availableStock} ${item.unit || 'pcs'}).`
                : `Insufficient stock for ${item.productName} (${availableStock} ${item.unit || 'pcs'} left).`,
            );
          }
          const cappedQty = trackStock
            ? Math.max(1, Math.min(availableStock || 1, cleanQty))
            : Math.min(999, cleanQty);
          return { ...item, qty: cappedQty, availableStock, trackStock };
        });
      });
    },
    [catalogProducts, isId],
  );

  const handleUpdateCartItemNote = useCallback((productId, itemNote) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, itemNote } : item,
      ),
    );
  }, []);

  const handleRemoveCartItem = useCallback((productId) => {
    setSubmitError('');
    setCartItems((prev) => prev.filter((item) => item.productId !== productId));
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
      const trackStock = prod ? prod.trackStock !== false : false;
      const availableStock = prod
        ? Math.max(0, Math.round(Number(prod.stock ?? prod.stockQty ?? 0) || 0))
        : 0;

      if (trackStock && availableStock <= 0) {
        setSubmitError(
          isId
            ? `Stok ${prod?.name || preset.productName} sedang habis.`
            : `${prod?.name || preset.productName} is out of stock.`,
        );
        return;
      }

      setPosOptions((prev) => ({
        ...prev,
        channel: preset.channel || 'Toko Fisik',
        paymentMethod,
        paymentAccountId,
        paymentStatus: 'Lunas',
      }));

      setCartItems((prev) => {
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
          return prev.map((item, idx) => {
            if (idx !== existingIdx) return item;
            const targetQty = item.qty + preset.qty;
            return {
              ...item,
              availableStock,
              trackStock,
              qty: trackStock
                ? Math.max(1, Math.min(availableStock, targetQty))
                : Math.min(999, targetQty),
            };
          });
        }

        return [
          ...prev,
          {
            productId: targetId,
            productName: prod?.name || preset.productName,
            category: 'Penjualan Produk',
            unitPrice: preset.unitPrice,
            hpp: Math.max(0, Math.round(Number(prod?.hpp) || 0)),
            unit: prod?.unit || 'pcs',
            qty: trackStock ? Math.min(availableStock, preset.qty) : preset.qty,
            availableStock,
            trackStock,
            itemNote: '',
            imageUrl: prod?.imageUrl || null,
          },
        ];
      });
    },
    [isId, posOptions.paymentAccountId],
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
    setActiveDraftId(null);
    setPosOptions(createInitialPosOptions());
    setPosDiscountState(createInitialPosDiscountState());
    setPosValidationErrors({});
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

  const buildPosOrderPayload = useCallback(
    ({ status = 'completed', txTimestamp }) => {
      const safeTotalDiscount = posDiscountSummary.canUseDiscount
        ? Math.max(0, Math.round(posDiscountSummary.discountAmount || 0))
        : 0;
      const safeDiscountLabel =
        safeTotalDiscount > 0 ? posDiscountSummary.discountLabel : '';
      const allocations = distributeProportionalDiscount(
        resolvedCartItems,
        safeTotalDiscount,
      );

      const menuItemsPayload = resolvedCartItems.map((item, idx) => ({
        productId: item.productId,
        productName: item.productName,
        quantity: item.qty,
        unitPrice: item.unitPrice,
        costPrice: Math.max(0, Math.round(Number(item.hpp) || 0)),
        lineSubtotal: allocations[idx].lineSubtotal,
        discountAmount: allocations[idx].lineDiscount,
        itemNote: String(item.itemNote || '').trim(),
      }));

      const totalQty = resolvedCartItems.reduce((sum, it) => sum + it.qty, 0);
      const firstItem = resolvedCartItems[0];
      const finalTotal = Math.max(0, Math.round(posDiscountSummary.finalTotal || 0));
      const isCash = posOptions.paymentMethod === 'Tunai';
      const cashReceived = posOptions.cashExactMode
        ? finalTotal
        : Math.max(0, Math.round(Number(posOptions.cashAmountPaid) || 0));
      const amountPaid =
        status === 'draft' ? 0 : isCash ? cashReceived : finalTotal;
      const changeAmount =
        status === 'draft' ? 0 : isCash ? Math.max(0, cashReceived - finalTotal) : 0;

      const descriptionText = resolvedCartItems
        .map((it) => `Penjualan ${it.qty} ${it.unit || 'pcs'} ${it.productName}`)
        .join(', ');

      return {
        type: 'income',
        status,
        category: 'Penjualan Produk',
        menuItemId: resolvedCartItems.length === 1 ? firstItem.productId : null,
        productName:
          resolvedCartItems.length === 1
            ? firstItem.productName
            : `${firstItem.productName} (+${resolvedCartItems.length - 1})`,
        qty: totalQty,
        unitPrice: resolvedCartItems.length === 1 ? firstItem.unitPrice : null,
        subtotalAmount: posDiscountSummary.subtotal,
        discountAmount: safeTotalDiscount,
        discountLabel: safeDiscountLabel,
        taxRate: posDiscountSummary.taxRate || 0,
        taxAmount: posDiscountSummary.taxAmount || 0,
        amount: finalTotal,
        amountPaid,
        changeAmount,
        channel: posOptions.channel || 'Toko Fisik',
        salesChannel: posOptions.channel || 'Toko Fisik',
        paymentMethod: posOptions.paymentMethod || 'Tunai',
        paymentAccountId: posOptions.paymentAccountId || null,
        paymentStatus: status === 'draft' ? 'Draft' : posOptions.paymentStatus || 'Lunas',
        paymentReference: posOptions.paymentReference || '',
        paymentRef: posOptions.paymentReference || '',
        description: descriptionText,
        receiptNumber: String(posOptions.receiptNumber || '').trim(),
        customerId: posOptions.customerId || null,
        customerName: posOptions.customerId
          ? String(posOptions.customerName || '').trim()
          : String(posOptions.customerName || '').trim() || 'Pelanggan Umum',
        notes: String(posOptions.notes || '').trim(),
        transactionDate: txTimestamp,
        menuItems: menuItemsPayload,
      };
    },
    [posDiscountSummary, posOptions, resolvedCartItems],
  );

  const validatePosOrderBeforeSave = useCallback(
    ({ isDraft = false } = {}) => {
      const nextValidationErrors = {};
      const trimmedReceipt = String(posOptions.receiptNumber || '').trim();
      if (trimmedReceipt) {
        if (!RECEIPT_PATTERN.test(trimmedReceipt)) {
          nextValidationErrors.receiptNumber = isId
            ? 'Nomor nota hanya boleh berisi huruf, angka, tanda hubung (-), garis miring (/), atau titik (min. 3 karakter).'
            : 'Receipt number may only contain letters, numbers, hyphens, slashes, or dots (min. 3 chars).';
        } else {
          const duplicate = transactions.some(
            (trx) =>
              trx.id !== activeDraftId &&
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

      if (!isDraft) {
        if (
          posOptions.paymentMethod === 'Transfer' &&
          !posOptions.paymentAccountId
        ) {
          nextValidationErrors.paymentAccountId = isId
            ? 'Pilih rekening bank tujuan.'
            : 'Please choose a destination bank account.';
        }

        if (posOptions.paymentMethod === 'Tunai') {
          const cashVal = posOptions.cashExactMode
            ? posDiscountSummary.finalTotal
            : Math.max(0, Math.round(Number(posOptions.cashAmountPaid) || 0));
          if (cashVal < posDiscountSummary.finalTotal) {
            const shortfall = Math.max(0, posDiscountSummary.finalTotal - cashVal);
            nextValidationErrors.cashAmountPaid = isId
              ? `Uang dibayar masih kurang ${formatRupiah(shortfall, false)}.`
              : `Cash received is short by ${formatRupiah(shortfall, false)}.`;
          }
        }
      }

      if (Object.keys(nextValidationErrors).length > 0) {
        setPosValidationErrors(nextValidationErrors);
        return false;
      }
      setPosValidationErrors({});
      return true;
    },
    [activeDraftId, transactions, isId, posDiscountSummary.finalTotal, posOptions],
  );

  // Hold / Save Draft -> public.transactions (status = 'draft', NO stock deduction)
  const handleSavePosDraft = async () => {
    if (
      isSubmitting ||
      isSavingDraft ||
      resolvedCartItems.length === 0 ||
      posDiscountSummary.hasDiscountLimitError
    ) {
      return;
    }
    if (!validatePosOrderBeforeSave({ isDraft: true })) return;

    setSubmitError('');
    setIsSavingDraft(true);
    try {
      const txTimestamp = getCurrentWibDateTimeLocal();
      const payload = buildPosOrderPayload({ status: 'draft', txTimestamp });
      const res = await savePosDraft(payload, activeDraftId);
      setDrafts(res.drafts || getDraftTransactions());

      const draftCode =
        res.transaction?.invoiceNumber ||
        res.transaction?.transactionCode ||
        res.transaction?.id;

      setCartItems([]);
      setActiveDraftId(null);
      setPosOptions(createInitialPosOptions());
      setPosDiscountState(createInitialPosDiscountState());
      setPosValidationErrors({});

      showToast(
        isId
          ? `Draft ${draftCode} berhasil disimpan tanpa memotong stok.`
          : `Draft ${draftCode} saved without deducting stock.`,
      );
    } catch (err) {
      setSubmitError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyimpan draft pesanan ke database.',
          context: 'POS Save Draft',
        }),
      );
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleLoadDraftToCart = useCallback(
    (draft) => {
      if (!draft) return;
      setSubmitError('');
      setPosValidationErrors({});

      const items =
        Array.isArray(draft.menuItems) && draft.menuItems.length > 0
          ? draft.menuItems
          : draft.productName
            ? [
                {
                  productId: draft.menuItemId || draft.productName,
                  productName: draft.productName,
                  quantity: draft.qty || 1,
                  unitPrice: draft.unitPrice || draft.amount || 0,
                },
              ]
            : [];

      const restoredCart = items.map((line) => {
        const liveProd = catalogProducts.find(
          (p) =>
            (line.productId && p.id === line.productId) ||
            (line.productName &&
              String(p.name || '').toLowerCase() ===
                String(line.productName || '').toLowerCase()),
        );
        return {
          productId: liveProd?.id || line.productId || line.productName,
          productName: liveProd?.name || line.productName || 'Produk',
          category: 'Penjualan Produk',
          unitPrice: liveProd
            ? Math.max(0, Math.round(Number(liveProd.sellingPrice) || 0))
            : Math.max(0, Math.round(Number(line.unitPrice) || 0)),
          hpp: liveProd
            ? Math.max(0, Math.round(Number(liveProd.hpp) || 0))
            : Math.max(0, Math.round(Number(line.costPrice ?? line.hpp) || 0)),
          unit: liveProd?.unit || 'pcs',
          qty: Math.max(1, Math.round(Number(line.quantity ?? line.qty) || 1)),
          availableStock: liveProd
            ? Math.max(0, Math.round(Number(liveProd.stock ?? liveProd.stockQty ?? 0) || 0))
            : 0,
          trackStock: liveProd ? liveProd.trackStock !== false : true,
          itemNote: line.itemNote ?? line.item_note ?? '',
          imageUrl: liveProd?.imageUrl || null,
        };
      });

      const method =
        draft.paymentMethod === 'QRIS' || draft.paymentMethod === 'Transfer'
          ? draft.paymentMethod
          : 'Tunai';

      const matchedCustomer = draft.customerId
        ? registeredCustomers.find((c) => c.id === draft.customerId) || null
        : null;
      const restoredCustomerName = matchedCustomer
        ? matchedCustomer.name
        : draft.customerName &&
            !/^walk-in\s+guest$/i.test(draft.customerName) &&
            draft.customerName !== 'Pelanggan Umum'
          ? draft.customerName
          : '';

      setCartItems(restoredCart);
      setActiveDraftId(draft.id);
      setPosOptions({
        channel: draft.salesChannel || draft.channel || 'Toko Fisik',
        paymentMethod: method,
        paymentAccountId:
          method === 'Transfer' ? draft.paymentAccountId || 'ACC-BCA-8821' : null,
        paymentStatus: 'Lunas',
        paymentReference: draft.paymentRef || draft.paymentReference || '',
        customerId: draft.customerId || null,
        customerName: restoredCustomerName,
        customerType:
          matchedCustomer?.customerType || (draft.customerId ? 'Reguler' : ''),
        customerPhone: matchedCustomer?.phone || '',
        customerEmail: matchedCustomer?.email || '',
        notes: draft.notes || '',
        receiptNumber:
          draft.receiptNumber &&
          draft.receiptNumber !== draft.invoiceNumber &&
          draft.receiptNumber !== draft.id
            ? draft.receiptNumber
            : '',
        cashExactMode: false,
        cashAmountPaid: '',
      });

      if (Number(draft.discountAmount) > 0) {
        setPosDiscountState({
          open: true,
          touchedManually: true,
          mode: 'fixed',
          rawValue: String(Math.round(Number(draft.discountAmount))),
        });
      } else {
        setPosDiscountState(createInitialPosDiscountState());
      }

      showToast(
        isId
          ? `Draft ${draft.invoiceNumber || draft.id} dimuat ke keranjang.`
          : `Draft ${draft.invoiceNumber || draft.id} loaded to cart.`,
      );
    },
    [catalogProducts, isId, registeredCustomers, showToast],
  );

  const handleDeleteDraft = useCallback(
    async (draftId) => {
      try {
        const nextDrafts = await deletePosDraft(draftId);
        setDrafts(nextDrafts);
        if (activeDraftId === draftId) {
          setActiveDraftId(null);
        }
        showToast(isId ? 'Draft pesanan dihapus.' : 'Order draft deleted.');
      } catch (err) {
        setSubmitError(
          translateErrorMessage(err, {
            fallback: 'Gagal menghapus draft pesanan.',
            context: 'POS Delete Draft',
          }),
        );
      }
    },
    [activeDraftId, isId, showToast],
  );

  // POS Checkout Save -> public.transactions (completed, deducts stock atomically)
  const handleSubmitPosOrder = async ({ openReceiptOnSuccess = true } = {}) => {
    if (isSubmitting || posSubmitLockRef.current) {
      return;
    }
    if (resolvedCartItems.length === 0) {
      setSubmitError(
        isId
          ? 'Pilih minimal 1 produk terlebih dahulu.'
          : 'Please select at least 1 product first.',
      );
      return;
    }
    if (posDiscountSummary.hasDiscountLimitError) {
      return;
    }

    if (!validatePosOrderBeforeSave({ isDraft: false })) {
      return;
    }

    setSubmitError('');
    setIsSubmitting(true);
    posSubmitLockRef.current = true;

    try {
      const txTimestamp = getCurrentWibDateTimeLocal();
      setLiveWibDateTime(txTimestamp);

      const payload = buildPosOrderPayload({ status: 'completed', txTimestamp });
      const result = activeDraftId
        ? await completePosDraft(activeDraftId, payload)
        : await createTransaction(payload);

      setTransactions(result.transactions);
      setDrafts(getDraftTransactions());
      setCatalogProducts(getProducts());
      setNotifications(getSharedNotifications());
      invalidateDashboardAnalyticsCache();
      invalidateTransactionPageCache();

      const receiptForSlip = result.transaction;
      const receiptCatLabel =
        resolvedCartItems.length > 1
          ? resolvedCartItems.map((it) => `Penjualan ${it.productName}`).join(', ')
          : null;

      const officialDocNo =
        receiptForSlip.invoiceNumber ||
        receiptForSlip.transactionCode ||
        receiptForSlip.receiptNumber ||
        receiptForSlip.id;
      const amountText = formatRupiah(receiptForSlip.amount, true);

      const stockParts = [];
      const prodMut = result.productStockMutation;
      if (resolvedCartItems.length === 1 && prodMut?.deducted > 0) {
        stockParts.push(
          isId
            ? `Stok ${prodMut.productName} berkurang ${prodMut.deducted} pcs.`
            : `${prodMut.productName} stock reduced by ${prodMut.deducted} pcs.`,
        );
      } else if (resolvedCartItems.length > 1 && prodMut?.deducted > 0) {
        stockParts.push(
          isId
            ? `Stok produk menu otomatis diperbarui.`
            : `Menu product stocks updated automatically.`,
        );
      }

      const stockSuffix = stockParts.length > 0 ? ` ${stockParts.join(' ')}` : '';
      showToast(
        (isId
          ? `Transaksi ${officialDocNo} (${amountText} via ${receiptForSlip.paymentLabel}) berhasil dicatat.`
          : `Transaction ${officialDocNo} (${amountText} via ${receiptForSlip.paymentLabel}) saved.`) +
          stockSuffix,
        receiptForSlip,
        receiptCatLabel,
      );

      setQrisModalOpen(false);
      setCartItems([]);
      setActiveDraftId(null);
      setPosOptions(createInitialPosOptions());
      setPosDiscountState(createInitialPosDiscountState());

      if (openReceiptOnSuccess) {
        handleOpenSavedReceipt(receiptForSlip, receiptCatLabel);
      }
    } catch (err) {
      setSubmitError(
        translateErrorMessage(err, {
          fallback:
            'Gagal menyimpan pesanan. Data keranjang tetap dipertahankan agar Anda dapat mencoba lagi.',
          context: 'POS Checkout',
        }),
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
            formData.sellerId ||
            String(formData.sellerName || '').trim() ||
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
        next.category =
          patch.type === 'expense'
            ? 'Pengeluaran Seller'
            : nextList[0]?.id || 'Penjualan Produk';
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
        next.sellerId = null;
        next.sellerName = '';
        next.channel = patch.type === 'income' ? 'Toko Fisik' : null;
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
      setNotifications(getSharedNotifications());
      invalidateDashboardAnalyticsCache();
      invalidateTransactionPageCache();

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
        translateErrorMessage(err, {
          fallback:
            'Gagal menyimpan pengeluaran. Data formulir tetap dipertahankan agar Anda dapat mencoba lagi.',
          context: 'Expense Submit',
        }),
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
      formData.paymentMethod === 'QRIS'
        ? 'QRIS'
        : formData.paymentMethod === 'Tunai' || formData.paymentMethod === 'cash'
          ? isId
            ? 'Tunai'
            : 'Cash'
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
    if (menuId === 'customers') {
      navigate('/pelanggan');
      return;
    }
    if (menuId === 'sellers') {
      navigate('/seller');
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

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Gunakan menu Pemasukan untuk penjualan produk di meja kasir, dan menu Pengeluaran untuk mencatat pengeluaran seller toko.'
        : 'Use Income for store product sales and Expense to record store operational costs.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Seluruh transaksi yang dicatat tersinkronisasi ke database Supabase toko dengan jejak audit kasir, pemotongan stok produk, dan mutasi stok real-time.'
        : 'All recorded transactions sync directly to the store Supabase database with cashier audit logs, product stock deduction, and real-time stock movements.',
    },
  };

  const compactDateLabel = formatCompactDateBadge(liveWibDateTime, lang);
  const recentCountBadge = Math.min(5, transactions.length);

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
      onInspectStaff={() =>
        navigate('/dashboard', { state: { openSection: 'staff' } })
      }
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
                  {isId ? 'Lihat Nota' : 'View Receipt'}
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
            {/* Page Title */}
            <div className="min-w-0">
              <h1 className="text-xl font-extrabold tracking-tight text-[var(--tx-text-primary)] sm:text-2xl">
                {copy.pageTitle}
              </h1>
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
                        transactions={transactions}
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
                  className="w-full lg:sticky lg:top-4 lg:w-[395px] lg:shrink-0 xl:w-[425px]"
                >
                  <PosCurrentOrderPanel
                    cartItems={resolvedCartItems}
                    onUpdateItemQty={handleUpdateCartItemQty}
                    onUpdateItemNote={handleUpdateCartItemNote}
                    onRemoveItem={handleRemoveCartItem}
                    posOptions={posOptions}
                    onChangePosOptions={handleChangePosOptions}
                    discountState={posDiscountState}
                    onChangeDiscountState={handleChangePosDiscountState}
                    discountSummary={posDiscountSummary}
                    draftsCount={drafts.length}
                    activeDraftId={activeDraftId}
                    onOpenDraftsModal={() => setDraftsModalOpen(true)}
                    onOpenCustomerModal={() => setCustomerModalOpen(true)}
                    onResetCustomer={() =>
                      handleChangePosOptions({
                        customerId: null,
                        customerName: '',
                        customerType: '',
                        customerPhone: '',
                        customerEmail: '',
                      })
                    }
                    onSaveDraft={handleSavePosDraft}
                    onRequestCancelOrder={() => {
                      if (cartItems.length > 0 || activeDraftId) {
                        setCancelOrderModalOpen(true);
                      } else {
                        handleResetPosOrder();
                      }
                    }}
                    onSubmitOrder={handleSubmitPosOrder}
                    onOpenQrisModal={() => setQrisModalOpen(true)}
                    isSubmitting={isSubmitting}
                    isSavingDraft={isSavingDraft}
                    submitError={submitError || settingsError}
                    onClearSubmitError={() => setSubmitError('')}
                    validationErrors={posValidationErrors}
                    onClearValidationError={handleClearPosValidationError}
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
                    sellers={registeredSellers}
                    onCreateSeller={(sellerPayload, langCode) =>
                      createExpenseSeller(sellerPayload, langCode)
                    }
                    onAddCategory={handleAddCategory}
                    existingTransactions={transactions}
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
                      ? 'Aktivitas Terakhir'
                      : 'Recent Activity'
                  }
                  className="space-y-5 lg:col-span-4"
                >
                  <RecentTransactions
                    transactions={transactions}
                    onViewAll={() => navigate('/riwayat-transaksi')}
                    onSelectTransaction={handleOpenSavedReceipt}
                    copy={copy}
                  />
                </aside>
              </div>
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

        {/* POS Modals: Customer/Note, Saved Drafts, QRIS Confirmation, Cancel Confirm */}
        <PosCustomerNoteModal
          open={customerModalOpen}
          customerId={posOptions.customerId}
          customerName={posOptions.customerName}
          customerType={posOptions.customerType}
          customerPhone={posOptions.customerPhone}
          customerEmail={posOptions.customerEmail}
          notes={posOptions.notes}
          receiptNumber={posOptions.receiptNumber}
          customers={registeredCustomers}
          customerTxCounts={customerTxCounts}
          onCreateCustomer={(custPayload) => createPosCustomer(custPayload, lang)}
          onSave={(patch) => handleChangePosOptions(patch)}
          onClose={() => setCustomerModalOpen(false)}
          lang={lang}
        />

        <PosDraftsModal
          open={draftsModalOpen}
          drafts={drafts}
          activeDraftId={activeDraftId}
          onSelectDraft={handleLoadDraftToCart}
          onDeleteDraft={handleDeleteDraft}
          onClose={() => setDraftsModalOpen(false)}
          lang={lang}
        />

        <PosQrisModal
          open={qrisModalOpen}
          totalAmount={posDiscountSummary.finalTotal}
          qrisImageUrl={liveSettings?.pos?.qrisImageUrl || ''}
          paymentReference={posOptions.paymentReference || ''}
          onChangeReference={(val) =>
            handleChangePosOptions({ paymentReference: val })
          }
          isSubmitting={isSubmitting}
          isOwnerRole={activeUserRole === 'owner'}
          onOpenQrisSettings={() => {
            setQrisModalOpen(false);
            navigate('/pengaturan-gerai', { state: { initialTab: 'pos_receipt' } });
          }}
          onConfirmPaid={() => handleSubmitPosOrder({ openReceiptOnSuccess: true })}
          onClose={() => setQrisModalOpen(false)}
          lang={lang}
        />

        <PosCancelOrderModal
          open={cancelOrderModalOpen}
          onConfirm={handleResetPosOrder}
          onClose={() => setCancelOrderModalOpen(false)}
          lang={lang}
        />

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
