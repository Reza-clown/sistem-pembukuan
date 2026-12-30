import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  HelpCircle,
  History,
  Receipt,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import TransactionTypeSelector from '../components/transactions/TransactionTypeSelector';
import PosProductCatalog from '../components/transactions/PosProductCatalog';
import { PosCheckoutPanel } from '../components/transactions/PosCurrentOrderPanel';
import {
  PosCancelOrderModal,
  PosCustomerNoteModal,
  PosDraftsModal,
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
  OUTLET_CASHIER_SESSION,
  TRANSACTION_CATEGORIES,
  TRANSACTION_COPY,
} from '../constants/transactionData';
import { getCategoryIconName } from '../utils/categoryIcons';
import {
  completePosDraft,
  createTransaction,
  deletePosDraft,
  fetchDraftTransactions,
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
import {
  forceRedirectToLogin,
  getFriendlyPageErrorMessage,
  isSessionExpiredError,
} from '../utils/authSession';
import { mapProductFromDb, mapStoreSettingsFromDb } from '../lib/supabaseMappers';
import { OUTLET_SETTINGS_UPDATED_EVENT } from '../services/outletSettingsService';
import { useAuth } from '../context/authStore';
import { normalizeRoleKey } from '../constants/permissions';
import { useCustomers } from '../hooks/useCustomers';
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
    cashExactMode: true,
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
  const [cancelOrderModalOpen, setCancelOrderModalOpen] = useState(false);
  const [isMobileCheckoutOpen, setIsMobileCheckoutOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [toastState, setToastState] = useState(null);

  const [receiptModalState, setReceiptModalState] = useState(null);
  const [sopModalOpen, setSopModalOpen] = useState(false);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);

  const toastTimerRef = useRef(null);
  const headerPopoverRef = useRef(null);
  const mobileSheetRef = useRef(null);
  const posSubmitLockRef = useRef(false);
  const realtimeRefreshTimerRef = useRef(null);

  const closeMobileCheckoutSheet = useCallback(() => {
    if (
      typeof document !== 'undefined' &&
      mobileSheetRef.current &&
      document.activeElement instanceof HTMLElement &&
      mobileSheetRef.current.contains(document.activeElement)
    ) {
      document.activeElement.blur();
    }
    setIsMobileCheckoutOpen(false);
  }, []);

  useEffect(() => {
    if (!isMobileCheckoutOpen) return undefined;
    const handleKeyDown = (event) => {
      if (
        event.key === 'Escape' &&
        !customerModalOpen &&
        !draftsModalOpen &&
        !cancelOrderModalOpen
      ) {
        closeMobileCheckoutSheet();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isMobileCheckoutOpen,
    customerModalOpen,
    draftsModalOpen,
    cancelOrderModalOpen,
    closeMobileCheckoutSheet,
  ]);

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
        if (isSessionExpiredError(err)) {
          void forceRedirectToLogin('session_expired');
          return;
        }
        if (active) {
          setSubmitError(
            getFriendlyPageErrorMessage(err, {
              lang,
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

  const incomeCategories = useMemo(() => {
    const merged = [
      ...(customCategories.income || []),
      ...dynamicProductCategories,
      ...(TRANSACTION_CATEGORIES.income || []),
    ];
    const seen = new Set();
    return merged.filter((cat) => {
      const key = String(cat?.id || '').toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [dynamicProductCategories, customCategories]);

  const allCategoriesMap = useMemo(() => {
    const map = {};
    for (const cat of incomeCategories) {
      map[cat.id] = cat;
    }
    return map;
  }, [incomeCategories]);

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

  // Enrich cart items with live Supabase menu_items price, buy_price, stock, unit, and category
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
      const buyPrice = liveProd
        ? Math.max(0, Math.round(Number(liveProd.buyPrice ?? liveProd.hpp) || 0))
        : Math.max(0, Math.round(Number(entry.buyPrice ?? entry.hpp ?? entry.costPrice) || 0));
      const availableStock = liveProd
        ? Math.max(
            0,
            Math.round(Number(liveProd.stock ?? liveProd.stockQty ?? 0) || 0),
          )
        : Math.max(0, Math.round(Number(entry.availableStock ?? 0) || 0));
      const productName = liveProd?.name || entry.productName;
      return {
        productId: liveProd?.id || entry.productId,
        hasValidMenuId: Boolean(liveProd?.id),
        productName,
        category: 'Penjualan Produk',
        unitPrice,
        buyPrice,
        hpp: buyPrice,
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
            buyPrice: Math.max(0, Math.round(Number(product.buyPrice ?? product.hpp) || 0)),
            hpp: Math.max(0, Math.round(Number(product.buyPrice ?? product.hpp) || 0)),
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
      if (
        cleanQty <= 0 &&
        cartItems.filter((item) => item.productId !== productId).length === 0
      ) {
        closeMobileCheckoutSheet();
      }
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
    [catalogProducts, cartItems, closeMobileCheckoutSheet, isId],
  );

  const handleUpdateCartItemNote = useCallback((productId, itemNote) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, itemNote } : item,
      ),
    );
  }, []);

  const handleRemoveCartItem = useCallback(
    (productId) => {
      setSubmitError('');
      if (cartItems.filter((item) => item.productId !== productId).length === 0) {
        closeMobileCheckoutSheet();
      }
      setCartItems((prev) => prev.filter((item) => item.productId !== productId));
    },
    [cartItems, closeMobileCheckoutSheet],
  );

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
            buyPrice: Math.max(0, Math.round(Number(prod?.buyPrice ?? prod?.hpp) || 0)),
            hpp: Math.max(0, Math.round(Number(prod?.buyPrice ?? prod?.hpp) || 0)),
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
    closeMobileCheckoutSheet();
    showToast(
      isId
        ? 'Pesanan saat ini dikosongkan.'
        : 'Current order has been cleared.',
    );
  }, [isId, showToast, closeMobileCheckoutSheet]);

  const handleOpenSavedReceipt = useCallback(
    (trx, explicitCategoryLabel = null, { autoPrint = false } = {}) => {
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
        autoPrint,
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

      const menuItemsPayload = resolvedCartItems.map((item, idx) => {
        const itemBuyPrice = Math.max(
          0,
          Math.round(Number(item.buyPrice ?? item.hpp) || 0),
        );
        return {
          productId: item.hasValidMenuId ? item.productId : null,
          productName: item.productName,
          quantity: item.qty,
          unitPrice: item.unitPrice,
          buyPrice: itemBuyPrice,
          costPrice: itemBuyPrice,
          lineSubtotal: allocations[idx].lineSubtotal,
          discountAmount: allocations[idx].lineDiscount,
          itemNote: String(item.itemNote || '').trim(),
        };
      });

      const totalQty = resolvedCartItems.reduce((sum, it) => sum + it.qty, 0);
      const firstItem = resolvedCartItems[0];
      const finalTotal = Math.max(0, Math.round(posDiscountSummary.finalTotal || 0));
      const taxAmount = Math.max(0, Math.round(posDiscountSummary.taxAmount || 0));
      const costTotal = resolvedCartItems.reduce(
        (sum, it) =>
          sum +
          Math.max(0, Math.round(Number(it.buyPrice ?? it.hpp) || 0)) *
            Math.max(1, Math.round(Number(it.qty) || 1)),
        0,
      );
      const unitBuyPrice =
        resolvedCartItems.length === 1
          ? Math.max(0, Math.round(Number(firstItem.buyPrice ?? firstItem.hpp) || 0))
          : totalQty > 0
            ? Math.round(costTotal / totalQty)
            : 0;
      const netRevenue = Math.max(0, finalTotal - taxAmount);
      const profit = Math.round(netRevenue - costTotal);

      const isCash = posOptions.paymentMethod === 'Tunai';
      const hasManualCashInput =
        !posOptions.cashExactMode &&
        posOptions.cashAmountPaid !== '' &&
        posOptions.cashAmountPaid !== null &&
        posOptions.cashAmountPaid !== undefined;
      const cashReceived = !hasManualCashInput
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
        menuItemId:
          resolvedCartItems.length === 1 && firstItem.hasValidMenuId
            ? firstItem.productId
            : null,
        productName:
          resolvedCartItems.length === 1
            ? firstItem.productName
            : `${firstItem.productName} (+${resolvedCartItems.length - 1})`,
        qty: totalQty,
        unitPrice: resolvedCartItems.length === 1 ? firstItem.unitPrice : null,
        unitBuyPrice,
        costTotal,
        profit,
        subtotalAmount: posDiscountSummary.subtotal,
        discountAmount: safeTotalDiscount,
        discountLabel: safeDiscountLabel,
        taxRate: posDiscountSummary.taxRate || 0,
        taxAmount,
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
          const hasManualCashInput =
            !posOptions.cashExactMode &&
            posOptions.cashAmountPaid !== '' &&
            posOptions.cashAmountPaid !== null &&
            posOptions.cashAmountPaid !== undefined;
          const cashVal = !hasManualCashInput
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
      closeMobileCheckoutSheet();

      showToast(
        isId
          ? `Draft ${draftCode} berhasil disimpan tanpa memotong stok.`
          : `Draft ${draftCode} saved without deducting stock.`,
      );
    } catch (err) {
      if (isSessionExpiredError(err)) {
        void forceRedirectToLogin('session_expired');
        return;
      }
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
          buyPrice: liveProd
            ? Math.max(0, Math.round(Number(liveProd.buyPrice ?? liveProd.hpp) || 0))
            : Math.max(0, Math.round(Number(line.buyPrice ?? line.costPrice ?? line.hpp) || 0)),
          hpp: liveProd
            ? Math.max(0, Math.round(Number(liveProd.buyPrice ?? liveProd.hpp) || 0))
            : Math.max(0, Math.round(Number(line.buyPrice ?? line.costPrice ?? line.hpp) || 0)),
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
        cashExactMode: true,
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

      const receiptForSlip = result?.transaction;
      if (!receiptForSlip) {
        throw new Error(
          isId
            ? 'Data transaksi tersimpan belum lengkap. Muat ulang halaman untuk memeriksa.'
            : 'Saved transaction data was incomplete. Please reload to verify.',
        );
      }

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
      const warningSuffix = result.stockWarning ? ` (${result.stockWarning})` : '';

      setCartItems([]);
      setActiveDraftId(null);
      setPosOptions(createInitialPosOptions());
      setPosDiscountState(createInitialPosDiscountState());
      closeMobileCheckoutSheet();

      showToast(
        (isId
          ? `Transaksi ${officialDocNo} (${amountText} via ${receiptForSlip.paymentLabel}) berhasil dicatat.`
          : `Transaction ${officialDocNo} (${amountText} via ${receiptForSlip.paymentLabel}) saved.`) +
          stockSuffix +
          warningSuffix,
        receiptForSlip,
        receiptCatLabel,
      );

      if (openReceiptOnSuccess) {
        handleOpenSavedReceipt(receiptForSlip, receiptCatLabel, {
          autoPrint: Boolean(liveSettings?.receipt?.autoPrintOnSave),
        });
      }

      // Non-blocking background UI & cache refresh — never fail or show error toast after transaction saved
      try {
        setTransactions(result.transactions || getRecentTransactions());
        setDrafts(getDraftTransactions());
        setCatalogProducts(getProducts());
        setNotifications(getSharedNotifications());
        invalidateDashboardAnalyticsCache();
        invalidateTransactionPageCache();
      } catch (syncErr) {
        if (import.meta.env?.DEV) {
          console.warn('[POS PostSaveSync]', syncErr);
        }
      }
    } catch (err) {
      if (isSessionExpiredError(err)) {
        void forceRedirectToLogin('session_expired');
        return;
      }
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
        ? 'Gunakan menu Pemasukan untuk penjualan produk di meja kasir.'
        : 'Use Income for store product sales at the cashier counter.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Seluruh transaksi yang dicatat langsung tersimpan rapi ke pembukuan toko dengan catatan kasir dan pembaruan stok produk secara otomatis.'
        : 'All recorded transactions sync directly to the store ledger with cashier logs and automatic product stock updates.',
    },
  };

  const compactDateLabel = formatCompactDateBadge(liveWibDateTime, lang);
  const recentCountBadge = Math.min(5, transactions.length);
  const totalCartItemQty = resolvedCartItems.reduce(
    (sum, item) => sum + Math.max(0, Math.round(Number(item.qty) || 0)),
    0,
  );

  const sharedCheckoutProps = {
    cartItems: resolvedCartItems,
    onUpdateItemQty: handleUpdateCartItemQty,
    onUpdateItemNote: handleUpdateCartItemNote,
    onRemoveItem: handleRemoveCartItem,
    posOptions,
    onChangePosOptions: handleChangePosOptions,
    discountState: posDiscountState,
    onChangeDiscountState: handleChangePosDiscountState,
    discountSummary: posDiscountSummary,
    draftsCount: drafts.length,
    activeDraftId,
    onOpenDraftsModal: () => setDraftsModalOpen(true),
    onOpenCustomerModal: () => setCustomerModalOpen(true),
    onResetCustomer: () =>
      handleChangePosOptions({
        customerId: null,
        customerName: '',
        customerType: '',
        customerPhone: '',
        customerEmail: '',
      }),
    onSaveDraft: handleSavePosDraft,
    onRequestCancelOrder: () => {
      if (cartItems.length > 0 || activeDraftId) {
        setCancelOrderModalOpen(true);
      } else {
        handleResetPosOrder();
      }
    },
    onSubmitOrder: handleSubmitPosOrder,
    isSubmitting,
    isSavingDraft,
    submitError: submitError || settingsError,
    onClearSubmitError: () => setSubmitError(''),
    validationErrors: posValidationErrors,
    onClearValidationError: handleClearPosValidationError,
    lang,
    copy,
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
      onInspectStaff={() =>
        navigate('/dashboard', { state: { openSection: 'staff' } })
      }
      scrollAreaClassName="bg-[var(--app-page-bg)]"
    >
      <div
        className={`transaction-page text-[var(--tx-text-primary)] ${
          resolvedCartItems.length > 0 ? 'pb-28 lg:pb-6' : ''
        }`}
      >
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

              {/* Quick Recent Transactions Button + Popover */}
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

              {/* Mobile Drafts Shortcut (< lg) */}
              <button
                type="button"
                onClick={() => setDraftsModalOpen(true)}
                aria-label={
                  isId
                    ? `Buka daftar Draft Tersimpan (${drafts.length})`
                    : `Open Saved Drafts (${drafts.length})`
                }
                className={`btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] lg:hidden ${
                  drafts.length > 0
                    ? 'border-[var(--tx-warning-border)] bg-[var(--tx-warning-bg)] text-[var(--tx-warning-text)]'
                    : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-primary)]'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isId ? 'Draft' : 'Drafts'}</span>
                {drafts.length > 0 && (
                  <span className="inline-flex h-4 min-w-[18px] items-center justify-center rounded-full bg-[var(--app-warning-solid)] px-1 text-[10px] font-extrabold text-white tabular-nums">
                    {drafts.length}
                  </span>
                )}
              </button>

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

          {/* Sub-bar Left: Pemasukan Indicator + Live WIB Timestamp */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <TransactionTypeSelector
                value="income"
                onChange={() => {}}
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

        {/* 2-Column POS Catalog (Left) + Sticky Current Order Checkout (Right) */}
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
            className="hidden w-full lg:sticky lg:top-4 lg:block lg:w-[395px] lg:shrink-0 xl:w-[425px]"
          >
            <PosCheckoutPanel {...sharedCheckoutProps} variant="panel" />
          </aside>
        </div>

        {/* Sticky Bottom Checkout Bar (< lg) */}
        {resolvedCartItems.length > 0 && !isMobileCheckoutOpen && (
          <div
            role="region"
            aria-label={isId ? 'Ringkasan keranjang cepat' : 'Quick cart summary'}
            className="anim-sticky-bar-in fixed inset-x-0 bottom-0 z-30 border-t border-[var(--tx-border)] bg-[var(--tx-card-bg)]/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-6px_rgba(24,20,16,0.12)] backdrop-blur-md lg:hidden"
          >
            <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
              <div className="min-w-0 tabular-nums">
                <p className="text-[11px] font-semibold text-[var(--tx-text-secondary)]">
                  {totalCartItemQty} {isId ? 'item' : 'items'}
                </p>
                <p className="truncate text-base font-black tracking-tight text-[var(--tx-text-primary)]">
                  {formatRupiah(posDiscountSummary.finalTotal, true)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileCheckoutOpen(true)}
                className="btn-press inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--tx-primary)] px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--tx-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)]"
              >
                <span>{isId ? 'Lanjut Bayar' : 'Checkout'}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Mobile Payment Bottom Sheet (< lg, mounted only while open) */}
        {isMobileCheckoutOpen && resolvedCartItems.length > 0 && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-checkout-sheet-title"
            className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden"
          >
            <div
              aria-hidden="true"
              onClick={closeMobileCheckoutSheet}
              className="anim-backdrop-in fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            />

            <div
              ref={mobileSheetRef}
              className="anim-drawer-in relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-[var(--tx-border)] bg-[var(--tx-card-bg)] shadow-2xl"
            >
              {/* Sticky Sheet Header */}
              <div className="shrink-0 border-b border-[var(--tx-divider)] px-4 pt-2.5 pb-3">
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--tx-border-hover)]"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2
                      id="mobile-checkout-sheet-title"
                      className="truncate text-sm font-extrabold tracking-tight text-[var(--tx-text-primary)]"
                    >
                      {isId
                        ? `Ringkasan & Pembayaran (${totalCartItemQty} item)`
                        : `Summary & Payment (${totalCartItemQty} items)`}
                    </h2>
                    {activeDraftId && (
                      <p className="mt-0.5 text-[10px] font-bold text-[var(--tx-warning-text)]">
                        {isId ? 'Melanjutkan Draft Tersimpan' : 'Resuming Saved Draft'}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={closeMobileCheckoutSheet}
                    aria-label={isId ? 'Tutup rincian pembayaran' : 'Close payment sheet'}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--tx-text-secondary)] transition-colors hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <PosCheckoutPanel {...sharedCheckoutProps} variant="sheet" />
            </div>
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
            outletSettings={liveSettings}
            autoPrint={Boolean(receiptModalState.autoPrint)}
            onClose={() => setReceiptModalState(null)}
            lang={lang}
          />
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
