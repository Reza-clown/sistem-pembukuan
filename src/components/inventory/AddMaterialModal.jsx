import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import {
  INVENTORY_OUTLET_CONTEXT,
  INVENTORY_UNITS,
} from '../../constants/inventoryData';
import { getSuppliers } from '../../services/supplierService';
import { formatRupiah, parseRupiahInput } from '../../utils/currency';
import { validateMaterialForm } from '../../utils/stockValidation';
import { getWibDateKey } from '../../utils/transactionValidation';
import InventoryModalShell from './InventoryModalShell';

export default function AddMaterialModal({
  initialItemType = 'raw_material',
  editingItem = null,
  existingProducts = [],
  existingInventory = [],
  categories = [],
  suppliers = null,
  onSave,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const isEdit = Boolean(editingItem);
  const submitLockRef = useRef(false);

  const supplierOptions = useMemo(() => {
    const list = Array.isArray(suppliers) ? suppliers : getSuppliers();
    return list.filter(
      (s) => s.status === 'active' || s.id === editingItem?.supplierId,
    );
  }, [suppliers, editingItem?.supplierId]);

  const [itemType, setItemType] = useState(
    editingItem?.type || initialItemType || 'raw_material',
  );

  const filteredCategories = useMemo(
    () =>
      categories.filter((c) =>
        itemType === 'packaging'
          ? c.group === 'packaging'
          : c.group === 'raw_material',
      ),
    [categories, itemType],
  );

  const [formData, setFormData] = useState(() => ({
    id: editingItem?.id || undefined,
    name: editingItem?.name || '',
    sku:
      editingItem?.sku ||
      `${initialItemType === 'packaging' ? 'KM' : 'BB'}-${String(
        Math.floor(10000 + Math.random() * 89999),
      )}`,
    categoryId:
      editingItem?.categoryId ||
      filteredCategories[0]?.id ||
      (initialItemType === 'packaging' ? 'kemasan_box' : 'bahan_baku_inti'),
    supplierId:
      editingItem?.supplierId || supplierOptions[0]?.id || 'SUP-001',
    unit:
      editingItem?.unit ||
      (initialItemType === 'packaging' ? 'pcs' : 'kg'),
    quantity: editingItem ? editingItem.quantity : 10,
    costPerUnit: editingItem?.costPerUnit || 25000,
    minStock: editingItem?.minStock ?? 20,
    maxStock: editingItem?.maxStock ?? 60,
    receivedDate: editingItem?.receivedDate || getWibDateKey(new Date()),
    expiryDate: editingItem?.expiryDate || '',
    storageLocation: editingItem?.storageLocation || 'Gudang Dapur Utama',
    notes: editingItem?.notes || '',
  }));

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleTypeSwitch = (nextType) => {
    if (isEdit) return;
    setItemType(nextType);
    const nextCats = categories.filter((c) =>
      nextType === 'packaging'
        ? c.group === 'packaging'
        : c.group === 'raw_material',
    );
    setFormData((prev) => ({
      ...prev,
      categoryId: nextCats[0]?.id || prev.categoryId,
      unit: nextType === 'packaging' ? 'pcs' : 'kg',
      sku: prev.sku.replace(
        /^(BB|KM)-/,
        nextType === 'packaging' ? 'KM-' : 'BB-',
      ),
    }));
  };

  const totalOpeningAsset = Math.round(
    (Number(formData.quantity) || 0) * (Number(formData.costPerUnit) || 0),
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const payload = {
      ...formData,
      type: itemType,
      lang,
    };

    const validation = validateMaterialForm(
      payload,
      existingProducts,
      existingInventory,
      INVENTORY_OUTLET_CONTEXT.outletId,
      lang,
    );
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitError('');
    setIsSubmitting(true);
    submitLockRef.current = true;
    try {
      await onSave(payload, isEdit);
      onClose();
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isId
            ? 'Gagal menyimpan item inventaris.'
            : 'Failed to save inventory item.'),
      );
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  return (
    <InventoryModalShell
      titleId="add-material-modal-title"
      title={
        isEdit
          ? isId
            ? `Edit Item: ${editingItem.name}`
            : `Edit Item: ${editingItem.name}`
          : itemType === 'packaging'
            ? isId
              ? 'Tambah Kemasan / Packaging Baru'
              : 'Add New Packaging Supply'
            : isId
              ? 'Tambah Bahan Baku Dapur'
              : 'Add Raw Kitchen Material'
      }
      subtitle={
        isEdit
          ? isId
            ? 'Perbarui metadata, minimum stok, dan harga pokok pembelian. Jumlah stok diubah melalui mutasi stok.'
            : 'Update metadata, minimum stock threshold, and unit cost. Stock quantity changes via Stock Adjustments.'
          : isId
            ? 'Catat stok awal, satuan konversi, minimum stok aman, dan vendor pemasok.'
            : 'Record initial stock, base unit, safety threshold, and primary supplier.'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {!isEdit && (
          <div
            role="group"
            aria-label={isId ? 'Jenis Item Inventaris' : 'Inventory Item Type'}
            className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1"
          >
            {[
              {
                id: 'raw_material',
                label: isId ? 'Bahan Baku Dapur' : 'Raw Material',
              },
              {
                id: 'packaging',
                label: isId ? 'Kemasan & Packaging' : 'Packaging Supply',
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleTypeSwitch(opt.id)}
                aria-pressed={itemType === opt.id}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                  itemType === opt.id
                    ? 'bg-[var(--app-primary)] text-white shadow-2xs hover:bg-[var(--app-primary-hover)]'
                    : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="mat-name-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {itemType === 'packaging'
                ? isId
                  ? 'Nama Kemasan / Box'
                  : 'Packaging Name'
                : isId
                  ? 'Nama Bahan Baku'
                  : 'Raw Material Name'}{' '}
              *
            </label>
            <input
              id="mat-name-input"
              type="text"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder={
                itemType === 'packaging'
                  ? 'Contoh: Box Hamper Labu Special Gold'
                  : 'Contoh: Puree Labu Kuning Organik'
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.name && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="mat-sku-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              SKU *
            </label>
            <input
              id="mat-sku-input"
              type="text"
              value={formData.sku}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, sku: e.target.value.toUpperCase() }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-bold uppercase tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.sku && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.sku}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="mat-cat-select"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Kategori' : 'Category'} *
            </label>
            <select
              id="mat-cat-select"
              value={formData.categoryId}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, categoryId: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {isId ? cat.labelId : cat.labelEn}
                </option>
              ))}
            </select>
            {errors.categoryId && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.categoryId}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="mat-supplier-select"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              Vendor / Supplier *
            </label>
            <select
              id="mat-supplier-select"
              value={formData.supplierId}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, supplierId: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              {supplierOptions.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name}
                  {sup.status === 'inactive'
                    ? isId
                      ? ' (Nonaktif)'
                      : ' (Inactive)'
                    : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="mat-unit-select"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Satuan Dasar' : 'Base Unit'} *
            </label>
            <select
              id="mat-unit-select"
              value={formData.unit}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, unit: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              {INVENTORY_UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {isId ? u.labelId : u.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="mat-qty-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isEdit
                ? isId
                  ? 'Stok Saat Ini (Ubah via Mutasi)'
                  : 'Current Stock (Locked)'
                : isId
                  ? 'Jumlah Stok Awal'
                  : 'Opening Stock Quantity'}{' '}
              ({formData.unit})
            </label>
            <input
              id="mat-qty-input"
              type="number"
              min="0"
              step="any"
              disabled={isEdit}
              value={formData.quantity}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, quantity: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-bold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none disabled:opacity-60"
            />
            {errors.quantity && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.quantity}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="mat-cost-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId
                ? `Harga Beli / Satuan (Rp/${formData.unit})`
                : `Purchase Cost (Rp/${formData.unit})`}{' '}
              *
            </label>
            <input
              id="mat-cost-input"
              type="text"
              inputMode="numeric"
              value={formData.costPerUnit ? String(formData.costPerUnit) : ''}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  costPerUnit: parseRupiahInput(e.target.value),
                }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-bold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.costPerUnit && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.costPerUnit}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="mat-min-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Minimum Stok Aman' : 'Safety Minimum Stock'} ({formData.unit})
            </label>
            <input
              id="mat-min-input"
              type="number"
              min="0"
              step="any"
              value={formData.minStock}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, minStock: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-bold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.minStock && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.minStock}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="mat-max-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Target Maksimum Stok' : 'Target Maximum Stock'} ({formData.unit})
            </label>
            <input
              id="mat-max-input"
              type="number"
              min="0"
              step="any"
              value={formData.maxStock}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, maxStock: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-bold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.maxStock && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.maxStock}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="mat-received-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Tanggal Penerimaan' : 'Received Date'}
            </label>
            <input
              id="mat-received-input"
              type="date"
              value={formData.receivedDate}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, receivedDate: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="mat-expiry-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Tanggal Kedaluwarsa (Opsional)' : 'Expiry Date (Optional)'}
            </label>
            <input
              id="mat-expiry-input"
              type="date"
              value={formData.expiryDate}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, expiryDate: e.target.value }))
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {errors.expiryDate && (
              <p className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]">
                {errors.expiryDate}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="mat-location-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Lokasi Penyimpanan' : 'Storage Location'}
            </label>
            <input
              id="mat-location-input"
              type="text"
              value={formData.storageLocation}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, storageLocation: e.target.value }))
              }
              placeholder="Chiller Dapur A1 / Rak Bahan Kering B2"
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="mat-notes-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Catatan & Deskripsi' : 'Notes & Description'}
            </label>
            <textarea
              id="mat-notes-input"
              rows={2}
              value={formData.notes}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, notes: e.target.value }))
              }
              className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2.5 text-xs">
          <span className="font-medium text-[var(--app-text-secondary)]">
            {isId ? 'Estimasi Nilai Aset Stok:' : 'Estimated Asset Value:'}
          </span>
          <span className="text-sm font-extrabold text-[var(--app-primary-accent)] tabular-nums">
            {formatRupiah(totalOpeningAsset, true)}
          </span>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>
              {isEdit
                ? isId
                  ? 'Simpan Perubahan'
                  : 'Save Changes'
                : isId
                  ? 'Simpan ke Inventaris'
                  : 'Save to Inventory'}
            </span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}
