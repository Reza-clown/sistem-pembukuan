import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Download,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import InventoryModalShell from '../components/inventory/InventoryModalShell';
import PurchaseOrderModal from '../components/inventory/PurchaseOrderModal';
import SupplierDetailModal from '../components/suppliers/SupplierDetailModal';
import SupplierFilterBar from '../components/suppliers/SupplierFilterBar';
import SupplierFormModal from '../components/suppliers/SupplierFormModal';
import SupplierSummaryCards from '../components/suppliers/SupplierSummaryCards';
import SupplierTable from '../components/suppliers/SupplierTable';
import {
  BEST_STAFF,
  DASHBOARD_COPY,
  INITIAL_TOP_MENUS,
} from '../constants/dashboardData';
import { INVENTORY_OUTLET_CONTEXT } from '../constants/inventoryData';
import { useAuth } from '../context/authStore';
import {
  SUPPLIER_CATEGORIES,
  SUPPLIER_COPY,
} from '../constants/supplierData';
import { getInventoryItems } from '../services/inventoryService';
import {
  createPurchaseOrder,
  getGoodsReceipts,
  getPendingPoQuantitiesByItem,
  getPurchaseOrders,
  PURCHASE_ORDERS_UPDATED_EVENT,
  receivePurchaseOrder,
  updatePurchaseOrderStatus,
} from '../services/purchaseOrderService';
import {
  createSupplier,
  deleteSupplierIfUnused,
  exportSuppliersCsv,
  fetchSuppliersOverview,
  getSuppliers,
  SUPPLIERS_UPDATED_EVENT,
  toggleSupplierStatus,
  updateSupplier,
} from '../services/supplierService';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import {
  computeGlobalSupplierKpis,
  computeSupplierMetrics,
} from '../utils/supplierValidation';

export default function ManajemenSupplierPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const { permissions: authPermissions } = useAuth();
  const canCreateSupplier = authPermissions ? Boolean(authPermissions.create) : true;
  const canUpdateSupplier = authPermissions ? Boolean(authPermissions.update) : true;
  const canArchiveSupplier = authPermissions ? Boolean(authPermissions.archive) : true;
  const canExportSupplier = authPermissions ? Boolean(authPermissions.export) : true;
  const isId = lang === 'ID';
  const copy = SUPPLIER_COPY[lang] || SUPPLIER_COPY.ID;
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;

  const [uiState, setUiState] = useState('ready');
  const [loadError, setLoadError] = useState('');
  const [suppliers, setSuppliers] = useState(() => getSuppliers());
  const [purchaseOrders, setPurchaseOrders] = useState(() => getPurchaseOrders());
  const [goodsReceipts, setGoodsReceipts] = useState(() => getGoodsReceipts());
  const [inventoryItems, setInventoryItems] = useState(() => getInventoryItems());
  const [topbarTransactions, setTopbarTransactions] = useState(() =>
    getRecentTransactions(),
  );
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );

  const [topbarSearch, setTopbarSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name_asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formModalState, setFormModalState] = useState(null);
  const [detailSupplierId, setDetailSupplierId] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  const [poModalState, setPoModalState] = useState(null);
  const [infoModalType, setInfoModalType] = useState(null);

  const [toastState, setToastState] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, variant = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastState({ message, variant });
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, 4200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const syncAllFromServices = useCallback(() => {
    setSuppliers(getSuppliers());
    setPurchaseOrders(getPurchaseOrders());
    setGoodsReceipts(getGoodsReceipts());
    setInventoryItems(getInventoryItems());
    setTopbarTransactions(getRecentTransactions());
    setNotifications(getSharedNotifications());
  }, []);

  const runOverviewFetch = useCallback(async () => {
    const res = await fetchSuppliersOverview();
    setSuppliers(res.suppliers || []);
    setPurchaseOrders(getPurchaseOrders());
    setGoodsReceipts(getGoodsReceipts());
    setInventoryItems(getInventoryItems());
    setTopbarTransactions(getRecentTransactions());
    setNotifications(getSharedNotifications());
    setUiState('ready');
  }, []);

  const loadInitialData = useCallback(async () => {
    setUiState('loading');
    setLoadError('');
    try {
      await runOverviewFetch();
    } catch (err) {
      setLoadError(
        err?.message ||
          (isId
            ? 'Gagal memuat data Master Supplier.'
            : 'Failed to load Master Supplier data.'),
      );
      setUiState('error');
    }
  }, [isId, runOverviewFetch]);

  useEffect(() => {
    const handleSync = () => {
      syncAllFromServices();
    };
    window.addEventListener(SUPPLIERS_UPDATED_EVENT, handleSync);
    window.addEventListener(PURCHASE_ORDERS_UPDATED_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(SUPPLIERS_UPDATED_EVENT, handleSync);
      window.removeEventListener(PURCHASE_ORDERS_UPDATED_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [syncAllFromServices]);

  const isEmptyPreview = uiState === 'empty';
  const effectiveSuppliers = useMemo(
    () => (isEmptyPreview ? [] : suppliers),
    [isEmptyPreview, suppliers],
  );
  const effectiveOrders = useMemo(
    () => (isEmptyPreview ? [] : purchaseOrders),
    [isEmptyPreview, purchaseOrders],
  );
  const effectiveReceipts = useMemo(
    () => (isEmptyPreview ? [] : goodsReceipts),
    [isEmptyPreview, goodsReceipts],
  );

  const kpis = useMemo(
    () =>
      computeGlobalSupplierKpis(
        effectiveSuppliers,
        effectiveOrders,
        effectiveReceipts,
      ),
    [effectiveSuppliers, effectiveOrders, effectiveReceipts],
  );

  const categoryLabelMap = useMemo(
    () =>
      Object.fromEntries(
        SUPPLIER_CATEGORIES.map((c) => [c.id, isId ? c.labelId : c.labelEn]),
      ),
    [isId],
  );

  const enrichedSuppliers = useMemo(() => {
    return effectiveSuppliers.map((sup) => ({
      ...sup,
      metrics: computeSupplierMetrics(
        sup.id,
        effectiveOrders,
        effectiveReceipts,
        inventoryItems,
      ),
    }));
  }, [effectiveSuppliers, effectiveOrders, effectiveReceipts, inventoryItems]);

  const filteredAndSortedRows = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();

    const filtered = enrichedSuppliers.filter((sup) => {
      if (categoryFilter !== 'all' && sup.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'all' && sup.status !== statusFilter) {
        return false;
      }
      if (!needle) return true;

      const haystack = [
        sup.code,
        sup.name,
        sup.contactPerson,
        sup.phone,
        sup.email,
        sup.city,
        sup.province,
        sup.address,
        sup.specialtyId,
        sup.specialtyEn,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(needle);
    });

    const sorted = [...filtered].sort((a, b) => {
      const locA = [a.city, a.province].filter(Boolean).join(', ');
      const locB = [b.city, b.province].filter(Boolean).join(', ');

      switch (sortBy) {
        case 'name_desc':
          return b.name.localeCompare(a.name, 'id');
        case 'code_asc':
          return a.code.localeCompare(b.code, 'id');
        case 'code_desc':
          return b.code.localeCompare(a.code, 'id');
        case 'cat_asc':
          return (categoryLabelMap[a.category] || '').localeCompare(
            categoryLabelMap[b.category] || '',
            'id',
          );
        case 'cat_desc':
          return (categoryLabelMap[b.category] || '').localeCompare(
            categoryLabelMap[a.category] || '',
            'id',
          );
        case 'city_asc':
          return locA.localeCompare(locB, 'id');
        case 'city_desc':
          return locB.localeCompare(locA, 'id');
        case 'po_asc':
          return (a.metrics?.totalPo || 0) - (b.metrics?.totalPo || 0);
        case 'po_desc':
          return (b.metrics?.totalPo || 0) - (a.metrics?.totalPo || 0);
        case 'value_desc':
          return (
            (b.metrics?.totalPurchaseValue || 0) -
            (a.metrics?.totalPurchaseValue || 0)
          );
        case 'status_asc':
          return a.status.localeCompare(b.status, 'en');
        case 'status_desc':
          return b.status.localeCompare(a.status, 'en');
        case 'updated_desc':
          return (
            new Date(b.updatedAt || b.createdAt || 0).getTime() -
            new Date(a.updatedAt || a.createdAt || 0).getTime()
          );
        case 'name_asc':
        default:
          return a.name.localeCompare(b.name, 'id');
      }
    });

    return sorted;
  }, [
    enrichedSuppliers,
    searchQuery,
    categoryFilter,
    statusFilter,
    sortBy,
    categoryLabelMap,
  ]);

  const totalEntries = filteredAndSortedRows.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSortedRows.slice(start, start + pageSize);
  }, [filteredAndSortedRows, safePage, pageSize]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all';

  const detailSupplier = useMemo(
    () => suppliers.find((s) => s.id === detailSupplierId) || null,
    [suppliers, detailSupplierId],
  );

  const pendingPoByItem = useMemo(
    () => getPendingPoQuantitiesByItem(purchaseOrders),
    [purchaseOrders],
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setSortBy('name_asc');
    setPage(1);
  };

  const handleChangeSearch = (val) => {
    setSearchQuery(val);
    setPage(1);
  };

  const handleChangeCategoryFilter = (val) => {
    setCategoryFilter(val);
    setPage(1);
  };

  const handleChangeStatusFilter = (val) => {
    setStatusFilter(val);
    setPage(1);
  };

  const handleChangeSortBy = (val) => {
    setSortBy(val);
    setPage(1);
  };

  const handleChangePageSize = (nextSize) => {
    setPageSize(nextSize);
    setPage(1);
  };

  const handleSaveSupplier = async (payload) => {
    const isEditing = formModalState?.mode === 'edit' && formModalState.supplier;
    if (isEditing) {
      const res = await updateSupplier(
        formModalState.supplier.id,
        payload,
        INVENTORY_OUTLET_CONTEXT.actorName,
      );
      syncAllFromServices();
      showToast(
        isId
          ? `Supplier "${res.supplier.name}" (${res.supplier.code}) berhasil diperbarui.`
          : `Supplier "${res.supplier.name}" (${res.supplier.code}) updated.`,
      );
      return res;
    }

    const res = await createSupplier(payload, INVENTORY_OUTLET_CONTEXT.actorName);
    syncAllFromServices();
    if (uiState === 'empty') {
      setUiState('ready');
    }
    showToast(
      isId
        ? `Supplier baru "${res.supplier.name}" (${res.supplier.code}) berhasil ditambahkan.`
        : `New supplier "${res.supplier.name}" (${res.supplier.code}) added.`,
    );
    return res;
  };

  const handleOpenToggleStatusConfirm = (supplier) => {
    setConfirmError('');
    setConfirmModal({ type: 'toggle-status', supplier });
  };

  const handleOpenDeleteConfirm = (supplier) => {
    setConfirmError('');
    setConfirmModal({ type: 'delete', supplier });
  };

  const handleConfirmAction = async () => {
    if (!confirmModal || confirmBusy) return;
    setConfirmBusy(true);
    setConfirmError('');

    try {
      if (confirmModal.type === 'toggle-status') {
        const nextStatus =
          confirmModal.supplier.status === 'active' ? 'inactive' : 'active';
        const res = await toggleSupplierStatus(
          confirmModal.supplier.id,
          nextStatus,
          INVENTORY_OUTLET_CONTEXT.actorName,
        );
        syncAllFromServices();
        setConfirmModal(null);
        showToast(
          nextStatus === 'inactive'
            ? isId
              ? `Supplier "${res.supplier.name}" dinonaktifkan. Riwayat PO lama tetap aman.`
              : `Supplier "${res.supplier.name}" archived. Historical POs remain intact.`
            : isId
              ? `Supplier "${res.supplier.name}" diaktifkan kembali untuk PO baru.`
              : `Supplier "${res.supplier.name}" reactivated for new POs.`,
        );
      } else if (confirmModal.type === 'delete') {
        await deleteSupplierIfUnused(
          confirmModal.supplier.id,
          INVENTORY_OUTLET_CONTEXT.actorName,
        );
        if (detailSupplierId === confirmModal.supplier.id) {
          setDetailSupplierId(null);
        }
        syncAllFromServices();
        setConfirmModal(null);
        showToast(
          isId
            ? `Supplier "${confirmModal.supplier.name}" berhasil dihapus.`
            : `Supplier "${confirmModal.supplier.name}" deleted.`,
        );
      }
    } catch (err) {
      const msg =
        err?.message ||
        (isId ? 'Gagal memproses tindakan supplier.' : 'Action failed.');
      setConfirmError(msg);
      showToast(msg, 'error');
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleExportCsv = () => {
    try {
      const res = exportSuppliersCsv({ rows: filteredAndSortedRows, lang });
      showToast(
        isId
          ? `Berhasil mengekspor ${res.exportedCount} data supplier (${res.filename}).`
          : `Exported ${res.exportedCount} supplier records (${res.filename}).`,
      );
    } catch (err) {
      showToast(err?.message || 'Gagal mengekspor data supplier.', 'error');
    }
  };

  const handleCreatePo = async (payload) => {
    const res = await createPurchaseOrder(
      payload,
      INVENTORY_OUTLET_CONTEXT.actorName,
    );
    syncAllFromServices();
    showToast(
      isId
        ? `PO ${res.purchaseOrder.poNumber} berhasil dibuat.`
        : `PO ${res.purchaseOrder.poNumber} created.`,
    );
    return res;
  };

  const handleUpdatePoStatus = async (poId, nextStatus) => {
    try {
      const res = await updatePurchaseOrderStatus(
        poId,
        nextStatus,
        INVENTORY_OUTLET_CONTEXT.actorName,
      );
      syncAllFromServices();
      showToast(
        isId
          ? `Status ${res.purchaseOrder.poNumber} diperbarui.`
          : `Status updated for ${res.purchaseOrder.poNumber}.`,
      );
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui status PO.', 'error');
    }
  };

  const handleReceivePo = async (poId, quantitiesMap, optionsOrNotes) => {
    const res = await receivePurchaseOrder(
      poId,
      quantitiesMap,
      optionsOrNotes,
      INVENTORY_OUTLET_CONTEXT.actorName,
    );
    syncAllFromServices();
    const receiptLabel =
      res.goodsReceipt?.receiptNumber || res.purchaseOrder.poNumber;
    showToast(
      isId
        ? `Penerimaan ${receiptLabel} (${res.purchaseOrder.poNumber}) berhasil dikonfirmasi & stok diperbarui.`
        : `${receiptLabel} (${res.purchaseOrder.poNumber}) receipt confirmed & stock updated.`,
    );
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'suppliers') {
      setUiState('ready');
      return;
    }
    const routeMap = {
      dashboard: '/dashboard',
      'pos-entry': '/catat-transaksi',
      transactions: '/riwayat-transaksi',
      inventory: '/menu-inventaris',
      staff: '/mitra-gerai-staf',
      reports: '/laporan-keuangan',
      reviews: '/ulasan-kepuasan',
      'outlet-settings': '/pengaturan-gerai',
      'help-center': '/pusat-bantuan',
      'access-control': '/kelola-hak-akses',
    };
    if (routeMap[menuId]) {
      navigate(routeMap[menuId]);
    }
  };

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="suppliers"
      onSelectMenu={handleSidebarNavigation}
      onLogout={() => navigate('/login')}
      searchQuery={topbarSearch}
      setSearchQuery={setTopbarSearch}
      transactions={topbarTransactions}
      menus={INITIAL_TOP_MENUS}
      staff={BEST_STAFF}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications(markAllSharedNotificationsRead())
      }
      onMarkNotificationRead={(id) =>
        setNotifications(markSharedNotificationRead(id))
      }
      onInspectTransaction={() => navigate('/riwayat-transaksi')}
      onOpenRecipeModal={() => navigate('/menu-inventaris')}
      onInspectStaff={() => navigate('/mitra-gerai-staf')}
      uiState={uiState}
      onChangeUiState={setUiState}
    >
      {/* Toast Feedback */}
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
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{toastState.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastState(null)}
            className="rounded-lg px-2 py-1 text-[11px] font-bold transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            {copy.closeBtn}
          </button>
        </div>
      )}

      {/* Page Header */}
      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.breadcrumbParent}
            <span className="mx-1.5 text-[var(--app-text-muted)]">/</span>
            <span className="text-[var(--app-primary-accent)]">
              {copy.breadcrumbCurrent}
            </span>
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-3xl">
            {copy.pageTitle}
          </h1>
          <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[var(--app-text-secondary)] sm:text-sm">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canExportSupplier && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={uiState === 'loading' || filteredAndSortedRows.length === 0}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{copy.exportCsvBtn}</span>
            </button>
          )}

          {canCreateSupplier && (
            <button
              type="button"
              onClick={() => setPoModalState({ initialTab: 'list' })}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <ClipboardList className="h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
              <span>
                {copy.poListBtn} ({purchaseOrders.length})
              </span>
            </button>
          )}

          {canCreateSupplier && (
            <button
              type="button"
              onClick={() => setFormModalState({ mode: 'create', supplier: null })}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{copy.addSupplierBtn}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content States */}
      {uiState === 'loading' ? (
        <div
          aria-busy="true"
          aria-label={isId ? 'Memuat data supplier' : 'Loading supplier data'}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="surface-card h-32 animate-pulse rounded-2xl p-5"
              >
                <div className="h-3 w-24 rounded bg-[var(--app-surface-secondary)]" />
                <div className="mt-4 h-7 w-20 rounded bg-[var(--app-surface-secondary)]" />
                <div className="mt-3 h-3 w-32 rounded bg-[var(--app-surface-secondary)]" />
              </div>
            ))}
          </div>
          <div className="surface-card h-16 animate-pulse rounded-2xl" />
          <div className="surface-card h-96 animate-pulse rounded-2xl" />
        </div>
      ) : uiState === 'error' ? (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-card-bg)] px-6 py-16 text-center shadow-xs"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-extrabold text-[var(--app-text-primary)]">
            {isId ? 'Gagal Memuat Master Supplier' : 'Failed to Load Suppliers'}
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-[var(--app-text-secondary)]">
            {loadError ||
              (isId
                ? 'Terjadi kendala saat membaca data supplier dari penyimpanan lokal.'
                : 'An error occurred while reading supplier records from storage.')}
          </p>
          <button
            type="button"
            onClick={loadInitialData}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Muat Ulang Data' : 'Retry'}</span>
          </button>
        </section>
      ) : (
        <div className="space-y-5">
          {/* 5 Dynamic KPI Cards */}
          <SupplierSummaryCards
            kpis={kpis}
            statusFilter={statusFilter}
            onToggleStatusFilter={handleChangeStatusFilter}
            lang={lang}
            copy={copy}
          />

          {/* Search, Category/Status Filter & Sort */}
          <SupplierFilterBar
            searchQuery={searchQuery}
            onChangeSearch={handleChangeSearch}
            categoryFilter={categoryFilter}
            onChangeCategoryFilter={handleChangeCategoryFilter}
            statusFilter={statusFilter}
            onChangeStatusFilter={handleChangeStatusFilter}
            sortBy={sortBy}
            onChangeSortBy={handleChangeSortBy}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
            lang={lang}
            copy={copy}
          />

          {/* 10-Column Master Supplier Table */}
          <SupplierTable
            rows={paginatedRows}
            allSuppliersCount={effectiveSuppliers.length}
            totalEntries={totalEntries}
            page={safePage}
            pageSize={pageSize}
            totalPages={totalPages}
            onChangePage={setPage}
            onChangePageSize={handleChangePageSize}
            sortBy={sortBy}
            onChangeSortBy={handleChangeSortBy}
            onViewDetail={(sup) => setDetailSupplierId(sup.id)}
            onEditSupplier={(sup) =>
              setFormModalState({ mode: 'edit', supplier: sup })
            }
            onRequestToggleStatus={handleOpenToggleStatusConfirm}
            onRequestDeleteSupplier={handleOpenDeleteConfirm}
            onClearFilters={handleResetFilters}
            onOpenAddSupplier={() =>
              setFormModalState({ mode: 'create', supplier: null })
            }
            canCreate={canCreateSupplier}
            canUpdate={canUpdateSupplier}
            canArchive={canArchiveSupplier}
            lang={lang}
            copy={copy}
          />
        </div>
      )}

      {/* Footer */}
      <footer className="mt-10 flex flex-col gap-3 border-t border-[var(--app-divider)] pt-5 text-xs text-[var(--app-text-secondary)] sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-bold text-[var(--app-text-primary)]">
            {copy.footerBrand}
          </span>{' '}
          <span>{copy.footerCopyright}</span>
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setInfoModalType('guide')}
            className="font-semibold hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            {copy.footerGuide}
          </button>
          <button
            type="button"
            onClick={() => setInfoModalType('sync')}
            className="font-semibold hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            {copy.footerSync}
          </button>
          <button
            type="button"
            onClick={() => setInfoModalType('privacy')}
            className="font-semibold hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            {copy.footerPrivacy}
          </button>
        </div>
      </footer>

      {/* Add / Edit Supplier Modal */}
      {formModalState && (
        <SupplierFormModal
          editingSupplier={
            formModalState.mode === 'edit' ? formModalState.supplier : null
          }
          existingSuppliers={suppliers}
          onSave={handleSaveSupplier}
          onClose={() => setFormModalState(null)}
          lang={lang}
        />
      )}

      {/* Supplier Detail & Transaction History Modal */}
      {detailSupplier && (
        <SupplierDetailModal
          supplier={detailSupplier}
          purchaseOrders={purchaseOrders}
          goodsReceipts={goodsReceipts}
          inventoryItems={inventoryItems}
          onEdit={(sup) => setFormModalState({ mode: 'edit', supplier: sup })}
          onToggleStatus={handleOpenToggleStatusConfirm}
          onCreatePoForSupplier={(sup) =>
            setPoModalState({
              initialTab: 'create',
              prefillSupplierId: sup.id,
            })
          }
          onInspectPo={(po) =>
            setPoModalState({
              initialTab: 'list',
              focusedPo: po,
            })
          }
          canCreatePo={canCreateSupplier}
          canUpdate={canUpdateSupplier}
          canArchive={canArchiveSupplier}
          onClose={() => setDetailSupplierId(null)}
          lang={lang}
        />
      )}

      {/* Integrated Purchase Order & Goods Receipt Modal */}
      {poModalState && (
        <PurchaseOrderModal
          initialTab={poModalState.initialTab || 'list'}
          prefillSupplierId={poModalState.prefillSupplierId || null}
          focusedPo={poModalState.focusedPo || null}
          suppliers={suppliers}
          inventoryItems={inventoryItems}
          purchaseOrders={purchaseOrders}
          pendingPoByItem={pendingPoByItem}
          onCreatePurchaseOrder={handleCreatePo}
          onUpdatePoStatus={handleUpdatePoStatus}
          onReceivePurchaseOrder={handleReceivePo}
          onSupplierCreated={(created) => {
            syncAllFromServices();
            showToast(
              isId
                ? `Supplier baru "${created.name}" (${created.code}) ditambahkan dan langsung dipilih.`
                : `New supplier "${created.name}" (${created.code}) added and selected.`,
            );
          }}
          onClose={() => setPoModalState(null)}
          lang={lang}
        />
      )}

      {/* Archive / Activate / Delete Unused Confirmation Dialog */}
      {confirmModal && (
        <InventoryModalShell
          titleId="supplier-confirm-dialog-title"
          title={
            confirmModal.type === 'delete'
              ? isId
                ? 'Hapus Permanen Supplier?'
                : 'Delete Unused Supplier?'
              : confirmModal.supplier.status === 'active'
                ? isId
                  ? 'Nonaktifkan / Arsipkan Supplier?'
                  : 'Deactivate / Archive Supplier?'
                : isId
                  ? 'Aktifkan Kembali Supplier?'
                  : 'Reactivate Supplier?'
          }
          subtitle={confirmModal.supplier.name}
          maxWidthClass="max-w-md"
          onClose={() => {
            if (!confirmBusy) setConfirmModal(null);
          }}
        >
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5 text-xs leading-relaxed text-[var(--app-text-secondary)]">
              {confirmModal.type === 'delete' ? (
                <p>
                  {isId
                    ? `Supplier "${confirmModal.supplier.name}" (${confirmModal.supplier.code}) belum memiliki transaksi PO ataupun bahan baku tertaut, sehingga dapat dihapus permanen.`
                    : `Supplier "${confirmModal.supplier.name}" (${confirmModal.supplier.code}) has no PO history or linked ingredients and can be permanently removed.`}
                </p>
              ) : confirmModal.supplier.status === 'active' ? (
                <p>
                  {isId
                    ? `Supplier yang dinonaktifkan tidak akan muncul pada dropdown pembuatan PO baru, namun seluruh riwayat Purchase Order, penerimaan barang, dan snapshot supplier historis tetap tersimpan utuh.`
                    : `Deactivated suppliers are hidden from new Purchase Order dropdowns while preserving all historical POs, goods receipts, and frozen supplier snapshots.`}
                </p>
              ) : (
                <p>
                  {isId
                    ? `Supplier "${confirmModal.supplier.name}" akan kembali aktif dan dapat dipilih saat membuat Purchase Order baru.`
                    : `Supplier "${confirmModal.supplier.name}" will become active and selectable for new Purchase Orders.`}
                </p>
              )}
            </div>

            {confirmError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{confirmError}</span>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmModal(null)}
                className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={handleConfirmAction}
                className={`min-h-[44px] rounded-xl px-4 text-xs font-bold text-white shadow-xs focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60 ${
                  confirmModal.type === 'delete'
                    ? 'bg-[var(--app-danger-solid)] hover:bg-[var(--app-danger-solid-hover)]'
                    : confirmModal.supplier.status === 'active'
                      ? 'bg-[var(--app-warning-solid)] hover:bg-[var(--app-warning-solid-hover)]'
                      : 'bg-[var(--app-success-solid)] hover:bg-[var(--app-success-solid-hover)]'
                }`}
              >
                {confirmBusy
                  ? isId
                    ? 'Memproses...'
                    : 'Processing...'
                  : confirmModal.type === 'delete'
                    ? isId
                      ? 'Ya, Hapus Permanen'
                      : 'Delete Permanently'
                    : confirmModal.supplier.status === 'active'
                      ? isId
                        ? 'Ya, Nonaktifkan'
                        : 'Yes, Deactivate'
                      : isId
                        ? 'Ya, Aktifkan'
                        : 'Yes, Activate'}
              </button>
            </div>
          </div>
        </InventoryModalShell>
      )}

      {/* Footer Info Modal */}
      {infoModalType && (
        <InventoryModalShell
          titleId="supplier-info-modal-title"
          title={
            infoModalType === 'guide'
              ? copy.footerGuide
              : infoModalType === 'sync'
                ? copy.footerSync
                : copy.footerPrivacy
          }
          maxWidthClass="max-w-lg"
          onClose={() => setInfoModalType(null)}
        >
          <div className="space-y-3 text-xs leading-relaxed text-[var(--app-text-secondary)]">
            {infoModalType === 'guide' && (
              <>
                <p>
                  {isId
                    ? 'Master Supplier menyimpan identitas pemasok secara terpusat. Hanya supplier berstatus Aktif yang muncul di dropdown pembuatan Purchase Order.'
                    : 'Master Supplier stores all vendor identities centrally. Only active suppliers appear in new Purchase Order dropdowns.'}
                </p>
                <p>
                  {isId
                    ? 'Setiap penerimaan barang (parsial maupun penuh) terkunci pada supplier PO terkait dan hanya menambah stok gudang sesuai kuantitas yang benar-benar diterima dan dikonfirmasi.'
                    : 'Every goods receipt (partial or full) locks to the PO supplier and increments stock strictly for confirmed received quantities.'}
                </p>
              </>
            )}
            {infoModalType === 'sync' && (
              <>
                <p>
                  {isId
                    ? 'Aplikasi menggunakan satu sumber data supplier (Single Source of Truth) yang tersinkronisasi antara modul Manajemen Supplier, Purchase Order, Penerimaan Barang, Inventaris, dan Laporan Keuangan.'
                    : 'A single source of truth keeps supplier master data synchronized across Supplier Management, Purchase Orders, Goods Receipt, Inventory, and Financial Reports.'}
                </p>
                <p>
                  {isId
                    ? 'Setiap PO menyimpan supplierSnapshot pada saat dibuat, sehingga pembaruan nama, kontak, atau penonaktifan supplier tidak mengubah catatan transaksi historis.'
                    : 'Each PO stores a frozen supplier snapshot upon creation so later vendor edits or archival never alter historical records.'}
                </p>
              </>
            )}
            {infoModalType === 'privacy' && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3 text-[var(--app-success-text)]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  {isId
                    ? 'Supplier yang sudah memiliki riwayat Purchase Order atau bahan baku tertaut dilindungi dari penghapusan permanen. Gunakan aksi Nonaktifkan / Arsipkan agar integritas jejak audit keuangan tetap terjaga.'
                    : 'Suppliers linked to Purchase Orders or inventory materials cannot be permanently deleted. Use Deactivate / Archive to preserve financial audit integrity.'}
                </p>
              </div>
            )}
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setInfoModalType(null)}
                className="min-h-[40px] rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                {copy.closeBtn}
              </button>
            </div>
          </div>
        </InventoryModalShell>
      )}
    </DashboardLayout>
  );
}
