import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Receipt,
  ShoppingBag,
  Trash2,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import {
  CUSTOMER_TYPES,
  formatWhatsAppUrl,
  getCustomerTypeBadgeMeta,
  isValidCustomerEmail,
  normalizeCustomerEmail,
} from '../../services/customerService';
import { formatRupiah } from '../../utils/currency';
import {
  formatWibDateOnly,
  formatWibDateTimeDisplay,
} from '../../utils/transactionValidation';

function CustomerModalBackdrop({
  titleId,
  title,
  subtitle,
  onClose,
  maxWidthClass = 'max-w-lg',
  children,
}) {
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
        className="anim-backdrop-in fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`anim-modal-in relative z-10 max-h-[90vh] w-full ${maxWidthClass} overflow-y-auto rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6`}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--app-divider)] pb-3.5">
          <div className="min-w-0">
            <h3
              id={titleId}
              className="text-base font-extrabold text-[var(--app-text-primary)]"
            >
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function CustomerFormModal({
  open,
  customer = null,
  onSubmit,
  onClose,
  lang = 'ID',
}) {
  if (!open) return null;
  return (
    <CustomerFormInner
      key={customer?.id || 'create'}
      customer={customer}
      onSubmit={onSubmit}
      onClose={onClose}
      lang={lang}
    />
  );
}

function CustomerFormInner({ customer, onSubmit, onClose, lang = 'ID' }) {
  const isId = lang === 'ID';
  const isEdit = Boolean(customer?.id);

  const [name, setName] = useState(customer?.name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [customerType, setCustomerType] = useState(
    customer?.customerType || 'Reguler',
  );
  const [address, setAddress] = useState(customer?.address || '');
  const [notes, setNotes] = useState(customer?.notes || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    const cleanName = String(name || '').trim();
    if (!cleanName) {
      setErrorMsg(
        isId ? 'Nama lengkap pelanggan wajib diisi.' : 'Customer name is required.',
      );
      return;
    }

    const cleanEmail = normalizeCustomerEmail(email);
    if (cleanEmail && !isValidCustomerEmail(cleanEmail)) {
      setErrorMsg(
        isId
          ? 'Format email tidak valid. Contoh: contoh@email.com'
          : 'Invalid email format. Example: name@email.com',
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        name: cleanName,
        phone: String(phone || '').trim(),
        email: cleanEmail,
        customerType,
        address: String(address || '').trim(),
        notes: String(notes || '').trim(),
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        translateErrorMessage(err, {
          fallback: 'Gagal menyimpan data pelanggan.',
          context: 'Customer Save',
        }),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CustomerModalBackdrop
      titleId="customer-form-modal-title"
      title={
        isEdit
          ? isId
            ? 'Edit Pelanggan'
            : 'Edit Customer'
          : isId
            ? 'Tambah Pelanggan'
            : 'Add Customer'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="cust-form-name"
            className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Nama *' : 'Name *'}
          </label>
          <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 focus-within:border-[var(--app-primary-accent)]">
            <User className="h-4 w-4 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
            <input
              id="cust-form-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isId ? 'Nama pelanggan / toko' : 'Customer / store name'}
              className="w-full min-w-0 bg-transparent text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="cust-form-phone"
              className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'No. WA' : 'WhatsApp'}
            </label>
            <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 focus-within:border-[var(--app-primary-accent)]">
              <Phone className="h-4 w-4 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
              <input
                id="cust-form-phone"
                type="tel"
                maxLength={24}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="081234567890"
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="cust-form-email"
              className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
            >
              Email
            </label>
            <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 focus-within:border-[var(--app-primary-accent)]">
              <Mail className="h-4 w-4 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
              <input
                id="cust-form-email"
                type="email"
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contoh@email.com"
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Tipe' : 'Type'}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {CUSTOMER_TYPES.map((typeOption) => {
              const active = customerType === typeOption;
              return (
                <button
                  key={typeOption}
                  type="button"
                  onClick={() => setCustomerType(typeOption)}
                  className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold transition-all ${
                    active
                      ? 'border-[var(--app-primary-accent)] bg-[var(--app-primary-subtle)] text-[var(--app-primary-accent)]'
                      : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  {typeOption}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="cust-form-address"
            className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Alamat' : 'Address'}
          </label>
          <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 focus-within:border-[var(--app-primary-accent)]">
            <MapPin className="h-4 w-4 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
            <input
              id="cust-form-address"
              type="text"
              maxLength={160}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={isId ? 'Alamat...' : 'Address...'}
              className="w-full min-w-0 bg-transparent text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label
              htmlFor="cust-form-notes"
              className="text-xs font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'Catatan' : 'Notes'}
            </label>
            <span className="text-[11px] text-[var(--app-text-muted)] tabular-nums">
              {notes.length}/200
            </span>
          </div>
          <textarea
            id="cust-form-notes"
            rows={2}
            maxLength={200}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={isId ? 'Catatan pelanggan...' : 'Customer notes...'}
            className="w-full resize-none rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-2.5 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          />
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary-accent)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>{isId ? 'Menyimpan...' : 'Saving...'}</span>
              </>
            ) : (
              <>
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isEdit
                    ? isId
                      ? 'Simpan Perubahan'
                      : 'Save Changes'
                    : isId
                      ? 'Simpan Pelanggan'
                      : 'Save Customer'}
                </span>
              </>
            )}
          </button>
        </div>
      </form>
    </CustomerModalBackdrop>
  );
}

export function CustomerDeleteModal({
  open,
  customer,
  onConfirm,
  onClose,
  lang = 'ID',
}) {
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const isId = lang === 'ID';

  if (!open || !customer) return null;

  const handleConfirmDelete = async () => {
    if (deleting) return;
    setErrorMsg('');
    setDeleting(true);
    try {
      await onConfirm(customer.id);
      onClose();
    } catch (err) {
      setErrorMsg(
        translateErrorMessage(err, {
          fallback: 'Gagal menghapus pelanggan.',
          context: 'Customer Delete',
        }),
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <CustomerModalBackdrop
      titleId="customer-delete-modal-title"
      title={isId ? 'Hapus Data Pelanggan?' : 'Delete Customer Record?'}
      subtitle={
        isId
          ? 'Tindakan ini akan menghapus profil pelanggan dari daftar aktif.'
          : 'This action removes the customer profile from your directory.'
      }
      maxWidthClass="max-w-md"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3.5">
          <Trash2
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--app-danger-text)]"
            aria-hidden="true"
          />
          <div className="space-y-1 text-xs">
            <p className="font-extrabold text-[var(--app-text-primary)]">
              {customer.name}
              {customer.phone ? ` (${customer.phone})` : ''}
            </p>
            <p className="leading-relaxed text-[var(--app-text-secondary)]">
              {isId
                ? 'Riwayat transaksi lama beserta nama pembeli pada struk terdahulu tetap tersimpan aman di pembukuan dan laporan keuangan.'
                : 'Historical transactions and buyer names on existing receipts will remain safely preserved in records and reports.'}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirmDelete}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            {deleting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>{isId ? 'Menghapus...' : 'Deleting...'}</span>
              </>
            ) : (
              <span>{isId ? 'Ya, Hapus Pelanggan' : 'Yes, Delete Customer'}</span>
            )}
          </button>
        </div>
      </div>
    </CustomerModalBackdrop>
  );
}

export function CustomerDetailModal({
  open,
  customer,
  stats,
  onSelectTransactionReceipt,
  onEdit,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  if (!open || !customer) return null;

  const badgeMeta = getCustomerTypeBadgeMeta(customer.customerType, lang);
  const waUrl = formatWhatsAppUrl(customer.phone);
  const txList = Array.isArray(stats?.transactions) ? stats.transactions : [];
  const totalSpend = Number(stats?.totalSpend || 0);
  const completedCount = Number(stats?.completedCount || 0);
  const avgBasket = Number(stats?.averageBasket || 0);

  return (
    <CustomerModalBackdrop
      titleId="customer-detail-modal-title"
      title={customer.name}
      subtitle={
        isId
          ? `Terdaftar sejak ${formatWibDateOnly(customer.createdAt, lang)}`
          : `Joined ${formatWibDateOnly(customer.createdAt, lang)}`
      }
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Profile Header Card */}
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/55 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-bold ${badgeMeta.badgeClass}`}
                >
                  {badgeMeta.label}
                </span>
                {customer.phone ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-text-primary)] tabular-nums">
                    <Phone className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                    <span>{customer.phone}</span>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                      >
                        <span>WhatsApp</span>
                        <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-[var(--app-text-muted)]">
                    {isId ? 'Belum ada nomor HP' : 'No phone recorded'}
                  </span>
                )}
              </div>

              {customer.email && (
                <div className="flex items-center gap-1.5 text-xs text-[var(--app-text-secondary)]">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
                  <a
                    href={`mailto:${customer.email}`}
                    className="font-semibold text-[var(--app-text-primary)] hover:text-[var(--app-primary-accent)] hover:underline"
                  >
                    {customer.email}
                  </a>
                </div>
              )}

              {customer.address && (
                <p className="flex items-start gap-1.5 text-xs text-[var(--app-text-secondary)]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
                  <span>{customer.address}</span>
                </p>
              )}
              {customer.notes && (
                <p className="flex items-start gap-1.5 text-xs text-[var(--app-text-secondary)]">
                  <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
                  <span>{customer.notes}</span>
                </p>
              )}
            </div>

            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(customer);
                }}
                className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)]"
              >
                {isId ? 'Edit Profil' : 'Edit Profile'}
              </button>
            )}
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5">
            <p className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Total Belanja' : 'Total Spend'}
            </p>
            <p className="mt-1 text-base font-extrabold text-[var(--app-primary-accent)] tabular-nums">
              {formatRupiah(totalSpend, true)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5">
            <p className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Jumlah Pesanan' : 'Total Orders'}
            </p>
            <p className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {completedCount} {isId ? 'pesanan' : 'orders'}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5">
            <p className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Rata-rata Belanja' : 'Avg. Spend'}
            </p>
            <p className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(avgBasket, true)}
            </p>
          </div>
        </div>

        {/* Customer Transaction History */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
              <ShoppingBag className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
              <span>
                {isId
                  ? `Riwayat Transaksi Pelanggan (${txList.length})`
                  : `Customer Order History (${txList.length})`}
              </span>
            </h4>
          </div>

          {txList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--app-border)] px-4 py-7 text-center">
              <p className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId
                  ? 'Pelanggan ini belum memiliki transaksi selesai.'
                  : 'This customer has no completed transactions yet.'}
              </p>
            </div>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {txList.map((trx) => {
                const invoiceCode =
                  trx.invoiceNumber || trx.transactionCode || trx.receiptNumber || trx.id;
                return (
                  <button
                    key={trx.id}
                    type="button"
                    onClick={() => onSelectTransactionReceipt(trx)}
                    className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-surface-secondary)]/50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-[var(--app-primary-accent)]">
                          {invoiceCode}
                        </span>
                        <span className="text-[11px] text-[var(--app-text-muted)]">•</span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          {formatWibDateTimeDisplay(trx.transactionDate || trx.createdAt, lang)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-bold text-[var(--app-text-primary)]">
                        {trx.description}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                        {trx.paymentLabel || trx.paymentMethod}
                        {trx.channel ? ` • ${trx.channel}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                        {formatRupiah(trx.totalAmount ?? trx.amount, true)}
                      </span>
                      <span className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 text-[11px] font-bold text-[var(--app-text-secondary)] group-hover:border-[var(--app-primary-border)] group-hover:text-[var(--app-primary-accent)]">
                        <Receipt className="h-3 w-3" aria-hidden="true" />
                        <span>{isId ? 'Struk' : 'Receipt'}</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </CustomerModalBackdrop>
  );
}
