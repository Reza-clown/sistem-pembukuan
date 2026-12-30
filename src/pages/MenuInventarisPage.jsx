import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Box,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Download,
  Package,
  Plus,
  RefreshCw,
  Tag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import ManageCategoriesModal from '../components/common/ManageCategoriesModal';
import InventorySummaryCards from '../components/inventory/InventorySummaryCards';
import InventoryCategoryTabs from '../components/inventory/InventoryCategoryTabs';
import InventoryFilterBar from '../components/inventory/InventoryFilterBar';
import InventoryTable from '../components/inventory/InventoryTable';
import RestockPanel from '../components/inventory/RestockPanel';
import AddProductModal from '../components/inventory/AddProductModal';
import AddMaterialModal from '../components/inventory/AddMaterialModal';
import StockAdjustmentModal from '../components/inventory/StockAdjustmentModal';
import StockOpnameModal from '../components/inventory/StockOpnameModal';
import InventoryItemModal from '../components/inventory/InventoryItemModal';
import { DASHBOARD_COPY } from '../constants/dashboardData';
import { useAuth } from '../context/authStore';
import { normalizeRoleKey } from '../constants/permissions';
import { useOutletSettings } from '../hooks/useOutletSettings';
import {
  INVENTORY_COPY,
  INVENTORY_OUTLET_CONTEXT,
} from '../constants/inventoryData';
import {
  addCustomInventoryCategory,
  createInventoryItem,
  exportInventoryCsv,
  deleteInventoryItem,
  fetchInventoryOverview,
  getAllInventoryCategories,
  getInventoryItems,
  getStockMovements,
  recordStockAdjustment,
  toggleInventoryItemStatus,
  updateInventoryItem,
} from '../services/inventoryService';
import {
  fetchDashboardAnalytics,
  getCachedDashboardAnalytics,
  invalidateDashboardAnalyticsCache,
} from '../services/dashboardService';
import {
  adjustMenuProductStock,
  createProduct,
  deleteProduct,
  fetchProducts,
  getProducts,
  PRODUCTS_UPDATED_EVENT,
  runBulkProductStockOpname,
  toggleProductStatus,
  updateProduct,
} from '../services/productService';
import { DATA_SYNC_EVENT } from '../lib/workspaceSync';
import { supabase, translateErrorMessage } from '../lib/supabaseClient';
import {
  forceRedirectToLogin,
  isSessionExpiredError,
  retryWithSessionCheck,
} from '../utils/authSession';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import {
  calculateGrossMargin,
  calculateInventoryKpis,
  calculateItemAssetValue,
  resolveEffectiveMinStock,
  resolveProductHpp,
  resolveStockStatus,
} from '../utils/inventoryCalculations';

function InventoryPageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="surface-card h-32 animate-pulse rounded-2xl p-5"
          >
            <div className="h-3 w-28 rounded bg-[var(--app-surface-secondary)]" />
            <div className="mt-4 h-7 w-36 rounded bg-[var(--app-surface-secondary)]" />
            <div className="mt-3 h-3.5 w-32 rounded bg-[var(--app-surface-secondary)]" />
          </div>
        ))}
      </div>

      <div className="surface-card h-[72px] animate-pulse rounded-2xl p-4" />

      <div className="surface-card h-[460px] animate-pulse rounded-2xl p-5" />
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
      aria-labelledby="inventory-footer-info-title"
    >
      <div
        className="fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3">
          <h3
            id="inventory-footer-info-title"
            className="text-base font-extrabold text-[var(--app-text-primary)]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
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

export default function MenuInventarisPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const isId = lang === 'ID';
  const { permissions: authPermissions, userIdentity, session } = useAuth();
  const activeRoleKey = normalizeRoleKey(userIdentity?.roleId || session?.role);
  const isOwnerRole = activeRoleKey === 'owner';
  const canExportInventory = isOwnerRole && Boolean(authPermissions?.export ?? true);
  const effectiveInventoryPermissions = useMemo(
    () => ({
      canView: true,
      canCreate: isOwnerRole && Boolean(authPermissions?.create ?? true),
      canEdit: isOwnerRole && Boolean(authPermissions?.update ?? true),
      canEditCatalog: isOwnerRole && Boolean(authPermissions?.update ?? true),
      canArchive: isOwnerRole && Boolean(authPermissions?.archive ?? true),
      canDelete: isOwnerRole && Boolean(authPermissions?.archive ?? true),
      canAdjustStock: isOwnerRole && Boolean(authPermissions?.update ?? true),
    }),
    [authPermissions, isOwnerRole],
  );
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const copy = INVENTORY_COPY[lang] || INVENTORY_COPY.ID;

  const [fetchStatus, setFetchStatus] = useState('ready');
  const [fetchErrorMessage, setFetchErrorMessage] = useState('');
  const [isRetryingSession, setIsRetryingSession] = useState(false);
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );

  const [products, setProducts] = useState(() => getProducts());
  const [inventoryItems, setInventoryItems] = useState(() =>
    getInventoryItems(),
  );
  const [stockMovements, setStockMovements] = useState(() =>
    getStockMovements(),
  );
  const [categories, setCategories] = useState(() => getAllInventoryCategories());
  const [productSalesMap, setProductSalesMap] = useState(() => {
    const cached = getCachedDashboardAnalytics('all', 'all_months')?.data?.highlights
      ?.productSales;
    if (!Array.isArray(cached)) return {};
    const map = {};
    for (const entry of cached) {
      if (entry.id) map[entry.id] = entry;
      if (entry.name) {
        map[`name:${String(entry.name).trim().toLowerCase()}`] = entry;
      }
    }
    return map;
  });

  // Tabs, search, filters, sorting, and pagination
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('popular');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);

  // Add dropdown & active modals
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [productModalState, setProductModalState] = useState(null);
  const [materialModalState, setMaterialModalState] = useState(null);
  const [stockModalState, setStockModalState] = useState(null);
  const [opnameModalOpen, setOpnameModalOpen] = useState(false);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [detailModalState, setDetailModalState] = useState(null);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);
  const [toastState, setToastState] = useState(null);

  const addMenuRef = useRef(null);
  const toastTimerRef = useRef(null);
  const handledRestockNonceRef = useRef(null);

  const showToast = useCallback((message, variant = 'success') => {
    setToastState({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, 4800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!addMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target)) {
        setAddMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setAddMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [addMenuOpen]);

  const syncAllFromServices = useCallback(() => {
    setProducts(getProducts());
    setInventoryItems(getInventoryItems());
    setStockMovements(getStockMovements());
    setCategories(getAllInventoryCategories());
    setNotifications(getSharedNotifications());
  }, []);

  const refreshProductSalesFromAnalytics = useCallback(async ({ force = false } = {}) => {
    try {
      const analytics = await fetchDashboardAnalytics({
        period: 'all',
        chartMode: 'all_months',
        force,
      });
      const list = analytics?.highlights?.productSales;
      if (Array.isArray(list)) {
        const nextMap = {};
        for (const entry of list) {
          if (entry.id) nextMap[entry.id] = entry;
          if (entry.name) {
            nextMap[`name:${String(entry.name).trim().toLowerCase()}`] = entry;
          }
        }
        setProductSalesMap(nextMap);
      }
    } catch (err) {
      if (isSessionExpiredError(err)) {
        void forceRedirectToLogin('session_expired');
      }
    }
  }, []);

  useEffect(() => {
    const syncProducts = (event) => {
      setProducts(Array.isArray(event?.detail) ? event.detail : getProducts());
      setCategories(getAllInventoryCategories());
    };
    const handleWorkspaceSync = (event) => {
      syncAllFromServices();
      const scope = event?.detail?.scope;
      if (scope === 'transactions' || scope === 'products' || scope === 'reset') {
        void refreshProductSalesFromAnalytics({ force: true });
      }
    };
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
    window.addEventListener(DATA_SYNC_EVENT, handleWorkspaceSync);

    void Promise.all([
      fetchInventoryOverview(),
      fetchProducts(),
    ])
      .then(() => {
        setFetchErrorMessage('');
        syncAllFromServices();
        void refreshProductSalesFromAnalytics();
      })
      .catch((err) => {
        if (isSessionExpiredError(err)) {
          void forceRedirectToLogin('session_expired');
          return;
        }
        syncAllFromServices();
        void refreshProductSalesFromAnalytics();
      });

    return () => {
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
      window.removeEventListener(DATA_SYNC_EVENT, handleWorkspaceSync);
    };
  }, [syncAllFromServices, refreshProductSalesFromAnalytics]);

  // Sinkronisasi Realtime Supabase untuk Menu/Stok, Bahan Baku & Penjualan Selesai
  useEffect(() => {
    const authUserId = userIdentity?.authUserId || session?.authUserId;
    if (!supabase || !authUserId) return undefined;

    let refreshTimer = null;
    const scheduleInventorySync = () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        void Promise.all([
          fetchInventoryOverview().catch(() => null),
          fetchProducts().catch(() => null),
        ]).then(() => {
          syncAllFromServices();
          void refreshProductSalesFromAnalytics({ force: true });
        });
      }, 280);
    };

    const channel = supabase
      .channel('inventory-page-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu_items' },
        scheduleInventorySync,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory_items' },
        scheduleInventorySync,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stock_movements' },
        scheduleInventorySync,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        (payload) => {
          const rowStatus = payload?.new?.status || payload?.old?.status;
          if (rowStatus === 'draft') return;
          scheduleInventorySync();
        },
      )
      .subscribe();

    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [
    userIdentity?.authUserId,
    session?.authUserId,
    syncAllFromServices,
    refreshProductSalesFromAnalytics,
  ]);

  const reloadInventoryData = useCallback(async () => {
    await retryWithSessionCheck({
      setRetrying: setIsRetryingSession,
      lang,
      context: 'Menu & Inventaris Retry',
      fallbackError: isId
        ? 'Layanan sinkronisasi stok dan katalog sedang terganggu sementara. Muat ulang untuk mencoba kembali.'
        : 'Stock and catalog service encountered a temporary error. Retry to reload data.',
      onValid: async () => {
        setFetchErrorMessage('');
        setFetchStatus('loading');
        await Promise.all([
          fetchInventoryOverview(),
          fetchProducts(),
        ]);
        syncAllFromServices();
        await refreshProductSalesFromAnalytics({ force: true });
        setFetchStatus('ready');
      },
      onError: (friendlyMessage) => {
        setFetchErrorMessage(friendlyMessage);
        setFetchStatus('error');
      },
    });
  }, [lang, isId, syncAllFromServices, refreshProductSalesFromAnalytics]);

  const effectiveProducts = useMemo(() => products, [products]);
  const effectiveInventory = useMemo(() => inventoryItems, [inventoryItems]);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories],
  );

  const { settings: outletSettings } = useOutletSettings({ autoFetch: true });
  const lowStockThreshold = useMemo(
    () =>
      Number(
        outletSettings?.lowStockThreshold ??
          outletSettings?.bookkeeping?.lowStockThresholdPct ??
          10,
      ) || 10,
    [outletSettings],
  );

  const kpis = useMemo(
    () =>
      calculateInventoryKpis({
        products: effectiveProducts,
        inventoryItems: effectiveInventory,
        lowStockThreshold,
      }),
    [effectiveProducts, effectiveInventory, lowStockThreshold],
  );

  const tabCounts = useMemo(
    () => ({
      all: effectiveProducts.length + effectiveInventory.length,
      menu: effectiveProducts.length,
      raw_material: effectiveInventory.filter((i) => i.type === 'raw_material')
        .length,
      packaging: effectiveInventory.filter((i) => i.type === 'packaging')
        .length,
    }),
    [effectiveProducts, effectiveInventory],
  );

  const normalizedCatalogRows = useMemo(() => {
    const productRows = effectiveProducts.map((p) => {
      const cat = categoryMap[p.categoryId];
      const hpp = resolveProductHpp(p);
      const marginPct = calculateGrossMargin(p.sellingPrice, hpp);
      const isActive = p.isActive !== false && p.salesType !== 'inactive';
      const hasTrackedStock = p.trackStock !== false;
      const trackedQty = Math.max(0, Number(p.stock ?? p.stockQty ?? 0) || 0);
      const trackedMin = Math.max(0, Number(p.minStock ?? 10) || 0);
      const unitLabel = p.unit || 'pcs';
      const productStockStatus = !isActive
        ? 'inactive'
        : resolveStockStatus(trackedQty, trackedMin);
      const salesStat =
        productSalesMap[p.id] ||
        productSalesMap[`name:${String(p.name || '').trim().toLowerCase()}`] ||
        null;
      const resolvedSoldCount = salesStat
        ? Number(salesStat.totalQty) || 0
        : Number(p.monthlySold) || 0;
      const resolvedSoldRevenue = salesStat
        ? Number(salesStat.totalRevenue) || 0
        : 0;

      return {
        id: p.id,
        kind: 'menu',
        name: p.name,
        categoryId: p.categoryId,
        categoryLabel: cat ? (isId ? cat.labelId : cat.labelEn) : p.categoryId,
        itemTypeLabel: isId ? 'Menu Produk' : 'Menu Product',
        costValue: hpp,
        sellingPriceValue: p.sellingPrice,
        marginPct,
        quantity: trackedQty,
        unit: unitLabel,
        trackStock: hasTrackedStock,
        stockDisplayValue: `${trackedQty} ${unitLabel}`,
        unitDisplay: p.salesType === 'preorder' ? 'Pre-order' : 'Aktif',
        assetValue: Math.round(trackedQty * hpp),
        minStock: trackedMin,
        minStockValue: trackedMin,
        stockStatus: productStockStatus,
        statusLabel: !isActive
          ? isId
            ? 'Nonaktif'
            : 'Inactive'
          : productStockStatus === 'empty'
            ? isId
              ? 'Stok Habis'
              : 'Out of Stock'
            : productStockStatus === 'low'
              ? isId
                ? 'Stok Menipis'
                : 'Low Stock'
              : isId
                ? 'Stok Aman'
                : 'Safe Stock',
        salesType: p.salesType,
        isActive,
        vendorName: '-',
        description: p.description || '',
        monthlySold: resolvedSoldCount,
        soldCount: resolvedSoldCount,
        soldRevenue: resolvedSoldRevenue,
        catalogOrder: p.catalogOrder ?? 999,
        imageUrl: p.imageUrl || null,
        raw: p,
      };
    });

    const materialRows = effectiveInventory.map((item) => {
      const cat = categoryMap[item.categoryId];
      const effMin = resolveEffectiveMinStock(item, lowStockThreshold);
      const stockStatus = resolveStockStatus(item.quantity, effMin);
      const assetVal = calculateItemAssetValue(item);
      const isPkg = item.type === 'packaging';
      return {
        id: item.id,
        kind: isPkg ? 'packaging' : 'raw_material',
        name: item.name,
        categoryId: item.categoryId,
        categoryLabel: cat ? (isId ? cat.labelId : cat.labelEn) : item.categoryId,
        itemTypeLabel: isPkg
          ? isId
            ? 'Kemasan & Packaging'
            : 'Packaging'
          : isId
            ? 'Bahan Baku'
            : 'Raw Material',
        costValue: item.costPerUnit,
        sellingPriceValue: 0,
        marginPct: 0,
        quantity: item.quantity,
        unit: item.unit,
        trackStock: true,
        stockDisplayValue: item.quantity,
        unitDisplay: item.unit,
        assetValue: assetVal,
        minStock: effMin,
        minStockValue: effMin,
        stockStatus,
        statusLabel:
          item.isActive === false
            ? isId
              ? 'Tidak Aktif'
              : 'Inactive'
            : stockStatus === 'empty'
              ? isId
                ? 'Stok Habis'
                : 'Out of Stock'
              : stockStatus === 'low'
                ? isId
                  ? 'Stok Menipis'
                  : 'Low Stock'
                : isId
                  ? 'Stok Aman'
                  : 'Safe Stock',
        salesType: null,
        isActive: item.isActive !== false,
        description: item.notes || '',
        monthlySold: 0,
        soldCount: 0,
        soldRevenue: 0,
        catalogOrder: item.catalogOrder ?? 999,
        raw: item,
      };
    });

    return [...productRows, ...materialRows];
  }, [
    effectiveProducts,
    effectiveInventory,
    categoryMap,
    lowStockThreshold,
    productSalesMap,
    isId,
  ]);

  // Open Atur Stok modal or filter low-stock items when redirected from a Restok toast/notification
  useEffect(() => {
    const reqNonce = location.state?.nonce;
    const targetId = location.state?.restockProductId;
    const wantLowStockFilter = Boolean(location.state?.filterLowStock);
    if (!targetId && !wantLowStockFilter) return undefined;

    const actionKey = `${reqNonce || 'nav'}:${targetId || 'all'}`;
    if (handledRestockNonceRef.current === actionKey) return undefined;

    if (targetId) {
      const targetProduct = products.find((p) => p.id === targetId);
      const targetInventory = !targetProduct
        ? inventoryItems.find((i) => i.id === targetId)
        : null;
      const targetItem = targetProduct || targetInventory;
      if (!targetItem) return undefined;

      handledRestockNonceRef.current = actionKey;
      const timer = window.setTimeout(() => {
        setActiveTab('all');
        setCategoryFilter('all');
        setStatusFilter('all');
        setPage(1);
        if (effectiveInventoryPermissions.canAdjustStock) {
          setStockModalState({
            item: targetProduct
              ? { ...targetProduct, kind: 'menu' }
              : targetInventory,
            initialType: 'in',
          });
        } else {
          setSearchQuery(targetItem.name || '');
          const matchedRow = normalizedCatalogRows.find(
            (r) => r.id === targetItem.id,
          );
          if (matchedRow) {
            setDetailModalState({ mode: 'detail', row: matchedRow });
          }
        }
      }, 0);
      return () => window.clearTimeout(timer);
    }

    if (wantLowStockFilter) {
      handledRestockNonceRef.current = actionKey;
      const timer = window.setTimeout(() => {
        setActiveTab('all');
        setCategoryFilter('all');
        setStatusFilter('low_stock');
        setPage(1);
      }, 0);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [
    location.state,
    products,
    inventoryItems,
    effectiveInventoryPermissions.canAdjustStock,
    normalizedCatalogRows,
  ]);

  const categoryOptionsForTab = useMemo(() => {
    if (activeTab === 'menu') {
      return categories.filter((c) => c.group === 'menu');
    }
    if (activeTab === 'raw_material') {
      return categories.filter((c) => c.group === 'raw_material');
    }
    if (activeTab === 'packaging') {
      return categories.filter((c) => c.group === 'packaging');
    }
    return categories;
  }, [categories, activeTab]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return normalizedCatalogRows.filter((row) => {
      if (activeTab === 'menu' && row.kind !== 'menu') return false;
      if (activeTab === 'raw_material' && row.kind !== 'raw_material') return false;
      if (activeTab === 'packaging' && row.kind !== 'packaging') return false;

      if (categoryFilter !== 'all' && row.categoryId !== categoryFilter) {
        return false;
      }

      if (statusFilter !== 'all') {
        if (statusFilter === 'inactive' && row.isActive) return false;
        if (statusFilter === 'active' && !row.isActive) return false;
        if (statusFilter === 'ready' && (row.kind !== 'menu' || !row.isActive || row.salesType !== 'ready')) {
          return false;
        }
        if (statusFilter === 'preorder' && (row.kind !== 'menu' || !row.isActive || row.salesType !== 'preorder')) {
          return false;
        }
        if (statusFilter === 'safe' && ((row.kind === 'menu' && !row.trackStock) || !row.isActive || row.stockStatus !== 'safe')) {
          return false;
        }
        if (
          statusFilter === 'low_stock' &&
          ((row.kind === 'menu' && !row.trackStock) ||
            !row.isActive ||
            (row.stockStatus !== 'low' && row.stockStatus !== 'empty'))
        ) {
          return false;
        }
        if (statusFilter === 'empty' && ((row.kind === 'menu' && !row.trackStock) || !row.isActive || row.stockStatus !== 'empty')) {
          return false;
        }
      }

      if (q) {
        const haystack = [
          row.name,
          row.categoryLabel,
          row.description,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [normalizedCatalogRows, activeTab, categoryFilter, statusFilter, searchQuery]);

  const sortedRows = useMemo(() => {
    const copyList = [...filteredRows];
    copyList.sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name_desc') return b.name.localeCompare(a.name);
      if (sortBy === 'hpp_asc') return a.costValue - b.costValue;
      if (sortBy === 'hpp_desc') return b.costValue - a.costValue;
      if (sortBy === 'stock_asc') {
        const valA = a.quantity ?? Number.MAX_SAFE_INTEGER;
        const valB = b.quantity ?? Number.MAX_SAFE_INTEGER;
        return valA - valB;
      }
      if (sortBy === 'stock_desc') {
        const valA = a.quantity ?? -1;
        const valB = b.quantity ?? -1;
        return valB - valA;
      }
      // 'popular' sorts by actual sold volume from Supabase first, then catalogOrder
      const soldDiff = (b.soldCount ?? b.monthlySold ?? 0) - (a.soldCount ?? a.monthlySold ?? 0);
      if (soldDiff !== 0) {
        return soldDiff;
      }
      if (a.catalogOrder !== b.catalogOrder) {
        return a.catalogOrder - b.catalogOrder;
      }
      return a.name.localeCompare(b.name);
    });
    return copyList;
  }, [filteredRows, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, safePage, pageSize]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      categoryFilter !== 'all' ||
      statusFilter !== 'all' ||
      sortBy !== 'popular',
  );

  const handleSelectTab = (nextTab) => {
    setActiveTab(nextTab);
    setCategoryFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setSortBy('popular');
    setPage(1);
  };

  const handleFilterLowStockFromKpi = () => {
    setActiveTab('all');
    setCategoryFilter('all');
    setStatusFilter('low_stock');
    setPage(1);
  };

  const handleExportCsv = () => {
    try {
      const result = exportInventoryCsv({
        rows: sortedRows,
        activeTab,
        lang,
      });
      showToast(
        isId
          ? `Berhasil mengekspor ${result.exportedCount} item inventaris ke ${result.filename}.`
          : `Exported ${result.exportedCount} inventory items to ${result.filename}.`,
        'success',
      );
    } catch (err) {
      showToast(
        translateErrorMessage(err, {
          fallback: 'Gagal mengekspor laporan inventaris.',
          context: 'Inventory Export',
        }),
        'error',
      );
    }
  };

  const handleSaveProduct = async (payload, isEdit) => {
    if (isEdit) {
      await updateProduct(
        payload.id,
        payload,
        INVENTORY_OUTLET_CONTEXT.actorName,
      );
      showToast(
        isId
          ? `Produk "${payload.name}" berhasil diperbarui.`
          : `Product "${payload.name}" updated.`,
      );
    } else {
      await createProduct(payload, INVENTORY_OUTLET_CONTEXT.actorName);
      showToast(
        isId
          ? `Menu baru "${payload.name}" berhasil ditambahkan ke katalog.`
          : `New menu "${payload.name}" added to catalog.`,
      );
    }
    invalidateDashboardAnalyticsCache();
    syncAllFromServices();
    void refreshProductSalesFromAnalytics({ force: true });
  };

  const handleSaveMaterial = async (payload, isEdit) => {
    if (isEdit) {
      await updateInventoryItem(
        payload.id,
        payload,
        INVENTORY_OUTLET_CONTEXT.actorName,
      );
      showToast(
        isId
          ? `Data "${payload.name}" berhasil diperbarui.`
          : `"${payload.name}" updated.`,
      );
    } else {
      await createInventoryItem(payload, INVENTORY_OUTLET_CONTEXT.actorName);
      showToast(
        isId
          ? `Item "${payload.name}" berhasil ditambahkan ke inventaris.`
          : `"${payload.name}" added to inventory.`,
      );
    }
    invalidateDashboardAnalyticsCache();
    syncAllFromServices();
  };

  const handleToggleItemStatus = async (row) => {
    try {
      const nextActive = !row.isActive;
      if (row.kind === 'menu') {
        await toggleProductStatus(
          row.id,
          nextActive,
          INVENTORY_OUTLET_CONTEXT.actorName,
        );
      } else {
        await toggleInventoryItemStatus(
          row.id,
          nextActive,
          INVENTORY_OUTLET_CONTEXT.actorName,
        );
      }
      invalidateDashboardAnalyticsCache();
      syncAllFromServices();
      void refreshProductSalesFromAnalytics({ force: true });
      showToast(
        nextActive
          ? isId
            ? `"${row.name}" diaktifkan kembali.`
            : `"${row.name}" reactivated.`
          : isId
            ? `"${row.name}" dinonaktifkan (diarsipkan).`
            : `"${row.name}" deactivated (archived).`,
      );
    } catch (err) {
      showToast(
        translateErrorMessage(err, {
          fallback: 'Gagal mengubah status item.',
          context: 'Toggle Inventory Status',
        }),
        'error',
      );
    }
  };

  const handleDeleteItem = async (row) => {
    const confirmed = window.confirm(
      isId
        ? `Hapus permanen "${row.name}"? Tindakan ini tidak dapat dibatalkan.`
        : `Permanently delete "${row.name}"? This action cannot be undone.`,
    );
    if (!confirmed) return;

    try {
      if (row.kind === 'menu') {
        await deleteProduct(row.id);
      } else {
        await deleteInventoryItem(row.id);
      }
      invalidateDashboardAnalyticsCache();
      syncAllFromServices();
      void refreshProductSalesFromAnalytics({ force: true });
      showToast(
        isId
          ? `"${row.name}" berhasil dihapus permanen.`
          : `"${row.name}" permanently deleted.`,
      );
    } catch (err) {
      showToast(
        translateErrorMessage(err, {
          fallback: 'Gagal menghapus item.',
          context: 'Delete Inventory Item',
        }),
        'error',
      );
    }
  };

  const handleSubmitStockAdjustment = async (itemId, adjustmentPayload) => {
    const isMenuTarget =
      adjustmentPayload?.itemType === 'menu' ||
      products.some((p) => p.id === itemId);
    const res = isMenuTarget
      ? await adjustMenuProductStock(
          itemId,
          adjustmentPayload,
          INVENTORY_OUTLET_CONTEXT.actorName,
        )
      : await recordStockAdjustment(
          itemId,
          adjustmentPayload,
          INVENTORY_OUTLET_CONTEXT.actorName,
        );
    invalidateDashboardAnalyticsCache();
    syncAllFromServices();
    const targetItem = res.product || res.item;
    const unitLabel = targetItem?.unit || 'pcs';
    showToast(
      isId
        ? `Mutasi stok ${targetItem.name} tercatat (${res.movement.stockBefore} -> ${res.movement.stockAfter} ${unitLabel}).`
        : `Stock movement recorded for ${targetItem.name} (${res.movement.stockBefore} -> ${res.movement.stockAfter} ${unitLabel}).`,
    );
  };

  const handleSubmitBulkOpname = async (entries, opnameNote) => {
    const res = await runBulkProductStockOpname(
      entries,
      opnameNote,
      INVENTORY_OUTLET_CONTEXT.actorName,
    );
    invalidateDashboardAnalyticsCache();
    syncAllFromServices();
    if (res.changedCount > 0) {
      showToast(
        isId
          ? `Stok opname tersimpan untuk ${res.changedCount} produk.`
          : `Stock opname saved for ${res.changedCount} products.`,
      );
    }
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'inventory') {
      return;
    }
    if (menuId === 'pos-entry') {
      navigate('/catat-transaksi');
      return;
    }
    if (menuId === 'transactions') {
      navigate('/riwayat-transaksi');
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

  const topbarTransactions = useMemo(
    () =>
      getRecentTransactions().map((trx) => ({
        id: `#${trx.id}`,
        menu: trx.description,
        customer: trx.customerName || trx.paymentLabel,
        cashier: trx.cashierName || INVENTORY_OUTLET_CONTEXT.actorName,
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [],
  );

  const topbarMenus = useMemo(
    () =>
      products.map((p) => ({
        id: p.id,
        name: p.name,
        price: p.sellingPrice,
        rawProduct: p,
      })),
    [products],
  );

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Setiap produk yang terjual di Catat Transaksi akan mengurangi stok produk secara otomatis dan tersinkron ke Laporan Keuangan.'
        : 'Every product sold in Record Transaction deducts product stock automatically and syncs live to Financial Reports.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Daftar produk, harga modal, dan riwayat stok tersimpan secara real-time di database toko.'
        : 'Product catalogs, cost prices, and stock movements are synced live in the store database.',
    },
  };

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="inventory"
      onSelectMenu={handleSidebarNavigation}
      onLogout={() => navigate('/login')}
      searchQuery={topbarSearch}
      setSearchQuery={setTopbarSearch}
      transactions={topbarTransactions}
      menus={topbarMenus}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications(markAllSharedNotificationsRead())
      }
      onMarkNotificationRead={(id) =>
        setNotifications(markSharedNotificationRead(id))
      }
      onInspectTransaction={() => navigate('/riwayat-transaksi')}
      onInspectStaff={() =>
        navigate('/dashboard', { state: { openSection: 'staff' } })
      }
    >
      {/* Toast Banner */}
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

      {/* Page Header */}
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
          <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isOwnerRole && (
            <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3.5 py-1.5 text-xs font-bold text-[var(--app-primary-accent)]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isId
                  ? 'Mode Cek Stok Cepat (Hanya Baca)'
                  : 'Quick Stock Check Mode (Read-Only)'}
              </span>
            </span>
          )}
          {canExportInventory && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={fetchStatus === 'loading' || fetchStatus === 'error'}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
            >
              <Download
                className="h-4 w-4 text-[var(--app-text-secondary)]"
                aria-hidden="true"
              />
              <span>{copy.exportExcelBtn}</span>
            </button>
          )}

          {(effectiveInventoryPermissions.canCreate ||
            effectiveInventoryPermissions.canEdit) && (
            <button
              type="button"
              onClick={() => setCategoryManagerOpen(true)}
              disabled={fetchStatus === 'loading' || fetchStatus === 'error'}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
            >
              <Tag
                className="h-4 w-4 text-[var(--app-primary-accent)]"
                aria-hidden="true"
              />
              <span>{isId ? 'Kelola Kategori' : 'Manage Categories'}</span>
            </button>
          )}

          {effectiveInventoryPermissions.canAdjustStock && (
            <button
              type="button"
              onClick={() => setOpnameModalOpen(true)}
              disabled={fetchStatus === 'loading' || fetchStatus === 'error'}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
            >
              <ClipboardCheck
                className="h-4 w-4 text-[var(--app-primary-accent)]"
                aria-hidden="true"
              />
              <span>{isId ? 'Stok Opname' : 'Stock Opname'}</span>
            </button>
          )}

          {/* Add Menu / Material Dropdown Button */}
          {effectiveInventoryPermissions.canCreate && (
            <div ref={addMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setAddMenuOpen((prev) => !prev)}
              aria-expanded={addMenuOpen}
              aria-haspopup="menu"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{copy.addBtn}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  addMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {addMenuOpen && (
              <div
                role="menu"
                aria-label={copy.addBtn}
                className="absolute right-0 top-[calc(100%+8px)] z-40 w-64 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAddMenuOpen(false);
                    setProductModalState({ editing: null });
                  }}
                  className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--app-surface-secondary)]"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
                    <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                      {copy.addOptProduct}
                    </p>
                    <p className="text-[11px] text-[var(--app-text-secondary)]">
                      {copy.addOptProductSub}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAddMenuOpen(false);
                    setMaterialModalState({
                      initialType: 'raw_material',
                      editing: null,
                    });
                  }}
                  className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--app-surface-secondary)]"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
                    <Package className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                      {copy.addOptMaterial}
                    </p>
                    <p className="text-[11px] text-[var(--app-text-secondary)]">
                      {copy.addOptMaterialSub}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAddMenuOpen(false);
                    setMaterialModalState({
                      initialType: 'packaging',
                      editing: null,
                    });
                  }}
                  className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--app-surface-secondary)]"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]">
                    <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                      {copy.addOptPackaging}
                    </p>
                    <p className="text-[11px] text-[var(--app-text-secondary)]">
                      {copy.addOptPackagingSub}
                    </p>
                  </div>
                </button>
              </div>
            )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content States */}
      {fetchStatus === 'loading' && (
        <InventoryPageSkeleton
          label={
            isId
              ? 'Memuat data menu & inventaris toko'
              : 'Loading menu and inventory data'
          }
        />
      )}

      {fetchStatus === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-card-bg)] px-6 py-16 text-center shadow-xs"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="max-w-md text-base font-bold text-[var(--app-text-primary)]">
            {isId
              ? 'Gagal memuat data menu & inventaris'
              : 'Unable to load menu & inventory data'}
          </h2>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {fetchErrorMessage ||
              (isId
                ? 'Layanan sinkronisasi stok dan katalog sedang terganggu sementara. Muat ulang untuk mencoba kembali.'
                : 'Stock and catalog service encountered a temporary error. Retry to reload data.')}
          </p>
          <button
            type="button"
            disabled={isRetryingSession}
            onClick={reloadInventoryData}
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
                : shellCopy.retryBtn}
            </span>
          </button>
        </section>
      )}

      {fetchStatus === 'ready' && (
        <div className="space-y-5">
          {/* 4 KPI Summary Cards */}
          <InventorySummaryCards
            kpis={kpis}
            onFilterLowStock={handleFilterLowStockFromKpi}
            lang={lang}
            copy={copy}
          />

          {/* Category Filter Tabs */}
          <InventoryCategoryTabs
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
            counts={tabCounts}
            movementsCount={stockMovements.length}
            onOpenStockReport={() => setDetailModalState({ mode: 'report' })}
            copy={copy}
          />

          {/* Search, Category, Status, Sort & Reset Bar */}
          <InventoryFilterBar
            searchQuery={searchQuery}
            onChangeSearch={(val) => {
              setSearchQuery(val);
              setPage(1);
            }}
            categoryFilter={categoryFilter}
            onChangeCategoryFilter={(val) => {
              setCategoryFilter(val);
              setPage(1);
            }}
            categoryOptions={categoryOptionsForTab}
            statusFilter={statusFilter}
            onChangeStatusFilter={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            activeTab={activeTab}
            sortBy={sortBy}
            onChangeSortBy={(val) => {
              setSortBy(val);
              setPage(1);
            }}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
            lang={lang}
            copy={copy}
          />

          {/* Full-Width Catalog & Thin Conditional Low Stock Banner */}
          <div className="space-y-4">
            <RestockPanel
              products={effectiveProducts}
              inventoryItems={effectiveInventory}
              canRestock={effectiveInventoryPermissions.canAdjustStock}
              onRestockItem={(item) =>
                setStockModalState({ item, initialType: 'in' })
              }
              lang={lang}
            />

            <InventoryTable
              rows={paginatedRows}
              allItemsCount={normalizedCatalogRows.length}
              totalEntries={sortedRows.length}
              activeTab={activeTab}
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
              permissions={effectiveInventoryPermissions}
              onViewDetail={(row) =>
                setDetailModalState({ mode: 'detail', row })
              }
              onEditItem={(row) => {
                if (row.kind === 'menu') {
                  setProductModalState({ editing: row.raw });
                } else {
                  setMaterialModalState({
                    initialType: row.kind,
                    editing: row.raw,
                  });
                }
              }}
              onToggleStatus={handleToggleItemStatus}
              onDeleteItem={handleDeleteItem}
              onAdjustStock={(item, initialType) =>
                setStockModalState({ item, initialType })
              }
              onClearFilters={handleResetFilters}
              onOpenAddMenu={() => setProductModalState({ editing: null })}
              lang={lang}
              copy={copy}
            />
          </div>
        </div>
      )}

      {/* Page Footer */}
      <footer className="mt-10 flex flex-col gap-3 border-t border-[var(--app-divider)] pt-5 text-xs text-[var(--app-text-secondary)] sm:flex-row sm:items-center sm:justify-between">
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

      {/* Modals */}
      {productModalState && (
        <AddProductModal
          editingProduct={productModalState.editing}
          existingProducts={products}
          inventoryItems={inventoryItems}
          categories={categories}
          canManagePhoto={isOwnerRole}
          onAddCategory={async (name) => {
            const created = await addCustomInventoryCategory('menu', name, name);
            setCategories(getAllInventoryCategories());
            return created;
          }}
          onSave={handleSaveProduct}
          onClose={() => setProductModalState(null)}
          lang={lang}
        />
      )}

      {materialModalState && (
        <AddMaterialModal
          initialItemType={materialModalState.initialType}
          editingItem={materialModalState.editing}
          existingProducts={products}
          existingInventory={inventoryItems}
          categories={categories}
          onAddCategory={async (group, name) => {
            const created = await addCustomInventoryCategory(group, name, name);
            setCategories(getAllInventoryCategories());
            return created;
          }}
          onSave={handleSaveMaterial}
          onClose={() => setMaterialModalState(null)}
          lang={lang}
        />
      )}

      {stockModalState && (
        <StockAdjustmentModal
          item={stockModalState.item}
          initialType={stockModalState.initialType}
          onSubmitAdjustment={handleSubmitStockAdjustment}
          onClose={() => setStockModalState(null)}
          lang={lang}
        />
      )}

      {opnameModalOpen && (
        <StockOpnameModal
          products={products}
          onSubmitOpname={handleSubmitBulkOpname}
          onClose={() => setOpnameModalOpen(false)}
          lang={lang}
        />
      )}

      <ManageCategoriesModal
        isOpen={categoryManagerOpen}
        onClose={() => setCategoryManagerOpen(false)}
        initialDomain="inventory"
        initialGroup={
          activeTab === 'raw_material' || activeTab === 'packaging'
            ? activeTab
            : 'menu'
        }
        onCategoriesChanged={() => setCategories(getAllInventoryCategories())}
        lang={lang}
      />

      {detailModalState && (
        <InventoryItemModal
          mode={detailModalState.mode}
          selectedRow={
            detailModalState.row
              ? normalizedCatalogRows.find(
                  (r) => r.id === detailModalState.row.id,
                ) || detailModalState.row
              : null
          }
          products={effectiveProducts}
          inventoryItems={inventoryItems}
          stockMovements={stockMovements}
          categories={categories}
          permissions={effectiveInventoryPermissions}
          onEditItem={(row) => {
            if (row.kind === 'menu') {
              setProductModalState({ editing: row.raw });
            } else {
              setMaterialModalState({
                initialType: row.kind,
                editing: row.raw,
              });
            }
          }}
          onAdjustStock={(item, initialType) =>
            setStockModalState({ item, initialType })
          }
          onToggleStatus={handleToggleItemStatus}
          onClose={() => setDetailModalState(null)}
          lang={lang}
        />
      )}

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
