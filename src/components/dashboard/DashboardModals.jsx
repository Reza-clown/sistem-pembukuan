import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Layers,
  Receipt,
  Star,
  UserCheck,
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

export function RecipeModal({
  lang,
  menus,
  selectedMenuId,
  onSelectMenuId,
  onToggleStockStatus,
  onClose,
}) {
  const safeMenus = Array.isArray(menus) ? menus : [];
  const activeMenu =
    safeMenus.find((item) => item.id === selectedMenuId) || safeMenus[0];
  if (!activeMenu) return null;

  const unitProfit = (Number(activeMenu.price) || 0) - (Number(activeMenu.hpp) || 0);
  const marginPct =
    Number(activeMenu.price) > 0
      ? Math.round((unitProfit / Number(activeMenu.price)) * 100)
      : 0;
  const ingredientsList = Array.isArray(activeMenu.ingredients)
    ? activeMenu.ingredients
    : [];

  return (
    <ModalShell
      titleId="recipe-modal-title"
      title={
        lang === 'ID'
          ? 'Kelola Resep & HPP Menu'
          : 'Manage Recipes & Menu COGS'
      }
      subtitle={
        lang === 'ID'
          ? 'Pantau komposisi bahan, margin per porsi, dan ketersediaan stok gerai.'
          : 'Review ingredient recipes, per-portion margin, and outlet stock.'
      }
      onClose={onClose}
    >
      {/* Menu Tabs */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {menus.map((item) => {
          const isSelected = item.id === activeMenu.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectMenuId(item.id)}
              className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                isSelected
                  ? 'bg-[var(--app-primary)] text-white'
                  : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]'
              }`}
            >
              {item.name}
            </button>
          );
        })}
      </div>

      {/* Selected Menu Summary */}
      <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <ProductThumbnail
            iconKey={activeMenu.iconKey}
            product={activeMenu.catalogProduct || activeMenu}
            size="md"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[var(--app-text-primary)]">
              {activeMenu.name}
            </p>
            <p className="text-xs text-[var(--app-text-muted)]">
              SKU {activeMenu.sku}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleStockStatus(activeMenu.id)}
          className={`min-h-[36px] shrink-0 rounded-xl border px-3 py-1 text-xs font-bold transition-colors ${
            activeMenu.isLowStock
              ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
              : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
          }`}
        >
          {lang === 'ID'
            ? activeMenu.stockStatusId
            : activeMenu.stockStatusEn}
        </button>
      </div>

      {/* Financial Breakdown */}
      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/50 p-3">
          <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
            {lang === 'ID' ? 'Harga Jual' : 'Selling Price'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {formatRupiah(activeMenu.price)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/50 p-3">
          <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
            {lang === 'ID' ? 'HPP Bahan' : 'Recipe COGS'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {formatRupiah(activeMenu.hpp)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3">
          <p className="text-[11px] font-medium text-[var(--app-success-text)]">
            {lang === 'ID' ? 'Margin Kotor' : 'Gross Margin'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-[var(--app-success-text)] tabular-nums">
            {marginPct}%
          </p>
        </div>
      </div>

      {/* Recipe Ingredients */}
      <div>
        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {lang === 'ID' ? 'Takaran Bahan Baku Utama' : 'Core Recipe Bill'}
          </span>
        </h4>
        <ul className="space-y-1.5 rounded-xl border border-[var(--app-border)] p-3">
          {ingredientsList.map((ingredient) => (
            <li
              key={ingredient}
              className="flex items-center gap-2 text-xs font-medium text-[var(--app-text-primary)]"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[var(--app-primary-accent)]"
              />
              <span>{ingredient}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
        >
          {lang === 'ID' ? 'Selesai' : 'Done'}
        </button>
      </div>
    </ModalShell>
  );
}

export function TransactionDetailModal({
  lang,
  copy,
  transaction,
  onUpdateStatus,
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
          iconKey={transaction.iconKey}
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

        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
        >
          {lang === 'ID' ? 'Tutup' : 'Close'}
        </button>
      </div>
    </ModalShell>
  );
}

export function RecordSaleModal({ lang, menus, staff, onAddSale, onClose }) {
  const safeMenus = Array.isArray(menus) ? menus : [];
  const safeStaff = Array.isArray(staff) ? staff : [];
  const [menuId, setMenuId] = useState(safeMenus[0]?.id || 'menu-1');
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [channel, setChannel] = useState('Dine-in');
  const [paymentMethod, setPaymentMethod] = useState('Tunai Kasir');
  const [cashierName, setCashierName] = useState(
    safeStaff[0]?.name || 'Marks Hoverson',
  );
  const [errorMsg, setErrorMsg] = useState('');

  const selectedMenu = safeMenus.find((item) => item.id === menuId) || safeMenus[0];
  const estimatedTotal = (selectedMenu?.price || 35000) * Math.max(1, quantity);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!customerName.trim()) {
      setErrorMsg(
        lang === 'ID'
          ? 'Mohon isi nama pelanggan atau nomor meja.'
          : 'Please enter a customer name or table number.',
      );
      return;
    }

    onAddSale({
      menu:
        quantity > 1
          ? `${selectedMenu.name} x${quantity}`
          : selectedMenu.name,
      customer: `${customerName.trim()} (${channel})`,
      amount: estimatedTotal,
      paymentMethod,
      cashier: cashierName,
      channel,
      iconKey: selectedMenu.iconKey,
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
              onChange={(e) => setChannel(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-medium text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="Dine-in">Dine-in</option>
              <option value="Drive-thru">Drive-thru</option>
              <option value="Takeaway">Takeaway</option>
              <option value="GoFood">GoFood</option>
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
              <option value="Tunai Kasir">Tunai Kasir</option>
              <option value="Transfer BCA">Transfer BCA</option>
              <option value="Transfer Mandiri">Transfer Mandiri</option>
              <option value="GoFood Wallet">GoFood Wallet</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pos-cashier-select"
              className="mb-1.5 block text-xs font-semibold text-[var(--app-text-primary)]"
            >
              {lang === 'ID' ? 'Kasir' : 'Cashier'}
            </label>
            <select
              id="pos-cashier-select"
              value={cashierName}
              onChange={(e) => setCashierName(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-medium text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              {safeStaff.map((person) => (
                <option key={person.id} value={person.name}>
                  {person.name}
                </option>
              ))}
            </select>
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

export function StaffDetailModal({ lang, person, staffMember, onClose }) {
  const target = person || staffMember;
  if (!target) return null;
  const roleLabel = lang === 'ID' ? target.roleId : target.roleEn;

  return (
    <ModalShell
      titleId="staff-modal-title"
      title={target.name}
      subtitle={`${roleLabel} • Peringkat #${target.rank || 1}`}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/50 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Transaksi Diproses' : 'Orders Processed'}</span>
          </p>
          <p className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {target.transactions ?? 0}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/50 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Total Omzet Shift' : 'Shift Revenue'}</span>
          </p>
          <p className="mt-1 text-base font-extrabold text-[var(--app-primary-accent)] tabular-nums">
            {formatRupiah(target.salesHandled || 0)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/50 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Jadwal Shift' : 'Shift Hours'}</span>
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--app-text-primary)] tabular-nums">
            {target.shift || '-'}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/50 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
            <Star className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Akurasi & Rating' : 'Accuracy & Rating'}</span>
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--app-success-text)] tabular-nums">
            {target.accuracy || '100%'} • {target.rating ?? 4.9}/5
          </p>
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
        >
          {lang === 'ID' ? 'Tutup' : 'Close'}
        </button>
      </div>
    </ModalShell>
  );
}
