import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
  Receipt,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import {
  formatWhatsAppUrl,
  isValidCustomerEmail,
  normalizeCustomerEmail,
} from '../../services/sellerService';
import { formatRupiah } from '../../utils/currency';
import {
  formatWibDateOnly,
  formatWibDateTimeDisplay,
} from '../../utils/transactionValidation';

function SellerModalBackdrop({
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

export function SellerFormModal({
  open,
  seller = null,
  onSubmit,
  onClose,
  lang = 'ID',
}) {
  if (!open) return null;
  return (
    <SellerFormInner
      key={seller?.id || 'new-seller'}
      seller={seller}
      onSubmit={onSubmit}
      onClose={onClose}
      lang={lang}
    />
  );
}

function SellerFormInner({ seller, onSubmit, onClose, lang }) {
  const isId = lang === 'ID';
  const isEdit = Boolean(seller?.id);

  const [name, setName] = useState(seller?.name || '');
  const [phone, setPhone] = useState(seller?.phone || '');
  const [email, setEmail] = useState(seller?.email || '');
  const [address, setAddress] = useState(seller?.address || '');
  const [notes, setNotes] = useState(seller?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = normalizeCustomerEmail(email);

    if (!cleanName) {
      setError(isId ? 'Nama seller wajib diisi.' : 'Seller name is required.');
      return;
    }
    if (cleanPhone && cleanPhone.replace(/\D+/g, '').length < 8) {
      setError(
        isId
          ? 'Nomor WA minimal 8 digit.'
          : 'WhatsApp number must be at least 8 digits.',
      );
      return;
    }
    if (cleanEmail && !isValidCustomerEmail(cleanEmail)) {
      setError(
        isId
          ? 'Format email tidak valid. Contoh: seller@email.com'
          : 'Invalid email format. Example: seller@email.com',
      );
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSubmit({
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        address: address.trim(),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyimpan data seller.',
          context: 'Seller Save',
        }),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SellerModalBackdrop
      titleId="seller-form-modal-title"
      title={
        isEdit
          ? isId
            ? 'Edit Seller'
            : 'Edit Seller'
          : isId
            ? 'Tambah Seller'
            : 'Add Seller'
      }
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label
            htmlFor="seller-form-name"
            className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Nama Seller *' : 'Seller Name *'}
          </label>
          <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 focus-within:border-[var(--app-primary-accent)]">
            <Truck className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
            <input
              id="seller-form-name"
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isId ? 'Contoh: Toko Tepung Maju' : 'e.g. Fresh Dairy Supplier'}
              className="w-full min-w-0 bg-transparent text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none"
              autoFocus
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="seller-form-phone"
              className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'No. WA' : 'WhatsApp'}
            </label>
            <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 focus-within:border-[var(--app-primary-accent)]">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
              <input
                id="seller-form-phone"
                type="tel"
                maxLength={24}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="081234567890"
                className="w-full min-w-0 bg-transparent text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="seller-form-email"
              className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
            >
              Email
            </label>
            <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 focus-within:border-[var(--app-primary-accent)]">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
              <input
                id="seller-form-email"
                type="email"
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seller@email.com"
                className="w-full min-w-0 bg-transparent text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="seller-form-address"
            className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Alamat' : 'Address'}
          </label>
          <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 focus-within:border-[var(--app-primary-accent)]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
            <input
              id="seller-form-address"
              type="text"
              maxLength={160}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={isId ? 'Alamat toko / gudang...' : 'Supplier address...'}
              className="w-full min-w-0 bg-transparent text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="seller-form-notes"
            className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Catatan' : 'Notes'}
          </label>
          <textarea
            id="seller-form-notes"
            rows={2}
            maxLength={250}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              isId ? 'Barang yang disuplai (tepung, kemasan, dll)...' : 'Supplied items or notes...'
            }
            className="w-full resize-none rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-[var(--app-danger-text)]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-[var(--app-divider)] pt-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-h-[40px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-soft)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{isId ? 'Simpan' : 'Save'}</span>
          </button>
        </div>
      </form>
    </SellerModalBackdrop>
  );
}

export function SellerDetailModal({
  seller,
  stat,
  canDownloadReport = true,
  onDownloadSellerReport,
  onEdit,
  onOpenReceipt,
  onClose,
  lang = 'ID',
}) {
  const [downloadingFmt, setDownloadingFmt] = useState(null);

  if (!seller) return null;
  const isId = lang === 'ID';
  const waUrl = formatWhatsAppUrl(seller.phone);
  const trxList = stat?.transactions || [];
  const totalSpend = stat?.totalSpend || 0;
  const completedCount = stat?.completedCount || 0;

  const handleDownload = async (format) => {
    if (!onDownloadSellerReport || downloadingFmt) return;
    setDownloadingFmt(format);
    try {
      await onDownloadSellerReport(seller, format, trxList);
    } finally {
      setDownloadingFmt(null);
    }
  };

  return (
    <SellerModalBackdrop
      titleId="seller-detail-modal-title"
      title={seller.name}
      subtitle={
        seller.phone
          ? seller.phone
          : isId
            ? 'Seller terdaftar'
            : 'Registered seller'
      }
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {isId ? 'Total Pengeluaran' : 'Total Expenses'}
            </p>
            <p className="mt-1 text-lg font-extrabold text-[var(--app-danger-text)] tabular-nums">
              {formatRupiah(totalSpend)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {isId ? 'Jumlah Transaksi' : 'Transactions'}
            </p>
            <p className="mt-1 text-lg font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {completedCount}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
              {isId ? 'Info Seller' : 'Seller Info'}
            </p>
            <button
              type="button"
              onClick={() => onEdit(seller)}
              className="text-xs font-bold text-[var(--app-primary-accent)] hover:underline"
            >
              {isId ? 'Edit' : 'Edit'}
            </button>
          </div>
          <div className="space-y-1.5 text-xs text-[var(--app-text-primary)]">
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
              <span>{seller.phone || '-'}</span>
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--app-success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-success-text)] hover:underline"
                >
                  <span>WhatsApp</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
              {seller.email ? (
                <a
                  href={`mailto:${seller.email}`}
                  className="text-[var(--app-primary-accent)] hover:underline"
                >
                  {seller.email}
                </a>
              ) : (
                <span>-</span>
              )}
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
              <span>{seller.address || '-'}</span>
            </div>
            {seller.notes && (
              <div className="flex items-start gap-2">
                <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span className="text-[var(--app-text-secondary)]">{seller.notes}</span>
              </div>
            )}
          </div>
        </div>

        {/* Unduh Laporan Seller Ini */}
        {canDownloadReport && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2.5">
            <span className="text-xs font-bold text-[var(--app-text-primary)]">
              {isId ? 'Unduh Laporan Seller Ini' : 'Download Seller Report'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={trxList.length === 0 || Boolean(downloadingFmt)}
                onClick={() => void handleDownload('pdf')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3 text-[11px] font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-45"
              >
                {downloadingFmt === 'pdf' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={trxList.length === 0 || Boolean(downloadingFmt)}
                onClick={() => void handleDownload('xlsx')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-[11px] font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] disabled:opacity-45"
              >
                {downloadingFmt === 'xlsx' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--app-success-text)]" aria-hidden="true" />
                )}
                <span>Excel</span>
              </button>
              <button
                type="button"
                disabled={trxList.length === 0 || Boolean(downloadingFmt)}
                onClick={() => void handleDownload('csv')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-[11px] font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] disabled:opacity-45"
              >
                {downloadingFmt === 'csv' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-3.5 w-3.5 text-[var(--app-text-secondary)]" aria-hidden="true" />
                )}
                <span>CSV</span>
              </button>
            </div>
          </div>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
              {isId ? 'Riwayat Pengeluaran' : 'Expense History'} ({trxList.length})
            </p>
            {stat?.lastTransactionAt && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--app-text-muted)]">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {isId ? 'Terakhir:' : 'Last:'}{' '}
                {formatWibDateOnly(stat.lastTransactionAt, lang)}
              </span>
            )}
          </div>

          {trxList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] py-8 text-center">
              <Receipt
                className="mx-auto mb-2 h-6 w-6 text-[var(--app-text-muted)]"
                aria-hidden="true"
              />
              <p className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId
                  ? 'Belum ada pengeluaran tercatat untuk seller ini.'
                  : 'No expenses recorded for this seller yet.'}
              </p>
            </div>
          ) : (
            <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
              {trxList.map((trx) => {
                const docNo =
                  trx.invoiceNumber ||
                  trx.transactionCode ||
                  trx.receiptNumber ||
                  trx.id;
                return (
                  <button
                    key={trx.id}
                    type="button"
                    onClick={() => onOpenReceipt(trx)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-surface-secondary)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[var(--app-text-primary)]">
                        {docNo}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[var(--app-text-secondary)]">
                        {formatWibDateTimeDisplay(
                          trx.transactionDate || trx.createdAt,
                          lang,
                        )}{' '}
                        • {trx.paymentMethod || 'Tunai'}
                        {trx.notes || trx.description
                          ? ` • ${trx.notes || trx.description}`
                          : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-extrabold text-[var(--app-danger-text)] tabular-nums">
                        -{formatRupiah(trx.totalAmount ?? trx.amount)}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--app-primary-accent)]">
                        <FileText className="h-3 w-3" aria-hidden="true" />
                        {isId ? 'Lihat Nota' : 'Receipt'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </SellerModalBackdrop>
  );
}

export function SellerDeleteModal({
  seller,
  onConfirm,
  onClose,
  lang = 'ID',
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  if (!seller) return null;
  const isId = lang === 'ID';

  const handleConfirm = async () => {
    if (deleting) return;
    setDeleting(true);
    setError('');
    try {
      await onConfirm(seller.id);
      onClose();
    } catch (err) {
      setError(
        translateErrorMessage(err, {
          fallback: 'Gagal menghapus seller.',
          context: 'Seller Delete',
        }),
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SellerModalBackdrop
      titleId="seller-delete-modal-title"
      title={isId ? 'Hapus Seller?' : 'Delete Seller?'}
      onClose={onClose}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3.5 text-xs text-[var(--app-danger-text)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="leading-relaxed">
            {isId
              ? `Hapus "${seller.name}" dari daftar seller? Riwayat transaksi lama tetap aman tersimpan di pembukuan.`
              : `Delete "${seller.name}" from sellers? Historical transactions remain safely saved.`}
          </p>
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-[var(--app-danger-text)]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="min-h-[40px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={deleting}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-danger-solid)] px-4 text-xs font-bold text-white hover:bg-[var(--app-danger-solid-hover)] disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isId ? 'Hapus' : 'Delete'}</span>
          </button>
        </div>
      </div>
    </SellerModalBackdrop>
  );
}
