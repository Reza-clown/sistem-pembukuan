import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Lock,
  MapPin,
  PackageCheck,
  Phone,
  Plus,
  ShoppingCart,
  Trash2,
  User,
} from 'lucide-react';
import { INVENTORY_OUTLET_CONTEXT } from '../../constants/inventoryData';
import {
  PO_STATUS_META,
  SUPPLIER_CATEGORIES,
} from '../../constants/supplierData';
import {
  createSupplier,
  getSuppliers,
  SUPPLIERS_UPDATED_EVENT,
} from '../../services/supplierService';
import { formatRupiah, parseRupiahInput } from '../../utils/currency';
import { calculateRecommendedRestock } from '../../utils/inventoryCalculations';
import { validatePurchaseOrderForm } from '../../utils/stockValidation';
import {
  formatWibDateTimeDisplay,
  getWibDateKey,
} from '../../utils/transactionValidation';
import SupplierFormModal from '../suppliers/SupplierFormModal';
import InventoryModalShell from './InventoryModalShell';

function addDaysToDateKey(dateKey, days) {
  const date = new Date(`${dateKey}T12:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  date.setDate(date.getDate() + days);
  return getWibDateKey(date);
}

function makeReceiptAttemptKey(poId) {
  return `GRN-KEY-${poId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function PurchaseOrderModal({
  initialTab = 'create',
  prefillItem = null,
  prefillSuggestedQty = 0,
  prefillSupplierId = null,
  focusedPo = null,
  suppliers = null,
  inventoryItems = [],
  purchaseOrders = [],
  pendingPoByItem = {},
  onCreatePurchaseOrder,
  onUpdatePoStatus,
  onReceivePurchaseOrder,
  onSupplierCreated = null,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const submitLockRef = useRef(false);

  const [eventSuppliers, setEventSuppliers] = useState(null);

  useEffect(() => {
    const syncSuppliers = (event) => {
      setEventSuppliers(event?.detail || getSuppliers());
    };
    window.addEventListener(SUPPLIERS_UPDATED_EVENT, syncSuppliers);
    return () => {
      window.removeEventListener(SUPPLIERS_UPDATED_EVENT, syncSuppliers);
    };
  }, []);

  const localSuppliers = useMemo(() => {
    if (Array.isArray(eventSuppliers)) return eventSuppliers;
    if (Array.isArray(suppliers)) return suppliers;
    return getSuppliers();
  }, [eventSuppliers, suppliers]);

  const supplierMap = useMemo(
    () => Object.fromEntries(localSuppliers.map((s) => [s.id, s])),
    [localSuppliers],
  );
  const activeSuppliers = useMemo(
    () => localSuppliers.filter((s) => s.status === 'active'),
    [localSuppliers],
  );

  const [activeTab, setActiveTab] = useState(
    focusedPo ? 'list' : initialTab,
  );
  const [listStatusFilter, setListStatusFilter] = useState('all');
  const [listSupplierFilter, setListSupplierFilter] = useState('all');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [inlineNotice, setInlineNotice] = useState('');

  const [todayKey] = useState(() => getWibDateKey(new Date()));
  const [receivingPoId, setReceivingPoId] = useState(focusedPo?.id || null);
  const [receiveQuantities, setReceiveQuantities] = useState(() => {
    if (!focusedPo) return {};
    const map = {};
    for (const line of focusedPo.items || []) {
      map[line.inventoryItemId] = Math.max(
        0,
        line.orderedQty - (line.receivedQty || 0),
      );
    }
    return map;
  });
  const [receiveDate, setReceiveDate] = useState(() => getWibDateKey(new Date()));
  const [receiveNotes, setReceiveNotes] = useState('');
  const [receiveAttemptKey, setReceiveAttemptKey] = useState(() =>
    focusedPo ? makeReceiptAttemptKey(focusedPo.id) : '',
  );

  const invMap = useMemo(
    () => Object.fromEntries(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems],
  );
  const activeInventory = useMemo(
    () => inventoryItems.filter((item) => item.isActive !== false),
    [inventoryItems],
  );

  const prefillItemSupplierInactive = useMemo(() => {
    if (!prefillItem?.supplierId) return false;
    const sup = supplierMap[prefillItem.supplierId];
    return Boolean(sup && sup.status !== 'active');
  }, [prefillItem, supplierMap]);

  const resolvedDefaultSupplier = useMemo(() => {
    if (prefillSupplierId) {
      const explicitSup = activeSuppliers.find((s) => s.id === prefillSupplierId);
      if (explicitSup) return explicitSup;
    }
    if (prefillItem?.supplierId) {
      const itemSup = activeSuppliers.find((s) => s.id === prefillItem.supplierId);
      if (itemSup) return itemSup;
    }
    return activeSuppliers[0] || null;
  }, [prefillSupplierId, prefillItem, activeSuppliers]);

  const [formData, setFormData] = useState(() => {
    const initialSupplierId = resolvedDefaultSupplier?.id || '';
    const matchingForSupplier = activeInventory.filter(
      (i) => i.supplierId === initialSupplierId,
    );
    const firstItem =
      prefillItem || matchingForSupplier[0] || activeInventory[0];
    const initialQty =
      prefillSuggestedQty > 0
        ? prefillSuggestedQty
        : firstItem
          ? Math.max(
              1,
              calculateRecommendedRestock(
                firstItem,
                pendingPoByItem[firstItem.id] || 0,
              ) || 10,
            )
          : 10;

    return {
      poNumber: `PO-${todayKey.replace(/-/g, '')}-${String(
        purchaseOrders.length + 1,
      ).padStart(3, '0')}`,
      supplierId: initialSupplierId,
      orderDate: todayKey,
      expectedDate: addDaysToDateKey(
        todayKey,
        resolvedDefaultSupplier?.leadTimeDays || 2,
      ),
      status: 'ordered',
      notes: '',
      items: firstItem
        ? [
            {
              inventoryItemId: firstItem.id,
              orderedQty: initialQty,
              unitCost: firstItem.costPerUnit || 0,
            },
          ]
        : [],
    };
  });

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedSupplier = supplierMap[formData.supplierId] || null;

  const supplierScopedItems = useMemo(() => {
    const matching = activeInventory.filter(
      (i) => i.supplierId === formData.supplierId,
    );
    return matching.length > 0 ? matching : activeInventory;
  }, [activeInventory, formData.supplierId]);

  const totalPoCost = useMemo(
    () =>
      formData.items.reduce(
        (sum, line) =>
          sum +
          Math.round(
            (Number(line.orderedQty) || 0) * (Number(line.unitCost) || 0),
          ),
        0,
      ),
    [formData.items],
  );

  const handleChangeSupplier = (nextValue, supplierSourceList = localSuppliers) => {
    if (nextValue === '__ADD_NEW_SUPPLIER__') {
      setQuickAddOpen(true);
      return;
    }

    const sup = supplierSourceList.find((s) => s.id === nextValue);
    const matchingItems = activeInventory.filter(
      (i) => i.supplierId === nextValue,
    );

    setFormData((prev) => {
      // Preserve explicit prefill item or current lines if the newly added supplier has no mapped inventory yet.
      let nextItems = prev.items;
      if (matchingItems.length > 0 && !prefillItem) {
        const firstMatch = matchingItems[0];
        nextItems = [
          {
            inventoryItemId: firstMatch.id,
            orderedQty: Math.max(
              1,
              calculateRecommendedRestock(
                firstMatch,
                pendingPoByItem[firstMatch.id] || 0,
              ) || 10,
            ),
            unitCost: firstMatch.costPerUnit || 0,
          },
        ];
      } else if (nextItems.length === 0 && activeInventory[0]) {
        nextItems = [
          {
            inventoryItemId: activeInventory[0].id,
            orderedQty: 10,
            unitCost: activeInventory[0].costPerUnit || 0,
          },
        ];
      }

      return {
        ...prev,
        supplierId: nextValue,
        expectedDate: addDaysToDateKey(
          prev.orderDate,
          sup?.leadTimeDays || 2,
        ),
        items: nextItems,
      };
    });

    setErrors((prev) => ({ ...prev, supplierId: undefined }));
  };

  const handleQuickAddSupplier = async (payload) => {
    const res = await createSupplier(
      { ...payload, status: 'active' },
      INVENTORY_OUTLET_CONTEXT.actorName,
    );
    setEventSuppliers(res.suppliers);
    if (onSupplierCreated) {
      onSupplierCreated(res.supplier, res.suppliers);
    }
    handleChangeSupplier(res.supplier.id, res.suppliers);
    setInlineNotice(
      isId
        ? `Supplier baru "${res.supplier.name}" (${res.supplier.code}) berhasil ditambahkan dan langsung dipilih.`
        : `New supplier "${res.supplier.name}" (${res.supplier.code}) added and selected.`,
    );
  };

  const handleAddPoLine = () => {
    const usedIds = new Set(formData.items.map((l) => l.inventoryItemId));
    const candidate =
      supplierScopedItems.find((i) => !usedIds.has(i.id)) ||
      activeInventory.find((i) => !usedIds.has(i.id));
    if (!candidate) return;
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          inventoryItemId: candidate.id,
          orderedQty: Math.max(
            1,
            calculateRecommendedRestock(
              candidate,
              pendingPoByItem[candidate.id] || 0,
            ) || 10,
          ),
          unitCost: candidate.costPerUnit || 0,
        },
      ],
    }));
  };

  const handleUpdateLine = (idx, patch) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((line, i) => {
        if (i !== idx) return line;
        const nextLine = { ...line, ...patch };
        if (patch.inventoryItemId) {
          const item = invMap[patch.inventoryItemId];
          if (item) {
            nextLine.unitCost = item.costPerUnit || 0;
            nextLine.orderedQty = Math.max(
              1,
              calculateRecommendedRestock(item, pendingPoByItem[item.id] || 0) ||
                10,
            );
          }
        }
        return nextLine;
      }),
    }));
  };

  const handleRemoveLine = (idx) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const validation = validatePurchaseOrderForm(formData, lang);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitError('');
    setIsSubmitting(true);
    submitLockRef.current = true;
    try {
      await onCreatePurchaseOrder({ ...formData, lang });
      setActiveTab('list');
      setInlineNotice('');
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isId
            ? 'Gagal membuat Purchase Order.'
            : 'Failed to create Purchase Order.'),
      );
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleOpenReceiveForm = (po) => {
    setReceivingPoId(po.id);
    const map = {};
    for (const line of po.items || []) {
      map[line.inventoryItemId] = Math.max(
        0,
        Number((line.orderedQty - (line.receivedQty || 0)).toFixed(4)),
      );
    }
    setReceiveQuantities(map);
    setReceiveDate(getWibDateKey(new Date()));
    setReceiveNotes('');
    setReceiveAttemptKey(makeReceiptAttemptKey(po.id));
    setSubmitError('');
  };

  const handleFillAllRemaining = (po) => {
    const map = {};
    for (const line of po.items || []) {
      map[line.inventoryItemId] = Math.max(
        0,
        Number((line.orderedQty - (line.receivedQty || 0)).toFixed(4)),
      );
    }
    setReceiveQuantities(map);
  };

  const handleConfirmReceive = async (po) => {
    if (isSubmitting || submitLockRef.current) return;
    setSubmitError('');
    setIsSubmitting(true);
    submitLockRef.current = true;
    try {
      await onReceivePurchaseOrder(po.id, receiveQuantities, {
        notes: receiveNotes,
        receiptDate: receiveDate,
        idempotencyKey: receiveAttemptKey,
      });
      setReceivingPoId(null);
      setReceiveAttemptKey('');
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isId
            ? 'Gagal memproses penerimaan barang.'
            : 'Failed to confirm goods receipt.'),
      );
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const filteredPurchaseOrders = useMemo(() => {
    return purchaseOrders.filter((po) => {
      if (listStatusFilter !== 'all' && po.status !== listStatusFilter) {
        return false;
      }
      if (listSupplierFilter !== 'all' && po.supplierId !== listSupplierFilter) {
        return false;
      }
      return true;
    });
  }, [purchaseOrders, listStatusFilter, listSupplierFilter]);

  const poSupplierOptionsInList = useMemo(() => {
    const map = new Map();
    for (const po of purchaseOrders) {
      const name = po.supplierSnapshot?.name || po.supplierName || po.supplierId;
      if (po.supplierId && !map.has(po.supplierId)) {
        map.set(po.supplierId, name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [purchaseOrders]);

  const selectedCatMeta = selectedSupplier
    ? SUPPLIER_CATEGORIES.find((c) => c.id === selectedSupplier.category)
    : null;

  return (
    <>
      <InventoryModalShell
        titleId="purchase-order-modal-title"
        title={
          isId
            ? 'Purchase Order & Penerimaan Supplier'
            : 'Supplier Purchase Orders & Goods Receipt'
        }
        subtitle={
          isId
            ? 'Pilih pemasok aktif dari Master Supplier. Stok bertambah hanya setelah penerimaan barang dikonfirmasi.'
            : 'Select an active vendor from Master Supplier. Inventory updates only after goods receipt confirmation.'
        }
        maxWidthClass="max-w-3xl"
        disableEscapeClose={quickAddOpen}
        onClose={onClose}
      >
        {/* Modal Sub-tabs */}
        <div
          role="tablist"
          aria-label={isId ? 'Mode Purchase Order' : 'Purchase Order Mode'}
          className="mb-4 flex flex-wrap gap-2 border-b border-[var(--app-divider)] pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'create'}
            onClick={() => {
              setActiveTab('create');
              setSubmitError('');
            }}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              activeTab === 'create'
                ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Buat PO Supplier' : 'Create Supplier PO'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'list'}
            onClick={() => {
              setActiveTab('list');
              setSubmitError('');
            }}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              activeTab === 'list'
                ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isId ? 'Daftar PO & Terima Barang' : 'PO List & Receive'} (
              {purchaseOrders.length})
            </span>
          </button>
        </div>

        {inlineNotice && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3 text-xs font-semibold text-[var(--app-success-text)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{inlineNotice}</span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {activeTab === 'create' ? (
          <form onSubmit={handleCreateSubmit} noValidate className="space-y-4">
            <div className="rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--app-info-text)]">
              {isId
                ? 'Catatan: Menyimpan PO tidak langsung menambah stok gudang. Gunakan tombol "Terima Barang" saat kiriman supplier tiba.'
                : 'Note: Creating a PO does not immediately add stock. Confirm receipt via "Receive Goods" once delivered.'}
            </div>

            {prefillItemSupplierInactive && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-warning-text)]"
              >
                {isId
                  ? `Pemasok utama item "${prefillItem?.name}" saat ini berstatus Nonaktif. Silakan pilih supplier aktif lain atau tambahkan supplier baru.`
                  : `The default vendor for "${prefillItem?.name}" is currently Inactive. Choose another active supplier or add a new one.`}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="po-number-input"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Nomor PO' : 'PO Number'}
                </label>
                <input
                  id="po-number-input"
                  type="text"
                  value={formData.poNumber}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      poNumber: e.target.value.toUpperCase(),
                    }))
                  }
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-bold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="po-supplier-select"
                    className="block text-xs font-bold text-[var(--app-text-primary)]"
                  >
                    Supplier *
                  </label>
                  <button
                    type="button"
                    onClick={() => setQuickAddOpen(true)}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-light)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>{isId ? 'Supplier Baru' : 'New Supplier'}</span>
                  </button>
                </div>
                <select
                  id="po-supplier-select"
                  value={formData.supplierId}
                  onChange={(e) => handleChangeSupplier(e.target.value)}
                  aria-invalid={Boolean(errors.supplierId)}
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                >
                  {activeSuppliers.length === 0 && (
                    <option value="">
                      {isId
                        ? '-- Belum ada supplier aktif --'
                        : '-- No active suppliers --'}
                    </option>
                  )}
                  {activeSuppliers.map((sup) => {
                    const cat = SUPPLIER_CATEGORIES.find(
                      (c) => c.id === sup.category,
                    );
                    const catLabel = cat
                      ? isId
                        ? cat.labelId
                        : cat.labelEn
                      : '';
                    return (
                      <option key={sup.id} value={sup.id}>
                        {sup.name} ({sup.code}
                        {catLabel ? ` - ${catLabel}` : ''})
                      </option>
                    );
                  })}
                  <option value="__ADD_NEW_SUPPLIER__">
                    {isId ? '+ Tambah Supplier Baru' : '+ Add New Supplier'}
                  </option>
                </select>
                {errors.supplierId && (
                  <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                    {errors.supplierId}
                  </p>
                )}
              </div>

              {/* Selected Supplier Summary Card */}
              <div className="sm:col-span-2">
                {selectedSupplier ? (
                  <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Building2
                          className="h-4 w-4 text-[var(--app-primary-accent)]"
                          aria-hidden="true"
                        />
                        <span className="font-extrabold text-[var(--app-text-primary)]">
                          {selectedSupplier.name}
                        </span>
                        <span className="rounded border border-[var(--app-border)] bg-[var(--app-card-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-text-secondary)] tabular-nums">
                          {selectedSupplier.code}
                        </span>
                      </div>
                      {selectedCatMeta && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${selectedCatMeta.badgeClass}`}
                        >
                          {isId
                            ? selectedCatMeta.labelId
                            : selectedCatMeta.labelEn}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-1.5 text-[11px] text-[var(--app-text-secondary)] sm:grid-cols-3">
                      <p className="flex items-center gap-1.5">
                        <User
                          className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {selectedSupplier.contactPerson || '-'}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <Phone
                          className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
                          aria-hidden="true"
                        />
                        <span>{selectedSupplier.phone || '-'}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin
                          className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {[
                            selectedSupplier.address,
                            selectedSupplier.city,
                            selectedSupplier.province,
                          ]
                            .filter(Boolean)
                            .join(', ') || '-'}
                        </span>
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3 text-xs text-[var(--app-warning-text)]">
                    <span>
                      {isId
                        ? 'Belum ada supplier aktif terpilih.'
                        : 'No active supplier selected.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuickAddOpen(true)}
                      className="rounded-lg bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
                    >
                      {isId ? '+ Tambah Supplier Baru' : '+ Add New Supplier'}
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="po-order-date"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Tanggal Pemesanan' : 'Order Date'} *
                </label>
                <input
                  id="po-order-date"
                  type="date"
                  value={formData.orderDate}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      orderDate: e.target.value,
                    }))
                  }
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                />
                {errors.orderDate && (
                  <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                    {errors.orderDate}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="po-expected-date"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Estimasi Kedatangan' : 'Expected Arrival'} *
                </label>
                <input
                  id="po-expected-date"
                  type="date"
                  value={formData.expectedDate}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      expectedDate: e.target.value,
                    }))
                  }
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                />
                {errors.expectedDate && (
                  <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                    {errors.expectedDate}
                  </p>
                )}
              </div>
            </div>

            {/* Order Items */}
            <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-[var(--app-text-primary)]">
                  {isId ? 'Daftar Bahan / Kemasan Dipesan' : 'Ordered Items'}
                </h4>
                <button
                  type="button"
                  onClick={handleAddPoLine}
                  disabled={formData.items.length >= activeInventory.length}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-1 text-xs font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Tambah Baris' : 'Add Item'}</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {formData.items.map((line, idx) => {
                  const invItem = invMap[line.inventoryItemId];
                  const lineTotal = Math.round(
                    (Number(line.orderedQty) || 0) *
                      (Number(line.unitCost) || 0),
                  );
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-2.5 sm:grid-cols-12 sm:items-center"
                    >
                      <select
                        aria-label={isId ? 'Pilih item bahan' : 'Select item'}
                        value={line.inventoryItemId}
                        onChange={(e) =>
                          handleUpdateLine(idx, {
                            inventoryItemId: e.target.value,
                          })
                        }
                        className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20 sm:col-span-5"
                      >
                        {activeInventory.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} ({item.quantity}/{item.minStock}{' '}
                            {item.unit})
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1 sm:col-span-2">
                        <input
                          type="number"
                          min="0.1"
                          step="any"
                          aria-label={isId ? 'Jumlah order' : 'Order qty'}
                          value={line.orderedQty}
                          onChange={(e) =>
                            handleUpdateLine(idx, { orderedQty: e.target.value })
                          }
                          className="h-9 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-bold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                        />
                        <span className="shrink-0 text-[11px] font-semibold text-[var(--app-text-secondary)]">
                          {invItem?.unit}
                        </span>
                      </div>

                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label={isId ? 'Harga per satuan' : 'Unit cost'}
                        value={line.unitCost ? String(line.unitCost) : ''}
                        onChange={(e) =>
                          handleUpdateLine(idx, {
                            unitCost: parseRupiahInput(e.target.value),
                          })
                        }
                        className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-bold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20 sm:col-span-2"
                      />

                      <span className="text-right text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums sm:col-span-2">
                        {formatRupiah(lineTotal, true)}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleRemoveLine(idx)}
                        disabled={formData.items.length <= 1}
                        aria-label={isId ? 'Hapus item PO' : 'Remove PO line'}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--app-danger-text)] hover:bg-[var(--app-danger-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-30 sm:col-span-1"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
              {errors.items && (
                <p className="mt-2 text-xs font-semibold text-[var(--app-danger-text)]">
                  {errors.items}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="po-status-select"
                    className="text-xs font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Status Awal PO:' : 'Initial Status:'}
                  </label>
                  <select
                    id="po-status-select"
                    value={formData.status}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, status: e.target.value }))
                    }
                    className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-bold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                  >
                    <option value="ordered">
                      {isId ? 'Dipesan' : 'Ordered'}
                    </option>
                    <option value="processing">
                      {isId ? 'Diproses Supplier' : 'Processing by Supplier'}
                    </option>
                    <option value="draft">Draft</option>
                    <option value="pending_approval">
                      {isId ? 'Menunggu Persetujuan' : 'Pending Approval'}
                    </option>
                  </select>
                </div>

                <div className="text-right">
                  <span className="text-xs font-medium text-[var(--app-text-secondary)]">
                    {isId ? 'Total Biaya PO: ' : 'Total PO Cost: '}
                  </span>
                  <span className="text-base font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                    {formatRupiah(totalPoCost, true)}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="po-notes-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Catatan ke Supplier' : 'Notes for Supplier'}
              </label>
              <textarea
                id="po-notes-input"
                rows={2}
                value={formData.notes}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder={
                  isId
                    ? 'Instruksi waktu kirim, syarat mutu kesegaran, atau nomor kontak penerima...'
                    : 'Delivery window, freshness requirements, or receiver contact...'
                }
                className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
              />
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                {isId ? 'Tutup' : 'Close'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting || activeSuppliers.length === 0}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60"
              >
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {isId ? 'Simpan Purchase Order' : 'Create Purchase Order'}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3.5">
            {/* List Filter Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={isId ? 'Filter status PO' : 'Filter PO status'}
                  value={listStatusFilter}
                  onChange={(e) => setListStatusFilter(e.target.value)}
                  className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                >
                  <option value="all">
                    {isId ? 'Semua Status PO' : 'All PO Statuses'}
                  </option>
                  {Object.entries(PO_STATUS_META).map(([key, meta]) => (
                    <option key={key} value={key}>
                      {isId ? meta.labelId : meta.labelEn}
                    </option>
                  ))}
                </select>

                <select
                  aria-label={isId ? 'Filter supplier PO' : 'Filter PO supplier'}
                  value={listSupplierFilter}
                  onChange={(e) => setListSupplierFilter(e.target.value)}
                  className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                >
                  <option value="all">
                    {isId ? 'Semua Supplier' : 'All Suppliers'}
                  </option>
                  {poSupplierOptionsInList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <span className="px-1 text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
                {filteredPurchaseOrders.length} PO
              </span>
            </div>

            {filteredPurchaseOrders.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--app-text-secondary)]">
                {isId
                  ? 'Tidak ada Purchase Order yang sesuai filter.'
                  : 'No Purchase Orders match the selected filter.'}
              </p>
            ) : (
              filteredPurchaseOrders.map((po) => {
                const statusMeta =
                  PO_STATUS_META[po.status] || PO_STATUS_META.draft;
                const isReceiving = receivingPoId === po.id;
                const canReceive = [
                  'ordered',
                  'processing',
                  'shipped',
                  'partial_received',
                ].includes(po.status);
                const snapshot = po.supplierSnapshot || {};
                const liveSup = supplierMap[po.supplierId];
                const isSupplierInactiveNow =
                  liveSup && liveSup.status === 'inactive';

                const incomingQtyTotal = Object.values(
                  receiveQuantities || {},
                ).reduce((sum, val) => sum + (Number(val) || 0), 0);
                const projectedComplete =
                  isReceiving &&
                  (po.items || []).every((line) => {
                    const already = Number(line.receivedQty) || 0;
                    const inc = Number(
                      receiveQuantities[line.inventoryItemId] ?? 0,
                    );
                    return already + inc >= line.orderedQty;
                  });

                return (
                  <article
                    key={po.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      focusedPo?.id === po.id
                        ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-subtle)]'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                            {po.poNumber}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusMeta.badge}`}
                          >
                            {isId ? statusMeta.labelId : statusMeta.labelEn}
                          </span>
                          {isSupplierInactiveNow && (
                            <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--app-text-secondary)]">
                              {isId
                                ? 'Supplier saat ini nonaktif'
                                : 'Vendor currently inactive'}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs font-bold text-[var(--app-text-primary)]">
                          {snapshot.name || po.supplierName}
                          {snapshot.code && snapshot.code !== '-'
                            ? ` (${snapshot.code})`
                            : ''}
                        </p>
                        {(snapshot.contactPerson || snapshot.phone) && (
                          <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                            {snapshot.contactPerson || '-'} •{' '}
                            {snapshot.phone || '-'}
                          </p>
                        )}
                        <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                          {isId ? 'Pesan:' : 'Ordered:'} {po.orderDate} •{' '}
                          {isId ? 'Estimasi tiba:' : 'ETA:'} {po.expectedDate}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                          {formatRupiah(po.totalCost, true)}
                        </p>
                        <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                          {['draft', 'pending_approval'].includes(po.status) && (
                            <button
                              type="button"
                              onClick={() => onUpdatePoStatus(po.id, 'ordered')}
                              className="min-h-[32px] rounded-lg border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-info-text)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                            >
                              {isId ? 'Tandai Dipesan' : 'Mark Ordered'}
                            </button>
                          )}

                          {po.status === 'ordered' && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdatePoStatus(po.id, 'processing')
                              }
                              className="min-h-[32px] rounded-lg border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-info-text)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                            >
                              {isId ? 'Diproses Supplier' : 'Mark Processing'}
                            </button>
                          )}

                          {['ordered', 'processing'].includes(po.status) && (
                            <button
                              type="button"
                              onClick={() => onUpdatePoStatus(po.id, 'shipped')}
                              className="min-h-[32px] rounded-lg border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-primary-accent)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                            >
                              {isId ? 'Dikirim' : 'Mark Shipped'}
                            </button>
                          )}

                          {canReceive && !isReceiving && (
                            <button
                              type="button"
                              onClick={() => handleOpenReceiveForm(po)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[var(--app-primary)] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                            >
                              <PackageCheck
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>
                                {po.status === 'partial_received'
                                  ? isId
                                    ? 'Terima Sisa Barang'
                                    : 'Receive Remaining'
                                  : isId
                                    ? 'Terima Barang'
                                    : 'Receive Goods'}
                              </span>
                            </button>
                          )}

                          {[
                            'draft',
                            'pending_approval',
                            'ordered',
                            'processing',
                            'shipped',
                          ].includes(po.status) && (
                            <button
                              type="button"
                              onClick={() => onUpdatePoStatus(po.id, 'cancelled')}
                              className="min-h-[32px] rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-danger-text)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                            >
                              {isId ? 'Batalkan' : 'Cancel'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Line Items */}
                    <ul className="mt-3 space-y-1.5 border-t border-[var(--app-divider)] pt-2.5 text-xs">
                      {(po.items || []).map((line) => (
                        <li
                          key={line.inventoryItemId}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <span className="font-semibold text-[var(--app-text-primary)]">
                            {line.itemName} ({line.sku})
                          </span>
                          <span className="font-medium text-[var(--app-text-secondary)] tabular-nums">
                            {isId ? 'Diterima' : 'Received'}:{' '}
                            <strong className="text-[var(--app-text-primary)]">
                              {line.receivedQty || 0}/{line.orderedQty}{' '}
                              {line.unit}
                            </strong>{' '}
                            • {formatRupiah(line.unitCost, true)}/{line.unit}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {/* Goods Receipt Confirmation Form */}
                    {isReceiving && (
                      <div className="mt-3 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3.5">
                        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-extrabold text-[var(--app-success-text)]">
                            {isId
                              ? 'Konfirmasi Penerimaan Barang ke Stok Gudang'
                              : 'Confirm Goods Receipt into Warehouse Stock'}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleFillAllRemaining(po)}
                            className="rounded-lg border border-[var(--app-success-border)] bg-[var(--app-card-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-success-text)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                          >
                            {isId ? 'Isi Semua Sisa' : 'Fill All Remaining'}
                          </button>
                        </div>

                        {/* Locked Supplier Banner */}
                        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--app-success-border)] bg-[var(--app-card-bg)] px-3 py-2 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[var(--app-text-primary)]">
                            <Lock
                              className="h-3.5 w-3.5 text-[var(--app-success-text)]"
                              aria-hidden="true"
                            />
                            <span>
                              {isId ? 'Supplier (Terkunci dari PO):' : 'Supplier (Locked from PO):'}{' '}
                              {snapshot.name || po.supplierName}
                            </span>
                          </span>
                          <span className="font-semibold text-[var(--app-text-secondary)]">
                            {isId ? 'Petugas:' : 'Receiver:'}{' '}
                            {INVENTORY_OUTLET_CONTEXT.actorName}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {(po.items || []).map((line) => {
                            const remaining = Math.max(
                              0,
                              Number(
                                (
                                  line.orderedQty - (line.receivedQty || 0)
                                ).toFixed(4),
                              ),
                            );
                            if (remaining <= 0) return null;
                            return (
                              <div
                                key={line.inventoryItemId}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-[var(--app-text-primary)]">
                                    {line.itemName}
                                  </p>
                                  <p className="text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                                    {isId ? 'Dipesan:' : 'Ordered:'}{' '}
                                    {line.orderedQty} •{' '}
                                    {isId ? 'Sudah diterima:' : 'Received:'}{' '}
                                    {line.receivedQty || 0} •{' '}
                                    {isId ? 'Sisa:' : 'Remaining:'} {remaining}{' '}
                                    {line.unit}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <label
                                    htmlFor={`rcv-${po.id}-${line.inventoryItemId}`}
                                    className="text-[11px] font-semibold text-[var(--app-text-secondary)]"
                                  >
                                    {isId ? 'Terima Sekarang:' : 'Receive Now:'}
                                  </label>
                                  <input
                                    id={`rcv-${po.id}-${line.inventoryItemId}`}
                                    type="number"
                                    min="0"
                                    max={remaining}
                                    step="any"
                                    value={
                                      receiveQuantities[line.inventoryItemId] ??
                                      remaining
                                    }
                                    onChange={(e) =>
                                      setReceiveQuantities((prev) => ({
                                        ...prev,
                                        [line.inventoryItemId]: e.target.value,
                                      }))
                                    }
                                    className="h-9 w-24 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-extrabold tabular-nums text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                                  />
                                  <span className="text-[11px] font-bold text-[var(--app-text-secondary)]">
                                    {line.unit}
                                  </span>
                                </div>
                              </div>
                            );
                          })}

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <div>
                              <label
                                htmlFor={`rcv-date-${po.id}`}
                                className="mb-1 block text-[11px] font-bold text-[var(--app-success-text)]"
                              >
                                {isId ? 'Tanggal Penerimaan' : 'Receipt Date'}
                              </label>
                              <input
                                id={`rcv-date-${po.id}`}
                                type="date"
                                value={receiveDate}
                                onChange={(e) => setReceiveDate(e.target.value)}
                                className="h-9 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label
                                htmlFor={`rcv-notes-${po.id}`}
                                className="mb-1 block text-[11px] font-bold text-[var(--app-success-text)]"
                              >
                                {isId ? 'Catatan Penerimaan' : 'Receipt Notes'}
                              </label>
                              <input
                                id={`rcv-notes-${po.id}`}
                                type="text"
                                value={receiveNotes}
                                onChange={(e) => setReceiveNotes(e.target.value)}
                                placeholder={
                                  isId
                                    ? 'Kondisi barang / nomor surat jalan...'
                                    : 'Condition / delivery note number...'
                                }
                                className="h-9 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] font-bold text-[var(--app-success-text)] tabular-nums">
                              {incomingQtyTotal > 0
                                ? isId
                                  ? `Status sesudah konfirmasi: ${
                                      projectedComplete
                                        ? 'Selesai Diterima'
                                        : 'Diterima Sebagian'
                                    }`
                                  : `Resulting status: ${
                                      projectedComplete
                                        ? 'Fully Received'
                                        : 'Partially Received'
                                    }`
                                : isId
                                  ? 'Masukkan minimal 1 jumlah diterima'
                                  : 'Enter at least 1 received quantity'}
                            </span>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setReceivingPoId(null);
                                  setReceiveAttemptKey('');
                                }}
                                className="min-h-[36px] rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                              >
                                {isId ? 'Batal' : 'Cancel'}
                              </button>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => handleConfirmReceive(po)}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3.5 py-1 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60"
                              >
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>
                                  {isId
                                    ? 'Konfirmasi & Tambah Stok'
                                    : 'Confirm & Add Stock'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Receipt History */}
                    {po.receiptHistory?.length > 0 && (
                      <div className="mt-2.5 border-t border-[var(--app-divider)] pt-2 text-[11px] text-[var(--app-text-secondary)]">
                        <p className="font-bold text-[var(--app-text-primary)]">
                          {isId ? 'Riwayat Penerimaan:' : 'Receipt Log:'}
                        </p>
                        {po.receiptHistory.map((rcv) => (
                          <p key={rcv.id} className="mt-0.5 tabular-nums">
                            <span className="font-bold text-[var(--app-success-text)]">
                              {rcv.receiptNumber || rcv.id}
                            </span>{' '}
                            • {formatWibDateTimeDisplay(rcv.receivedAt, lang)} (
                            {rcv.actor}):{' '}
                            {(rcv.items || [])
                              .map((i) => `${i.itemName} +${i.quantity} ${i.unit}`)
                              .join(', ')}{' '}
                            ({rcv.notes})
                          </p>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        )}
      </InventoryModalShell>

      {quickAddOpen && (
        <SupplierFormModal
          existingSuppliers={localSuppliers}
          defaultStatus="active"
          lockActiveStatus
          zIndexClass="z-[60]"
          onSave={handleQuickAddSupplier}
          onClose={() => setQuickAddOpen(false)}
          lang={lang}
        />
      )}
    </>
  );
}
