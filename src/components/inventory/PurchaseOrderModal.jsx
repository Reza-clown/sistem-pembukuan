import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  PackageCheck,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { INITIAL_SUPPLIERS } from '../../constants/inventoryData';
import { formatRupiah, parseRupiahInput } from '../../utils/currency';
import { calculateRecommendedRestock } from '../../utils/inventoryCalculations';
import { validatePurchaseOrderForm } from '../../utils/stockValidation';
import { formatWibDateTimeDisplay, getWibDateKey } from '../../utils/transactionValidation';
import InventoryModalShell from './InventoryModalShell';

const PO_STATUS_STYLES = {
  draft: {
    labelId: 'Draft',
    labelEn: 'Draft',
    badge: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  pending_approval: {
    labelId: 'Menunggu Persetujuan',
    labelEn: 'Pending Approval',
    badge: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300',
  },
  ordered: {
    labelId: 'Dipesan',
    labelEn: 'Ordered',
    badge: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300',
  },
  partial_received: {
    labelId: 'Sebagian Diterima',
    labelEn: 'Partially Received',
    badge: 'border-orange-200 bg-orange-50 text-[#C24615] dark:border-orange-800/60 dark:bg-orange-950/60 dark:text-orange-300',
  },
  received: {
    labelId: 'Diterima Lengkap',
    labelEn: 'Received',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  cancelled: {
    labelId: 'Dibatalkan',
    labelEn: 'Cancelled',
    badge: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

function addDaysToDateKey(dateKey, days) {
  const date = new Date(`${dateKey}T12:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  date.setDate(date.getDate() + days);
  return getWibDateKey(date);
}

export default function PurchaseOrderModal({
  initialTab = 'create',
  prefillItem = null,
  prefillSuggestedQty = 0,
  focusedPo = null,
  inventoryItems = [],
  purchaseOrders = [],
  pendingPoByItem = {},
  onCreatePurchaseOrder,
  onUpdatePoStatus,
  onReceivePurchaseOrder,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const submitLockRef = useRef(false);

  const [activeTab, setActiveTab] = useState(
    focusedPo ? 'list' : initialTab,
  );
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
  const [receiveNotes, setReceiveNotes] = useState('');

  const invMap = useMemo(
    () => Object.fromEntries(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems],
  );
  const activeInventory = useMemo(
    () => inventoryItems.filter((item) => item.isActive !== false),
    [inventoryItems],
  );

  const [todayKey] = useState(() => getWibDateKey(new Date()));
  const defaultSupplierId =
    prefillItem?.supplierId || INITIAL_SUPPLIERS[0].id;
  const defaultSupplierObj = INITIAL_SUPPLIERS.find(
    (s) => s.id === defaultSupplierId,
  );

  const [formData, setFormData] = useState(() => {
    const firstItem = prefillItem || activeInventory[0];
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
      supplierId: defaultSupplierId,
      orderDate: todayKey,
      expectedDate: addDaysToDateKey(
        todayKey,
        defaultSupplierObj?.leadTimeDays || 2,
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

  // Filter items that belong to the selected supplier first, while still allowing any item if needed.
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

  const handleChangeSupplier = (nextSupplierId) => {
    const sup = INITIAL_SUPPLIERS.find((s) => s.id === nextSupplierId);
    const matchingItems = activeInventory.filter(
      (i) => i.supplierId === nextSupplierId,
    );
    const firstMatch = matchingItems[0] || activeInventory[0];
    setFormData((prev) => ({
      ...prev,
      supplierId: nextSupplierId,
      expectedDate: addDaysToDateKey(
        prev.orderDate,
        sup?.leadTimeDays || 2,
      ),
      items: firstMatch
        ? [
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
          ]
        : [],
    }));
  };

  const handleAddPoLine = () => {
    const usedIds = new Set(formData.items.map((l) => l.inventoryItemId));
    const candidate =
      supplierScopedItems.find((i) => !usedIds.has(i.id)) ||
      activeInventory.find((i) => !usedIds.has(i.id)) ||
      supplierScopedItems[0];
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
        line.orderedQty - (line.receivedQty || 0),
      );
    }
    setReceiveQuantities(map);
    setReceiveNotes('');
    setSubmitError('');
  };

  const handleConfirmReceive = async (po) => {
    if (isSubmitting || submitLockRef.current) return;
    setSubmitError('');
    setIsSubmitting(true);
    submitLockRef.current = true;
    try {
      await onReceivePurchaseOrder(po.id, receiveQuantities, receiveNotes);
      setReceivingPoId(null);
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

  return (
    <InventoryModalShell
      titleId="purchase-order-modal-title"
      title={
        isId
          ? 'Purchase Order & Penerimaan Supplier'
          : 'Supplier Purchase Orders & Goods Receipt'
      }
      subtitle={
        isId
          ? 'Buat pesanan restock ke supplier. Stok bertambah hanya setelah penerimaan barang dikonfirmasi (Data Demo).'
          : 'Create supplier restock orders. Inventory stock increases only when goods receipt is confirmed (Demo Data).'
      }
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      {/* Modal Sub-tabs */}
      <div
        role="tablist"
        aria-label={isId ? 'Mode Purchase Order' : 'Purchase Order Mode'}
        className="mb-4 flex flex-wrap gap-2 border-b border-slate-100 pb-3 dark:border-slate-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'create'}
          onClick={() => {
            setActiveTab('create');
            setSubmitError('');
          }}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
            activeTab === 'create'
              ? 'bg-[#C24615] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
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
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
            activeTab === 'list'
              ? 'bg-[#C24615] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {isId ? 'Daftar PO & Terima Barang' : 'PO List & Receive'} (
            {purchaseOrders.length})
          </span>
        </button>
      </div>

      {submitError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {activeTab === 'create' ? (
        <form onSubmit={handleCreateSubmit} noValidate className="space-y-4">
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs font-medium text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200">
            {isId
              ? 'Catatan: Menyimpan PO tidak langsung menambah stok gudang. Gunakan tombol "Terima Barang" saat kiriman supplier tiba.'
              : 'Note: Creating a PO does not immediately add stock. Confirm receipt via "Receive Goods" once delivered.'}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="po-number-input"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-bold tabular-nums text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="po-supplier-select"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Supplier *
              </label>
              <select
                id="po-supplier-select"
                value={formData.supplierId}
                onChange={(e) => handleChangeSupplier(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm font-semibold text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {INITIAL_SUPPLIERS.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name} ({isId ? sup.specialtyId : sup.specialtyEn})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="po-order-date"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Tanggal Pemesanan' : 'Order Date'} *
              </label>
              <input
                id="po-order-date"
                type="date"
                value={formData.orderDate}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, orderDate: e.target.value }))
                }
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm font-semibold text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              {errors.orderDate && (
                <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {errors.orderDate}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="po-expected-date"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm font-semibold text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              {errors.expectedDate && (
                <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {errors.expectedDate}
                </p>
              )}
            </div>
          </div>

          {/* Order Items */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
                {isId ? 'Daftar Bahan / Kemasan Dipesan' : 'Ordered Items'}
              </h4>
              <button
                type="button"
                onClick={handleAddPoLine}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#F3C5A8] bg-white px-3 py-1 text-xs font-bold text-[#C24615] hover:bg-[#FFF8F2] dark:border-orange-500/40 dark:bg-slate-800 dark:text-orange-300"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Tambah Baris' : 'Add Item'}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {formData.items.map((line, idx) => {
                const invItem = invMap[line.inventoryItemId];
                const lineTotal = Math.round(
                  (Number(line.orderedQty) || 0) * (Number(line.unitCost) || 0),
                );
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800 sm:grid-cols-12 sm:items-center"
                  >
                    <select
                      aria-label={isId ? 'Pilih item bahan' : 'Select item'}
                      value={line.inventoryItemId}
                      onChange={(e) =>
                        handleUpdateLine(idx, {
                          inventoryItemId: e.target.value,
                        })
                      }
                      className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-5"
                    >
                      {activeInventory.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.quantity}/{item.minStock} {item.unit})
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
                        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <span className="shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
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
                      className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-bold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:col-span-2"
                    />

                    <span className="text-right text-xs font-extrabold text-slate-800 tabular-nums dark:text-slate-100 sm:col-span-2">
                      {formatRupiah(lineTotal, true)}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleRemoveLine(idx)}
                      disabled={formData.items.length <= 1}
                      aria-label={isId ? 'Hapus item PO' : 'Remove PO line'}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-30 dark:text-rose-400 sm:col-span-1"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
            {errors.items && (
              <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                {errors.items}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="po-status-select"
                  className="text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  {isId ? 'Status Awal PO:' : 'Initial Status:'}
                </label>
                <select
                  id="po-status-select"
                  value={formData.status}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, status: e.target.value }))
                  }
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="draft">Draft</option>
                  <option value="pending_approval">
                    {isId ? 'Menunggu Persetujuan' : 'Pending Approval'}
                  </option>
                  <option value="ordered">{isId ? 'Dipesan' : 'Ordered'}</option>
                </select>
              </div>

              <div className="text-right">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {isId ? 'Total Biaya PO: ' : 'Total PO Cost: '}
                </span>
                <span className="text-base font-extrabold text-[#C24615] tabular-nums dark:text-orange-400">
                  {formatRupiah(totalPoCost, true)}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="po-notes-input"
              className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs font-medium text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {isId ? 'Tutup' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C24615] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#D9531E] disabled:opacity-60"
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
          {purchaseOrders.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              {isId
                ? 'Belum ada Purchase Order yang dibuat.'
                : 'No Purchase Orders recorded yet.'}
            </p>
          ) : (
            purchaseOrders.map((po) => {
              const statusMeta =
                PO_STATUS_STYLES[po.status] || PO_STATUS_STYLES.draft;
              const isReceiving = receivingPoId === po.id;
              const canReceive = ['ordered', 'partial_received'].includes(
                po.status,
              );

              return (
                <article
                  key={po.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
                          {po.poNumber}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusMeta.badge}`}
                        >
                          {isId ? statusMeta.labelId : statusMeta.labelEn}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {po.supplierName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {isId ? 'Pesan:' : 'Ordered:'} {po.orderDate} •{' '}
                        {isId ? 'Estimasi tiba:' : 'ETA:'} {po.expectedDate}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm font-extrabold text-[#C24615] tabular-nums dark:text-orange-400">
                        {formatRupiah(po.totalCost, true)}
                      </p>
                      <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                        {['draft', 'pending_approval'].includes(po.status) && (
                          <button
                            type="button"
                            onClick={() => onUpdatePoStatus(po.id, 'ordered')}
                            className="min-h-[32px] rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-sky-700"
                          >
                            {isId ? 'Kirim Pesanan' : 'Mark Ordered'}
                          </button>
                        )}
                        {canReceive && !isReceiving && (
                          <button
                            type="button"
                            onClick={() => handleOpenReceiveForm(po)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isId ? 'Terima Barang' : 'Receive Goods'}
                            </span>
                          </button>
                        )}
                        {['draft', 'pending_approval', 'ordered'].includes(
                          po.status,
                        ) && (
                          <button
                            type="button"
                            onClick={() => onUpdatePoStatus(po.id, 'cancelled')}
                            className="min-h-[32px] rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                          >
                            {isId ? 'Batalkan' : 'Cancel'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Line Items */}
                  <ul className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-2.5 text-xs dark:border-slate-800">
                    {(po.items || []).map((line) => (
                      <li
                        key={line.inventoryItemId}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {line.itemName} ({line.sku})
                        </span>
                        <span className="font-medium text-slate-600 tabular-nums dark:text-slate-300">
                          {isId ? 'Diterima' : 'Received'}:{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {line.receivedQty || 0}/{line.orderedQty} {line.unit}
                          </strong>{' '}
                          • {formatRupiah(line.unitCost, true)}/{line.unit}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {/* Goods Receipt Confirmation Form */}
                  {isReceiving && (
                    <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-800/60 dark:bg-emerald-950/30">
                      <p className="mb-2 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                        {isId
                          ? 'Konfirmasi Penerimaan Barang ke Stok Gudang'
                          : 'Confirm Goods Receipt into Warehouse Stock'}
                      </p>

                      <div className="space-y-2">
                        {(po.items || []).map((line) => {
                          const remaining = Math.max(
                            0,
                            line.orderedQty - (line.receivedQty || 0),
                          );
                          if (remaining <= 0) return null;
                          return (
                            <div
                              key={line.inventoryItemId}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs dark:bg-slate-900"
                            >
                              <span className="font-bold text-slate-800 dark:text-slate-100">
                                {line.itemName} ({isId ? 'Sisa' : 'Remaining'}:{' '}
                                {remaining} {line.unit})
                              </span>
                              <div className="flex items-center gap-1.5">
                                <label
                                  htmlFor={`rcv-${po.id}-${line.inventoryItemId}`}
                                  className="text-[11px] font-semibold text-slate-500"
                                >
                                  {isId ? 'Terima:' : 'Receive:'}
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
                                  className="h-9 w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-extrabold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                  {line.unit}
                                </span>
                              </div>
                            </div>
                          );
                        })}

                        <input
                          type="text"
                          value={receiveNotes}
                          onChange={(e) => setReceiveNotes(e.target.value)}
                          placeholder={
                            isId
                              ? 'Catatan penerimaan (kondisi barang / nomor surat jalan)...'
                              : 'Receipt notes (condition / delivery note number)...'
                          }
                          className="h-9 w-full rounded-lg border border-emerald-200 bg-white px-3 text-xs text-slate-800 focus:outline-none dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100"
                        />

                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setReceivingPoId(null)}
                            className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {isId ? 'Batal' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => handleConfirmReceive(po)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isId
                                ? 'Konfirmasi & Tambah Stok'
                                : 'Confirm & Add Stock'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Receipt History */}
                  {po.receiptHistory?.length > 0 && (
                    <div className="mt-2.5 border-t border-slate-200/60 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <p className="font-bold text-slate-700 dark:text-slate-300">
                        {isId ? 'Riwayat Penerimaan:' : 'Receipt Log:'}
                      </p>
                      {po.receiptHistory.map((rcv) => (
                        <p key={rcv.id} className="mt-0.5">
                          {formatWibDateTimeDisplay(rcv.receivedAt, lang)} ({rcv.actor}):{' '}
                          {rcv.notes}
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
  );
}
