import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Hash,
  Loader2,
  Mail,
  MapPin,
  Phone,
  QrCode,
  Receipt,
  Search,
  Settings,
  Trash2,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import {
  CUSTOMER_TYPES,
  getCustomerTypeBadgeMeta,
  isValidCustomerEmail,
  matchesCustomerSearch,
  normalizeCustomerEmail,
} from '../../services/customerService';
import { formatRupiah } from '../../utils/currency';
import { formatWibDateTimeDisplay } from '../../utils/transactionValidation';

function ModalBackdrop({ titleId, title, subtitle, onClose, maxWidthClass = 'max-w-md', children }) {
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
        className={`anim-modal-in relative z-10 max-h-[90vh] w-full ${maxWidthClass} overflow-y-auto rounded-3xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-5 shadow-2xl sm:p-6`}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--tx-divider)] pb-3.5">
          <div className="min-w-0">
            <h3
              id={titleId}
              className="text-base font-extrabold text-[var(--tx-text-primary)]"
            >
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--tx-text-secondary)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--tx-text-secondary)] transition-colors hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PosCustomerNoteModal({
  open,
  customerId = null,
  customerName = '',
  customerType = '',
  customerPhone = '',
  customerEmail = '',
  notes = '',
  receiptNumber = '',
  customers = [],
  customerTxCounts = {},
  onCreateCustomer,
  onSave,
  onClose,
  lang = 'ID',
}) {
  if (!open) return null;

  return (
    <PosCustomerNoteForm
      customerId={customerId}
      customerName={customerName}
      customerType={customerType}
      customerPhone={customerPhone}
      customerEmail={customerEmail}
      notes={notes}
      receiptNumber={receiptNumber}
      customers={customers}
      customerTxCounts={customerTxCounts}
      onCreateCustomer={onCreateCustomer}
      onSave={onSave}
      onClose={onClose}
      lang={lang}
    />
  );
}

function PosCustomerNoteForm({
  customerId = null,
  customerName = '',
  customerType = '',
  customerPhone = '',
  customerEmail = '',
  notes = '',
  receiptNumber = '',
  customers = [],
  customerTxCounts = {},
  onCreateCustomer,
  onSave,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [mode, setMode] = useState('select'); // 'select' | 'create'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState(customerId || null);
  const [selectedCustomerName, setSelectedCustomerName] = useState(
    customerName &&
      !/^walk-in\s+guest$/i.test(customerName) &&
      customerName !== 'Pelanggan Umum'
      ? customerName
      : '',
  );
  const [selectedCustomerType, setSelectedCustomerType] = useState(customerType || '');
  const [selectedCustomerPhone, setSelectedCustomerPhone] = useState(customerPhone || '');
  const [selectedCustomerEmail, setSelectedCustomerEmail] = useState(customerEmail || '');

  const [notesVal, setNotesVal] = useState(notes || '');
  const [receiptVal, setReceiptVal] = useState(receiptNumber || '');
  const [notesExpanded, setNotesExpanded] = useState(() =>
    Boolean(String(notes || '').trim() || String(receiptNumber || '').trim()),
  );

  // Quick-add form state
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newType, setNewType] = useState('Reguler');
  const [newAddress, setNewAddress] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [extraExpanded, setExtraExpanded] = useState(false);
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const filteredCustomers = useMemo(() => {
    const activeList = (customers || []).filter((c) => c && c.isActive !== false);
    if (!searchQuery.trim()) return activeList;
    return activeList.filter((cust) => matchesCustomerSearch(cust, searchQuery));
  }, [customers, searchQuery]);

  const handleChooseWalkIn = () => {
    setSelectedCustomerId(null);
    setSelectedCustomerName('');
    setSelectedCustomerType('');
    setSelectedCustomerPhone('');
    setSelectedCustomerEmail('');
  };

  const handleChooseRegisteredCustomer = (cust) => {
    setSelectedCustomerId(cust.id);
    setSelectedCustomerName(cust.name || '');
    setSelectedCustomerType(cust.customerType || 'Reguler');
    setSelectedCustomerPhone(cust.phone || '');
    setSelectedCustomerEmail(cust.email || '');
  };

  const handleSwitchToCreateMode = () => {
    setCreateError('');
    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery && !newName && !newPhone && !newEmail) {
      if (trimmedQuery.includes('@')) {
        setNewEmail(trimmedQuery.toLowerCase());
      } else if (/^[+\d\s()-]{4,}$/.test(trimmedQuery)) {
        setNewPhone(trimmedQuery);
      } else {
        setNewName(trimmedQuery);
      }
    }
    setMode('create');
  };

  const handleSaveNewCustomer = async (e) => {
    e.preventDefault();
    if (isCreating || !onCreateCustomer) return;
    setCreateError('');
    const cleanName = String(newName || '').trim();
    if (!cleanName) {
      setCreateError(isId ? 'Nama lengkap pelanggan wajib diisi.' : 'Customer full name is required.');
      return;
    }

    const normalizedEmail = normalizeCustomerEmail(newEmail);
    if (normalizedEmail && !isValidCustomerEmail(normalizedEmail)) {
      setCreateError(
        isId
          ? 'Format email tidak valid. Contoh: contoh@email.com'
          : 'Invalid email format. Example: name@email.com',
      );
      return;
    }

    setIsCreating(true);
    try {
      const created = await onCreateCustomer({
        name: cleanName,
        phone: String(newPhone || '').trim(),
        email: normalizedEmail,
        customerType: newType,
        address: String(newAddress || '').trim(),
        notes: String(newNotes || '').trim(),
      });
      if (created?.id) {
        setSelectedCustomerId(created.id);
        setSelectedCustomerName(created.name);
        setSelectedCustomerType(created.customerType || 'Reguler');
        setSelectedCustomerPhone(created.phone || '');
        setSelectedCustomerEmail(created.email || '');
        // Otomatis terpilih untuk transaksi berjalan tanpa menutup/mereset keranjang
        onSave({
          customerId: created.id,
          customerName: created.name,
          customerType: created.customerType || 'Reguler',
          customerPhone: created.phone || '',
          customerEmail: created.email || '',
          notes: String(notesVal || '').trim().slice(0, 300),
          receiptNumber: String(receiptVal || '').trim(),
        });
      }
      setNewName('');
      setNewPhone('');
      setNewEmail('');
      setNewType('Reguler');
      setNewAddress('');
      setNewNotes('');
      setSearchQuery('');
      setMode('select');
    } catch (err) {
      setCreateError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyimpan pelanggan baru.',
          context: 'POS Create Customer',
        }),
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleSubmitOrderInfo = (e) => {
    e.preventDefault();
    onSave({
      customerId: selectedCustomerId || null,
      customerName: selectedCustomerId
        ? String(selectedCustomerName || '').trim()
        : '',
      customerType: selectedCustomerId ? selectedCustomerType || 'Reguler' : '',
      customerPhone: selectedCustomerId ? selectedCustomerPhone || '' : '',
      customerEmail: selectedCustomerId ? selectedCustomerEmail || '' : '',
      notes: String(notesVal || '').trim().slice(0, 300),
      receiptNumber: String(receiptVal || '').trim(),
    });
    onClose();
  };

  return (
    <ModalBackdrop
      titleId="pos-customer-modal-title"
      title={isId ? 'Pelanggan' : 'Customer'}
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      {/* Mode Switcher Tabs */}
      <div
        role="tablist"
        aria-label={isId ? 'Mode Pelanggan' : 'Customer Mode'}
        className="mb-3.5 grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'select'}
          onClick={() => setMode('select')}
          className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-all ${
            mode === 'select'
              ? 'bg-[var(--tx-card-bg)] text-[var(--tx-primary-accent)] shadow-sm'
              : 'text-[var(--tx-text-secondary)] hover:text-[var(--tx-text-primary)]'
          }`}
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isId ? 'Pilih' : 'Select'}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'create'}
          onClick={handleSwitchToCreateMode}
          className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-all ${
            mode === 'create'
              ? 'bg-[var(--tx-card-bg)] text-[var(--tx-primary-accent)] shadow-sm'
              : 'text-[var(--tx-text-secondary)] hover:text-[var(--tx-text-primary)]'
          }`}
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isId ? '+ Baru' : '+ New'}</span>
        </button>
      </div>

      {mode === 'create' ? (
        <form onSubmit={handleSaveNewCustomer} className="space-y-3">
          {createError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{createError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="pos-new-customer-name"
              className="mb-1 block text-xs font-bold text-[var(--tx-text-secondary)]"
            >
              {isId ? 'Nama *' : 'Name *'}
            </label>
            <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 focus-within:border-[var(--tx-primary-accent)]">
              <User className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]" aria-hidden="true" />
              <input
                id="pos-new-customer-name"
                type="text"
                required
                maxLength={80}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={isId ? 'Nama pelanggan / toko' : 'Customer / store name'}
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pos-new-customer-phone"
                className="mb-1 block text-xs font-bold text-[var(--tx-text-secondary)]"
              >
                {isId ? 'No. WA' : 'WhatsApp'}
              </label>
              <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 focus-within:border-[var(--tx-primary-accent)]">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]" aria-hidden="true" />
                <input
                  id="pos-new-customer-phone"
                  type="tel"
                  maxLength={24}
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="081234567890"
                  className="w-full min-w-0 bg-transparent text-xs font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pos-new-customer-email"
                className="mb-1 block text-xs font-bold text-[var(--tx-text-secondary)]"
              >
                Email
              </label>
              <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 focus-within:border-[var(--tx-primary-accent)]">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]" aria-hidden="true" />
                <input
                  id="pos-new-customer-email"
                  type="email"
                  maxLength={120}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="contoh@email.com"
                  className="w-full min-w-0 bg-transparent text-xs font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-[var(--tx-text-secondary)]">
              {isId ? 'Tipe' : 'Type'}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {CUSTOMER_TYPES.map((typeOption) => {
                const active = newType === typeOption;
                return (
                  <button
                    key={typeOption}
                    type="button"
                    onClick={() => setNewType(typeOption)}
                    className={`min-h-[36px] rounded-xl border px-3 text-xs font-bold transition-all ${
                      active
                        ? 'border-[var(--tx-primary-accent)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                        : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] text-[var(--tx-text-secondary)] hover:text-[var(--tx-text-primary)]'
                    }`}
                  >
                    {typeOption}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[var(--tx-divider)] pt-2">
            <button
              type="button"
              onClick={() => setExtraExpanded((prev) => !prev)}
              aria-expanded={extraExpanded}
              className="flex w-full items-center justify-between rounded-xl px-1 py-1 text-xs font-bold text-[var(--tx-primary-accent)] hover:opacity-85"
            >
              <span>{isId ? '+ Detail tambahan' : '+ Additional details'}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${extraExpanded ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {extraExpanded && (
              <div className="mt-2.5 space-y-2.5">
                <div>
                  <label
                    htmlFor="pos-new-customer-address"
                    className="mb-1 block text-xs font-bold text-[var(--tx-text-secondary)]"
                  >
                    {isId ? 'Alamat' : 'Address'}
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 focus-within:border-[var(--tx-primary-accent)]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]" aria-hidden="true" />
                    <input
                      id="pos-new-customer-address"
                      type="text"
                      maxLength={160}
                      value={newAddress}
                      onChange={(e) => setNewAddress(e.target.value)}
                      placeholder={isId ? 'Alamat...' : 'Address...'}
                      className="w-full min-w-0 bg-transparent text-xs font-medium text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pos-new-customer-notes"
                    className="mb-1 block text-xs font-bold text-[var(--tx-text-secondary)]"
                  >
                    {isId ? 'Catatan' : 'Notes'}
                  </label>
                  <textarea
                    id="pos-new-customer-notes"
                    rows={2}
                    maxLength={200}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder={isId ? 'Catatan pelanggan...' : 'Customer notes...'}
                    className="w-full resize-none rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] p-2.5 text-xs font-medium text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setMode('select')}
              className="min-h-[40px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-4 py-2 text-xs font-bold text-[var(--tx-text-primary)] hover:bg-[var(--tx-surface-secondary)]"
            >
              {isId ? 'Kembali' : 'Back'}
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[var(--tx-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)] disabled:opacity-60"
            >
              {isCreating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>{isId ? 'Menyimpan...' : 'Saving...'}</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Simpan & Pilih' : 'Save & Select'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmitOrderInfo} className="space-y-3">
          {/* Search & Selector */}
          <div className="space-y-2">
            <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 focus-within:border-[var(--tx-primary-accent)]">
              <Search className="h-4 w-4 shrink-0 text-[var(--tx-text-muted)]" aria-hidden="true" />
              <input
                id="pos-modal-customer-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isId
                    ? 'Cari nama, HP, atau email...'
                    : 'Search name, phone, or email...'
                }
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="text-[var(--tx-text-muted)] hover:text-[var(--tx-text-primary)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Pelanggan Umum quick option (1 clean row) */}
            <button
              type="button"
              onClick={handleChooseWalkIn}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                !selectedCustomerId
                  ? 'border-[var(--tx-primary-accent)] bg-[var(--tx-primary-light)]'
                  : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/50 hover:border-[var(--tx-primary-border)]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-secondary)]">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="truncate text-xs font-extrabold text-[var(--tx-text-primary)]">
                  {isId ? 'Pelanggan Umum' : 'General Customer'}
                </span>
              </div>
              {!selectedCustomerId && (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--tx-primary)] text-white">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
              )}
            </button>

            {/* Registered customer list */}
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {filteredCustomers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--tx-border)] px-3 py-4 text-center">
                  <p className="text-xs font-semibold text-[var(--tx-text-secondary)]">
                    {customers.length === 0
                      ? isId
                        ? 'Belum ada pelanggan terdaftar.'
                        : 'No customers yet.'
                      : isId
                        ? 'Pelanggan tidak ditemukan.'
                        : 'No matching customers.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleSwitchToCreateMode}
                    className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[var(--tx-primary-light)] px-3 py-1.5 text-[11px] font-bold text-[var(--tx-primary-accent)] hover:opacity-90"
                  >
                    <UserPlus className="h-3 w-3" aria-hidden="true" />
                    <span>{isId ? '+ Tambah Baru' : '+ Add New'}</span>
                  </button>
                </div>
              ) : (
                filteredCustomers.map((cust) => {
                  const isSelected = selectedCustomerId === cust.id;
                  const badgeMeta = getCustomerTypeBadgeMeta(cust.customerType, lang);
                  const txCount = Number(customerTxCounts[cust.id] || 0);
                  return (
                    <button
                      key={cust.id}
                      type="button"
                      onClick={() => handleChooseRegisteredCustomer(cust)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? 'border-[var(--tx-primary-accent)] bg-[var(--tx-primary-light)]'
                          : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] hover:border-[var(--tx-primary-border)] hover:bg-[var(--tx-surface-secondary)]/50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-[var(--tx-text-primary)]">
                            {cust.name}
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none ${badgeMeta.posBadgeClass}`}
                          >
                            {badgeMeta.label}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--tx-text-muted)] tabular-nums">
                          {[cust.phone, cust.email].filter(Boolean).join(' • ') ||
                            (isId ? 'Tanpa kontak' : 'No contact')}{' '}
                          • {txCount} {isId ? 'trx' : 'orders'}
                        </p>
                      </div>
                      {isSelected && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--tx-primary)] text-white">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Collapsible Notes & Manual Receipt */}
          <div className="border-t border-[var(--tx-divider)] pt-2.5">
            <button
              type="button"
              onClick={() => setNotesExpanded((prev) => !prev)}
              aria-expanded={notesExpanded}
              className="flex w-full items-center justify-between rounded-xl px-1 py-1 text-xs font-bold text-[var(--tx-primary-accent)] hover:opacity-85"
            >
              <span>{isId ? '+ Tambah Catatan / No. Nota' : '+ Add Notes / Receipt No.'}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${notesExpanded ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {notesExpanded && (
              <div className="mt-2.5 space-y-2.5">
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="pos-modal-notes"
                      className="text-xs font-bold text-[var(--tx-text-secondary)]"
                    >
                      {isId ? 'Catatan' : 'Notes'}
                    </label>
                    <span className="text-[11px] text-[var(--tx-text-muted)] tabular-nums">
                      {notesVal.length}/300
                    </span>
                  </div>
                  <div className="rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] p-2.5 focus-within:border-[var(--tx-primary-accent)]">
                    <textarea
                      id="pos-modal-notes"
                      rows={2}
                      maxLength={300}
                      value={notesVal}
                      onChange={(e) => setNotesVal(e.target.value)}
                      placeholder={isId ? 'Catatan pesanan...' : 'Order notes...'}
                      className="w-full resize-none bg-transparent text-xs font-medium text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pos-modal-receipt-no"
                    className="mb-1 block text-xs font-bold text-[var(--tx-text-secondary)]"
                  >
                    {isId ? 'No. Nota' : 'Receipt No.'}
                  </label>
                  <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 focus-within:border-[var(--tx-primary-accent)]">
                    <Hash className="h-4 w-4 shrink-0 text-[var(--tx-text-muted)]" aria-hidden="true" />
                    <input
                      id="pos-modal-receipt-no"
                      type="text"
                      maxLength={40}
                      value={receiptVal}
                      onChange={(e) => setReceiptVal(e.target.value)}
                      placeholder={isId ? 'Otomatis jika kosong' : 'Auto if empty'}
                      className="w-full min-w-0 bg-transparent text-xs font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-4 py-2 text-xs font-bold text-[var(--tx-text-primary)] hover:bg-[var(--tx-surface-secondary)]"
            >
              {isId ? 'Batal' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-[var(--tx-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)]"
            >
              {isId ? 'Simpan' : 'Save'}
            </button>
          </div>
        </form>
      )}
    </ModalBackdrop>
  );
}

export function PosDraftsModal({
  open,
  drafts = [],
  activeDraftId = null,
  onSelectDraft,
  onDeleteDraft,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [deletingId, setDeletingId] = useState(null);

  if (!open) return null;

  const handleDelete = async (draftId) => {
    setDeletingId(draftId);
    try {
      await onDeleteDraft(draftId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <ModalBackdrop
      titleId="pos-drafts-modal-title"
      title={isId ? 'Draft Pesanan Tersimpan' : 'Saved Order Drafts'}
      subtitle={
        isId
          ? 'Draft tidak memotong stok hingga dilanjutkan dan dibayar.'
          : 'Drafts do not deduct product stock until resumed and paid.'
      }
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      {drafts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/50 px-5 py-10 text-center">
          <Clock className="mb-2.5 h-8 w-8 text-[var(--tx-text-muted)]" aria-hidden="true" />
          <p className="text-xs font-bold text-[var(--tx-text-primary)]">
            {isId ? 'Belum ada draft tersimpan' : 'No saved drafts yet'}
          </p>
          <p className="mt-1 max-w-xs text-[11px] text-[var(--tx-text-secondary)]">
            {isId
              ? 'Gunakan tombol "Tahan Draft" di panel kasir untuk menyimpan pesanan sementara.'
              : 'Use the "Hold Draft" button in the POS panel to save an order for later.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {drafts.map((draft) => {
            const items = Array.isArray(draft.menuItems) ? draft.menuItems : [];
            const itemCount = items.reduce(
              (sum, it) => sum + Math.max(1, Number(it.quantity ?? it.qty) || 1),
              0,
            );
            const isActive = activeDraftId === draft.id;
            const summaryText =
              items.length > 0
                ? items
                    .map(
                      (it) =>
                        `${Math.max(1, Number(it.quantity ?? it.qty) || 1)}x ${it.productName}`,
                    )
                    .join(', ')
                : draft.description || '-';

            return (
              <li
                key={draft.id}
                className={`rounded-2xl border p-3.5 transition-colors ${
                  isActive
                    ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-subtle)]'
                    : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/55'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-[var(--tx-text-primary)]">
                        {draft.customerName?.trim() && !/^walk-in\s+guest$/i.test(draft.customerName.trim())
                          ? draft.customerName.trim()
                          : isId
                            ? 'Pelanggan Umum'
                            : 'General Customer'}
                      </span>
                      <span className="rounded-full border border-[var(--tx-warning-border)] bg-[var(--tx-warning-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--tx-warning-text)]">
                        {itemCount} {isId ? 'item' : 'items'}
                      </span>
                      {isActive && (
                        <span className="rounded-full border border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] px-2 py-0.5 text-[10px] font-bold text-[var(--tx-primary-accent)]">
                          {isId ? 'Sedang dimuat' : 'Loaded'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] font-medium text-[var(--tx-text-secondary)]">
                      {summaryText}
                    </p>
                    <p className="mt-1 text-[10px] text-[var(--tx-text-muted)] tabular-nums">
                      {draft.invoiceNumber || draft.id} •{' '}
                      {formatWibDateTimeDisplay(draft.updatedAt || draft.transactionDate, lang)}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-sm font-extrabold text-[var(--tx-primary-accent)] tabular-nums">
                      {formatRupiah(draft.totalAmount ?? draft.amount, true)}
                    </p>
                    {draft.channel && (
                      <p className="mt-0.5 text-[10px] font-semibold text-[var(--tx-text-muted)]">
                        {draft.channel}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-end gap-2 border-t border-[var(--tx-divider)] pt-2.5">
                  <button
                    type="button"
                    disabled={deletingId === draft.id}
                    onClick={() => handleDelete(draft.id)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--tx-danger-text)] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {deletingId === draft.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{isId ? 'Hapus' : 'Delete'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectDraft(draft);
                      onClose();
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[var(--tx-primary)] px-3.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)]"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? 'Lanjutkan Pesanan' : 'Resume Order'}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </ModalBackdrop>
  );
}

export function PosQrisModal({
  open,
  totalAmount = 0,
  qrisImageUrl = '',
  paymentReference = '',
  onChangeReference,
  isSubmitting = false,
  isOwnerRole = false,
  onOpenQrisSettings,
  onConfirmPaid,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  if (!open) return null;

  return (
    <ModalBackdrop
      titleId="pos-qris-modal-title"
      title={isId ? 'Pembayaran QRIS' : 'QRIS Payment'}
      subtitle={
        isId
          ? 'Minta pelanggan memindai kode QRIS toko sesuai nominal di bawah ini.'
          : 'Ask the customer to scan the store QRIS code for the exact amount below.'
      }
      onClose={isSubmitting ? () => {} : onClose}
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)]/75 p-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--tx-primary-accent)]">
            {isId ? 'TOTAL TAGIHAN QRIS' : 'QRIS AMOUNT DUE'}
          </p>
          <p className="mt-1 text-2xl font-black tracking-tight text-[var(--tx-text-primary)] tabular-nums sm:text-3xl">
            {formatRupiah(totalAmount, true)}
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--tx-border)] bg-white p-4 shadow-2xs">
          {qrisImageUrl ? (
            <img
              src={qrisImageUrl}
              alt={isId ? 'QRIS Toko' : 'Store QRIS'}
              className="max-h-64 w-auto max-w-full rounded-xl object-contain"
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center text-stone-600">
              <div className="mb-2.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-500">
                <QrCode className="h-8 w-8" aria-hidden="true" />
              </div>
              <p className="text-xs font-bold text-stone-800">
                {isId
                  ? 'Gambar QRIS toko belum diunggah'
                  : 'Store QRIS image not uploaded yet'}
              </p>
              <p className="mt-1 max-w-[260px] text-[11px] leading-relaxed text-stone-500">
                {isId
                  ? 'Anda tetap dapat menerima pembayaran QRIS menggunakan QRIS fisik di meja kasir, atau unggah gambar QRIS di Pengaturan Toko.'
                  : 'You can still accept QRIS with your counter standee, or upload a QRIS image in Store Settings.'}
              </p>
              {isOwnerRole && onOpenQrisSettings && (
                <button
                  type="button"
                  onClick={onOpenQrisSettings}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-stone-50 px-3 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isId ? 'Unggah QRIS di Pengaturan Toko' : 'Upload QRIS in Store Settings'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="pos-qris-ref-input"
            className="mb-1 block text-xs font-bold text-[var(--tx-text-secondary)]"
          >
            {isId ? 'No. Referensi / RRN QRIS (Opsional)' : 'QRIS Reference / RRN (Optional)'}
          </label>
          <input
            id="pos-qris-ref-input"
            type="text"
            maxLength={64}
            value={paymentReference}
            onChange={(e) => onChangeReference(e.target.value)}
            placeholder="QRIS-..."
            className="h-10 w-full rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 text-xs font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
          />
        </div>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-4 py-2 text-xs font-bold text-[var(--tx-text-primary)] hover:bg-[var(--tx-surface-secondary)] disabled:opacity-50"
          >
            {isId ? 'Kembali' : 'Back'}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirmPaid}
            className="btn-press inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--app-success-solid)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-success-solid-hover)] disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{isId ? 'Memproses...' : 'Processing...'}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <Receipt className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isId
                    ? 'Pembayaran Diterima & Cetak Struk'
                    : 'Payment Received & Print Receipt'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}

export function PosCancelOrderModal({
  open,
  onConfirm,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  if (!open) return null;

  return (
    <ModalBackdrop
      titleId="pos-cancel-order-title"
      title={isId ? 'Kosongkan Keranjang Pesanan?' : 'Clear Order Cart?'}
      onClose={onClose}
      maxWidthClass="max-w-sm"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--tx-warning-border)] bg-[var(--tx-warning-bg)] p-3 text-xs text-[var(--tx-warning-text)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="leading-relaxed">
            {isId
              ? 'Seluruh item di keranjang dan isian pesanan saat ini akan dihapus. Jika ingin melanjutkan nanti, gunakan tombol Tahan Draft.'
              : 'All current cart items and order inputs will be cleared. Use Hold Draft if you want to resume later.'}
          </p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-4 py-2 text-xs font-bold text-[var(--tx-text-primary)] hover:bg-[var(--tx-surface-secondary)]"
          >
            {isId ? 'Kembali' : 'Keep Order'}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="min-h-[40px] rounded-xl bg-[var(--app-danger-solid)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-danger-solid-hover)]"
          >
            {isId ? 'Ya, Kosongkan' : 'Yes, Clear Cart'}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}
