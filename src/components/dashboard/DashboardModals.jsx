import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Receipt,
  X,
} from 'lucide-react';
import { formatRupiah } from '../../services/dashboardService';
import { ProductThumbnail } from './CulinaryIcons';

function ModalShell({ titleId, title, subtitle, onClose, children }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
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
      <div className="anim-modal-in relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--app-divider)] pb-3.5">
          <div className="min-w-0">
            <h3
              id={titleId}
              className="text-base font-extrabold text-[var(--app-text-primary)] sm:text-lg"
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
            aria-label="Tutup modal"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

export function TransactionDetailModal({
  lang,
  copy,
  transaction,
  onUpdateStatus,
  onOpenReceipt,
  onClose,
}) {
  if (!transaction) return null;

  return (
    <ModalShell
      titleId="trx-detail-title"
      title={
        lang === 'ID'
          ? `Detail Struk ${transaction.id}`
          : `Receipt Detail ${transaction.id}`
      }
      subtitle={`${transaction.time} • ${transaction.channel}`}
      onClose={onClose}
    >
      <div className="mb-4 flex items-center gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
        <ProductThumbnail
          name={transaction.product?.name || transaction.menu}
          tone={transaction.type === 'expense' ? 'expense' : 'income'}
          product={transaction.product || null}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-[var(--app-text-primary)]">
            {transaction.menu}
          </p>
          <p className="text-xs text-[var(--app-text-secondary)]">
            {transaction.customer}
          </p>
        </div>
        <p
          className={`shrink-0 text-sm font-extrabold tabular-nums ${
            transaction.type === 'expense'
              ? 'text-[var(--app-danger-text)]'
              : 'text-[var(--app-primary-accent)]'
          }`}
        >
          {transaction.type === 'expense' ? '-' : ''}
          {formatRupiah(transaction.amount)}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--app-border)] p-3.5 text-xs">
        <div>
          <dt className="text-[var(--app-text-secondary)]">
            {lang === 'ID' ? 'Kasir Bertugas' : 'Cashier'}
          </dt>
          <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)]">
            {transaction.cashier}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--app-text-secondary)]">
            {lang === 'ID' ? 'Metode Pembayaran' : 'Payment Method'}
          </dt>
          <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)]">
            {transaction.paymentMethod}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--app-text-secondary)]">
            {lang === 'ID' ? 'Kanal Pesanan' : 'Order Channel'}
          </dt>
          <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)]">
            {transaction.channel}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--app-text-secondary)]">
            {lang === 'ID' ? 'Status Pembukuan' : 'Status'}
          </dt>
          <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
            {copy.statusLabels[transaction.status]}
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {transaction.status !== 'completed' && (
            <button
              type="button"
              onClick={() => onUpdateStatus(transaction.id, 'completed')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-success-solid)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--app-success-solid-hover)]"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {lang === 'ID' ? 'Konfirmasi Lunas' : 'Mark as Paid'}
              </span>
            </button>
          )}
          {transaction.status === 'pending' && (
            <button
              type="button"
              onClick={() => onUpdateStatus(transaction.id, 'cancelled')}
              className="min-h-[42px] rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--app-danger-text)] transition-colors hover:opacity-90"
            >
              {lang === 'ID' ? 'Batalkan' : 'Cancel Order'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenReceipt && (
            <button
              type="button"
              onClick={() => onOpenReceipt(transaction)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3.5 py-2 text-xs font-bold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-light-hover)]"
            >
              <Receipt className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'ID' ? 'Nota Transaksi' : 'View Receipt'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
          >
            {lang === 'ID' ? 'Tutup' : 'Close'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function RecordSaleModal({
  lang,
  menus,
  defaultCashierName = 'Kasir Toko',
  onAddSale,
  onClose,
}) {
  const safeMenus = Array.isArray(menus) ? menus : [];
  const [menuId, setMenuId] = useState(safeMenus[0]?.id || 'menu-1');
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [channel, setChannel] = useState('Toko Fisik');
  const [paymentMethod, setPaymentMethod] = useState('Tunai');
  const [cashierName, setCashierName] = useState(defaultCashierName);
  const [errorMsg, setErrorMsg] = useState('');

  const selectedMenu = safeMenus.find((item) => item.id === menuId) || safeMenus[0];
  const estimatedTotal = (selectedMenu?.price || 18500) * Math.max(1, quantity);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!customerName.trim()) {
      setErrorMsg(
        lang === 'ID'
          ? 'Mohon isi nama pelanggan atau catatan singkat.'
          : 'Please enter a customer name.',
      );
      return;
    }

    onAddSale({
      menu: `Penjualan ${quantity} pcs ${selectedMenu.name}`,
      customer: `${customerName.trim()} (${channel})`,
      amount: estimatedTotal,
      quantity,
      unitPrice: selectedMenu?.price || 18500,
      paymentMethod,
      cashier: cashierName,
      channel,
      product: selectedMenu.catalogProduct || selectedMenu,
    });
    onClose();
  };

  return (
    <ModalShell
      titleId="record-sale-title"
      title={
        lang === 'ID'
          ? 'Catat Transaksi Kasir Baru'
          : 'Record New Cashier Sale'
      }
      subtitle={
        lang === 'ID'
          ? 'Entri baru langsung tercatat pada daftar Transaksi Kasir Terbaru.'
          : 'New entries immediately appear in Recent Cashier Transactions.'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="pos-menu-select"
            className="mb-1.5 block text-xs font-semibold text-[var(--app-text-primary)]"
          >
            {lang === 'ID' ? 'Pilih Menu / Paket' : 'Select Menu / Package'}
          </label>
          <select
            id="pos-menu-select"
            value={menuId}
            onChange={(e) => setMenuId(e.target.value)}
            className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          >
            {menus.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({formatRupiah(item.price)})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="pos-customer-input"
              className="mb-1.5 block text-xs font-semibold text-[var(--app-text-primary)]"
            >
              {lang === 'ID'
                ? 'Pelanggan / Meja'
                : 'Customer / Table'}
            </label>
            <input
              id="pos-customer-input"
              type="text"
              value={customerName}
              onChange={(e) => {
                setCustomerName(e.target.value);
                setErrorMsg('');
              }}
              placeholder={lang === 'ID' ? 'Misal: Meja 05 / Raka' : 'e.g. Table 05 / Raka'}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="pos-qty-input"
              className="mb-1.5 block text-xs font-semibold text-[var(--app-text-primary)]"
            >
              {lang === 'ID' ? 'Jumlah Porsi' : 'Quantity'}
            </label>
            <input
              id="pos-qty-input"
              type="number"
              min={1}
              max={50}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm text-[var(--app-text-primary)] tabular-nums focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="pos-channel-select"
              className="mb-1.5 block text-xs font-semibold text-[var(--app-text-primary)]"
            >
              {lang === 'ID' ? 'Kanal' : 'Channel'}
            </label>
            <select
              id="pos-channel-select"
              value={channel}
              onChange={(e) => {
                const nextCh = e.target.value;
                setChannel(nextCh);
                if (nextCh === 'WhatsApp') setPaymentMethod('Transfer BCA');
                else setPaymentMethod('Tunai');
              }}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-medium text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="Toko Fisik">Toko Fisik</option>
              <option value="WhatsApp">WhatsApp</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pos-payment-select"
              className="mb-1.5 block text-xs font-semibold text-[var(--app-text-primary)]"
            >
              {lang === 'ID' ? 'Pembayaran' : 'Payment'}
            </label>
            <select
              id="pos-payment-select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-medium text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="QRIS">QRIS</option>
              <option value="Tunai">Tunai (Laci Kasir)</option>
              <option value="Transfer BCA">Transfer Bank BCA</option>
              <option value="Transfer Mandiri">Transfer Bank Mandiri</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pos-cashier-input"
              className="mb-1.5 block text-xs font-semibold text-[var(--app-text-primary)]"
            >
              {lang === 'ID' ? 'Kasir Pencatat' : 'Cashier'}
            </label>
            <input
              id="pos-cashier-input"
              type="text"
              value={cashierName}
              onChange={(e) => setCashierName(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-medium text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs font-semibold text-[var(--app-danger-text)]">
            {errorMsg}
          </p>
        )}

        <div className="flex items-center justify-between rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-4 py-3">
          <span className="text-xs font-semibold text-[var(--app-text-primary)]">
            {lang === 'ID' ? 'Total Tagihan Struk' : 'Total Receipt Amount'}
          </span>
          <span className="text-base font-extrabold text-[var(--app-primary-accent)] tabular-nums">
            {formatRupiah(estimatedTotal)}
          </span>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
          >
            {lang === 'ID' ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
          >
            <Receipt className="h-4 w-4" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Simpan Transaksi' : 'Save Sale'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
