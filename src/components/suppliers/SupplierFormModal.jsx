import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { SUPPLIER_CATEGORIES } from '../../constants/supplierData';
import { validateSupplierForm } from '../../utils/supplierValidation';
import InventoryModalShell from '../inventory/InventoryModalShell';

const FIELD_ID_BY_ERROR_KEY = {
  code: 'sup-code-input',
  name: 'sup-name-input',
  category: 'sup-category-select',
  phone: 'sup-phone-input',
  email: 'sup-email-input',
  npwp: 'sup-npwp-input',
  bankAccountNumber: 'sup-bank-account-input',
  status: 'sup-status-select',
};

export default function SupplierFormModal({
  editingSupplier = null,
  existingSuppliers = [],
  defaultStatus = 'active',
  lockActiveStatus = false,
  zIndexClass = 'z-50',
  onSave,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const isEdit = Boolean(editingSupplier);
  const submitLockRef = useRef(false);
  const errorSummaryRef = useRef(null);

  const [formData, setFormData] = useState(() => ({
    id: editingSupplier?.id || undefined,
    code: editingSupplier?.code || '',
    name: editingSupplier?.name || '',
    category: editingSupplier?.category || 'raw_material',
    contactPerson: editingSupplier?.contactPerson || '',
    phone: editingSupplier?.phone || '',
    email: editingSupplier?.email || '',
    address: editingSupplier?.address || '',
    city: editingSupplier?.city || '',
    province: editingSupplier?.province || '',
    npwp: editingSupplier?.npwp || '',
    bankName: editingSupplier?.bankName || '',
    bankAccountNumber: editingSupplier?.bankAccountNumber || '',
    bankAccountHolder: editingSupplier?.bankAccountHolder || '',
    notes: editingSupplier?.notes || '',
    status: lockActiveStatus
      ? 'active'
      : editingSupplier?.status || defaultStatus || 'active',
  }));

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const errorEntries = Object.entries(errors);

  useEffect(() => {
    if (errorEntries.length > 0 && errorSummaryRef.current) {
      errorSummaryRef.current.focus();
    }
  }, [errorEntries.length]);

  const focusField = (fieldKey) => {
    const targetId = FIELD_ID_BY_ERROR_KEY[fieldKey];
    if (!targetId) return;
    const el = document.getElementById(targetId);
    if (el) {
      el.focus();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const payload = {
      ...formData,
      status: lockActiveStatus ? 'active' : formData.status,
      lang,
    };

    const validation = validateSupplierForm(payload, existingSuppliers, lang);
    if (!validation.isValid) {
      setErrors(validation.errors);
      setSubmitError('');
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
      if (err?.fieldErrors) {
        setErrors(err.fieldErrors);
      }
      setSubmitError(
        err?.message ||
          (isId
            ? 'Gagal menyimpan data supplier.'
            : 'Failed to save supplier data.'),
      );
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const inputBaseClass =
    'h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-sm font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20';

  return (
    <InventoryModalShell
      titleId="supplier-form-modal-title"
      title={
        isEdit
          ? isId
            ? `Edit Data Supplier: ${editingSupplier.name}`
            : `Edit Supplier: ${editingSupplier.name}`
          : isId
            ? 'Tambah Supplier Baru'
            : 'Add New Supplier'
      }
      subtitle={
        isEdit
          ? isId
            ? 'Perbarui profil pemasok. Snapshot transaksi Purchase Order lama tetap dipertahankan.'
            : 'Update supplier profile. Historical Purchase Order snapshots stay preserved.'
          : isId
            ? 'Lengkapi informasi utama pemasok. Data rekening dan NPWP bersifat opsional.'
            : 'Fill in primary supplier details. Bank account and tax ID are optional.'
      }
      maxWidthClass="max-w-2xl"
      zIndexClass={zIndexClass}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {errorEntries.length > 0 && (
          <div
            ref={errorSummaryRef}
            tabIndex={-1}
            role="alert"
            aria-labelledby="supplier-error-summary-title"
            className="rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3.5 text-xs text-[var(--app-danger-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-danger-text)]"
          >
            <p
              id="supplier-error-summary-title"
              className="flex items-center gap-1.5 font-extrabold"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isId
                  ? 'Periksa kembali isian yang belum valid:'
                  : 'Please fix the following validation errors:'}
              </span>
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {errorEntries.map(([key, msg]) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => focusField(key)}
                    className="text-left font-semibold underline hover:opacity-80"
                  >
                    {msg}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Informasi Utama */}
        <fieldset className="space-y-3.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
          <legend className="px-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
            {isId ? 'Informasi Utama' : 'Primary Information'}
          </legend>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sup-code-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Kode Supplier (Otomatis)' : 'Supplier Code (Auto)'}
              </label>
              <input
                id="sup-code-input"
                type="text"
                value={formData.code}
                disabled={isEdit}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    code: e.target.value.toUpperCase(),
                  }))
                }
                placeholder={
                  isId
                    ? 'Otomatis dibuat saat disimpan (SUP-XXXX)'
                    : 'Auto-generated on save (SUP-XXXX)'
                }
                aria-invalid={Boolean(errors.code)}
                aria-describedby={errors.code ? 'sup-code-error' : undefined}
                className={`${inputBaseClass} font-bold uppercase tabular-nums placeholder:font-medium placeholder:normal-case`}
              />
              {errors.code && (
                <p
                  id="sup-code-error"
                  className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]"
                >
                  {errors.code}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sup-category-select"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Kategori Supplier' : 'Supplier Category'}
              </label>
              <select
                id="sup-category-select"
                value={formData.category}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, category: e.target.value }))
                }
                aria-invalid={Boolean(errors.category)}
                className={`${inputBaseClass} font-semibold`}
              >
                {SUPPLIER_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isId ? cat.labelId : cat.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="sup-name-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Nama Supplier / Perusahaan' : 'Supplier Name'} *
              </label>
              <input
                id="sup-name-input"
                type="text"
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder={
                  isId
                    ? 'Contoh: CV Sumber Pangan Sejahtera'
                    : 'e.g. Sumber Pangan Co.'
                }
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'sup-name-error' : undefined}
                className={`${inputBaseClass} font-semibold`}
              />
              {errors.name && (
                <p
                  id="sup-name-error"
                  className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]"
                >
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sup-contact-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Nama Kontak Person' : 'Contact Person'}
              </label>
              <input
                id="sup-contact-input"
                type="text"
                value={formData.contactPerson}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    contactPerson: e.target.value,
                  }))
                }
                placeholder={isId ? 'Nama penanggung jawab' : 'PIC name'}
                className={inputBaseClass}
              />
            </div>

            <div>
              <label
                htmlFor="sup-phone-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Nomor Telepon' : 'Phone Number'}
              </label>
              <input
                id="sup-phone-input"
                type="tel"
                value={formData.phone}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, phone: e.target.value }))
                }
                placeholder="0812-3456-7890"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'sup-phone-error' : undefined}
                className={`${inputBaseClass} tabular-nums`}
              />
              {errors.phone && (
                <p
                  id="sup-phone-error"
                  className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]"
                >
                  {errors.phone}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="sup-email-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                Email
              </label>
              <input
                id="sup-email-input"
                type="email"
                value={formData.email}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, email: e.target.value }))
                }
                placeholder="email@supplier.id"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'sup-email-error' : undefined}
                className={inputBaseClass}
              />
              {errors.email && (
                <p
                  id="sup-email-error"
                  className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]"
                >
                  {errors.email}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="sup-address-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Alamat Lengkap' : 'Full Address'}
              </label>
              <input
                id="sup-address-input"
                type="text"
                value={formData.address}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, address: e.target.value }))
                }
                placeholder={
                  isId ? 'Jalan, nomor, kecamatan...' : 'Street address...'
                }
                className={inputBaseClass}
              />
            </div>

            <div>
              <label
                htmlFor="sup-city-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Kota/Kabupaten' : 'City / Regency'}
              </label>
              <input
                id="sup-city-input"
                type="text"
                value={formData.city}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, city: e.target.value }))
                }
                placeholder={isId ? 'Contoh: Kab. Blora' : 'City'}
                className={inputBaseClass}
              />
            </div>

            <div>
              <label
                htmlFor="sup-province-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Provinsi' : 'Province'}
              </label>
              <input
                id="sup-province-input"
                type="text"
                value={formData.province}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, province: e.target.value }))
                }
                placeholder={isId ? 'Contoh: Jawa Tengah' : 'Province'}
                className={inputBaseClass}
              />
            </div>
          </div>
        </fieldset>

        {/* Informasi Tambahan */}
        <fieldset className="space-y-3.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
          <legend className="px-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
            {isId ? 'Informasi Tambahan (Opsional)' : 'Additional Information (Optional)'}
          </legend>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sup-npwp-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                NPWP
              </label>
              <input
                id="sup-npwp-input"
                type="text"
                value={formData.npwp}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, npwp: e.target.value }))
                }
                placeholder="00.000.000.0-000.000"
                aria-invalid={Boolean(errors.npwp)}
                aria-describedby={errors.npwp ? 'sup-npwp-error' : undefined}
                className={`${inputBaseClass} tabular-nums`}
              />
              {errors.npwp && (
                <p
                  id="sup-npwp-error"
                  className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]"
                >
                  {errors.npwp}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sup-bank-name-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Nama Bank' : 'Bank Name'}
              </label>
              <input
                id="sup-bank-name-input"
                type="text"
                value={formData.bankName}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, bankName: e.target.value }))
                }
                placeholder="BCA / Mandiri / BRI / BNI"
                className={inputBaseClass}
              />
            </div>

            <div>
              <label
                htmlFor="sup-bank-account-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Nomor Rekening' : 'Account Number'}
              </label>
              <input
                id="sup-bank-account-input"
                type="text"
                inputMode="numeric"
                value={formData.bankAccountNumber}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    bankAccountNumber: e.target.value,
                  }))
                }
                placeholder="1234567890"
                aria-invalid={Boolean(errors.bankAccountNumber)}
                aria-describedby={
                  errors.bankAccountNumber ? 'sup-bank-acc-error' : undefined
                }
                className={`${inputBaseClass} tabular-nums`}
              />
              {errors.bankAccountNumber && (
                <p
                  id="sup-bank-acc-error"
                  className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]"
                >
                  {errors.bankAccountNumber}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sup-bank-holder-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Atas Nama Rekening' : 'Account Holder'}
              </label>
              <input
                id="sup-bank-holder-input"
                type="text"
                value={formData.bankAccountHolder}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    bankAccountHolder: e.target.value,
                  }))
                }
                placeholder={isId ? 'Nama pemilik rekening' : 'Account holder name'}
                className={inputBaseClass}
              />
            </div>

            <div>
              <label
                htmlFor="sup-status-select"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Status Supplier' : 'Supplier Status'}
              </label>
              <select
                id="sup-status-select"
                value={formData.status}
                disabled={lockActiveStatus}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, status: e.target.value }))
                }
                className={`${inputBaseClass} font-bold disabled:opacity-60`}
              >
                <option value="active">{isId ? 'Aktif' : 'Active'}</option>
                <option value="inactive">{isId ? 'Nonaktif' : 'Inactive'}</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="sup-notes-input"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Catatan Supplier' : 'Supplier Notes'}
              </label>
              <textarea
                id="sup-notes-input"
                rows={2}
                value={formData.notes}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder={
                  isId
                    ? 'Jadwal pengiriman, syarat mutu, atau syarat pembayaran...'
                    : 'Delivery schedule, quality notes, or payment terms...'
                }
                className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
              />
            </div>
          </div>
        </fieldset>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60"
          >
            {isSubmitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {isEdit
                ? isId
                  ? 'Simpan Perubahan Supplier'
                  : 'Save Supplier Changes'
                : isId
                  ? 'Simpan Supplier'
                  : 'Save Supplier'}
            </span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}
