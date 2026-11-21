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
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#151B28] sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h3
              id={titleId}
              className="text-base font-extrabold text-slate-900 dark:text-white sm:text-lg"
            >
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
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
  const activeMenu =
    menus.find((item) => item.id === selectedMenuId) || menus[0];
  if (!activeMenu) return null;

  const unitProfit = activeMenu.price - activeMenu.hpp;
  const marginPct = Math.round((unitProfit / activeMenu.price) * 100);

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
                  ? 'bg-[#C24615] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {item.name}
            </button>
          );
        })}
      </div>

      {/* Selected Menu Summary */}
      <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/50">
        <div className="flex min-w-0 items-center gap-3">
          <ProductThumbnail
            iconKey={activeMenu.iconKey}
            product={activeMenu.catalogProduct || activeMenu}
            size="md"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {activeMenu.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              SKU {activeMenu.sku}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleStockStatus(activeMenu.id)}
          className={`min-h-[36px] shrink-0 rounded-xl border px-3 py-1 text-xs font-bold transition-colors ${
            activeMenu.isLowStock
              ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
          }`}
        >
          {lang === 'ID'
            ? activeMenu.stockStatusId
            : activeMenu.stockStatusEn}
        </button>
      </div>

      {/* Financial Breakdown */}
      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {lang === 'ID' ? 'Harga Jual' : 'Selling Price'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
            {formatRupiah(activeMenu.price)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {lang === 'ID' ? 'HPP Bahan' : 'Recipe COGS'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
            {formatRupiah(activeMenu.hpp)}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
            {lang === 'ID' ? 'Margin Kotor' : 'Gross Margin'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-emerald-700 tabular-nums dark:text-emerald-300">
            {marginPct}%
          </p>
        </div>
      </div>

      {/* Recipe Ingredients */}
      <div>
        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {lang === 'ID' ? 'Takaran Bahan Baku Utama' : 'Core Recipe Bill'}
          </span>
        </h4>
        <ul className="space-y-1.5 rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
          {activeMenu.ingredients.map((ingredient) => (
            <li
              key={ingredient}
              className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#F15A24]"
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
          className="min-h-[42px] rounded-xl bg-[#121621] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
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
      <div className="mb-4 flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/50">
        <ProductThumbnail
          iconKey={transaction.iconKey}
          product={transaction.product || null}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
            {transaction.menu}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {transaction.customer}
          </p>
        </div>
        <p
          className={`shrink-0 text-sm font-extrabold tabular-nums ${
            transaction.type === 'expense'
              ? 'text-rose-700 dark:text-rose-400'
              : 'text-[#C24615] dark:text-orange-300'
          }`}
        >
          {transaction.type === 'expense' ? '-' : ''}
          {formatRupiah(transaction.amount)}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 p-3.5 text-xs dark:border-slate-800">
        <div>
          <dt className="text-slate-500 dark:text-slate-400">
            {lang === 'ID' ? 'Kasir Bertugas' : 'Cashier'}
          </dt>
          <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
            {transaction.cashier}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500 dark:text-slate-400">
            {lang === 'ID' ? 'Metode Pembayaran' : 'Payment Method'}
          </dt>
          <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
            {transaction.paymentMethod}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500 dark:text-slate-400">
            {lang === 'ID' ? 'Kanal Pesanan' : 'Order Channel'}
          </dt>
          <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
            {transaction.channel}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500 dark:text-slate-400">
            {lang === 'ID' ? 'Status Pembukuan' : 'Status'}
          </dt>
          <dd className="mt-0.5 font-bold text-slate-900 dark:text-white">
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
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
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
              className="min-h-[42px] rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {lang === 'ID' ? 'Batalkan' : 'Cancel Order'}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {lang === 'ID' ? 'Tutup' : 'Close'}
        </button>
      </div>
    </ModalShell>
  );
}

export function RecordSaleModal({ lang, menus, staff, onAddSale, onClose }) {
  const [menuId, setMenuId] = useState(menus[0]?.id || 'menu-1');
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [channel, setChannel] = useState('Dine-in');
  const [paymentMethod, setPaymentMethod] = useState('QRIS Dinamis');
  const [cashierName, setCashierName] = useState(
    staff[0]?.name || 'Marks Hoverson',
  );
  const [errorMsg, setErrorMsg] = useState('');

  const selectedMenu = menus.find((item) => item.id === menuId) || menus[0];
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
            className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            {lang === 'ID' ? 'Pilih Menu / Paket' : 'Select Menu / Package'}
          </label>
          <select
            id="pos-menu-select"
            value={menuId}
            onChange={(e) => setMenuId(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 focus:border-[#D9531E] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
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
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 focus:border-[#D9531E] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="pos-qty-input"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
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
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 tabular-nums focus:border-[#D9531E] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="pos-channel-select"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {lang === 'ID' ? 'Kanal' : 'Channel'}
            </label>
            <select
              id="pos-channel-select"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-[#D9531E] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {lang === 'ID' ? 'Pembayaran' : 'Payment'}
            </label>
            <select
              id="pos-payment-select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-[#D9531E] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="QRIS Dinamis">QRIS Dinamis</option>
              <option value="Tunai Kasir">Tunai Kasir</option>
              <option value="Debit BCA">Debit BCA</option>
              <option value="GoFood Wallet">GoFood Wallet</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pos-cashier-select"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {lang === 'ID' ? 'Kasir' : 'Cashier'}
            </label>
            <select
              id="pos-cashier-select"
              value={cashierName}
              onChange={(e) => setCashierName(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-[#D9531E] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {staff.map((person) => (
                <option key={person.id} value={person.name}>
                  {person.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {errorMsg}
          </p>
        )}

        <div className="flex items-center justify-between rounded-xl bg-orange-50 px-4 py-3 dark:bg-orange-950/40">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {lang === 'ID' ? 'Total Tagihan Struk' : 'Total Receipt Amount'}
          </span>
          <span className="text-base font-extrabold text-[#C24615] tabular-nums dark:text-orange-300">
            {formatRupiah(estimatedTotal)}
          </span>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {lang === 'ID' ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D9531E]"
          >
            <Receipt className="h-4 w-4" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Simpan Transaksi' : 'Save Sale'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function StaffDetailModal({ lang, person, onClose }) {
  if (!person) return null;
  const roleLabel = lang === 'ID' ? person.roleId : person.roleEn;

  return (
    <ModalShell
      titleId="staff-modal-title"
      title={person.name}
      subtitle={`${roleLabel} • Peringkat #${person.rank}`}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Transaksi Diproses' : 'Orders Processed'}</span>
          </p>
          <p className="mt-1 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
            {person.transactions}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Total Omzet Shift' : 'Shift Revenue'}</span>
          </p>
          <p className="mt-1 text-base font-extrabold text-[#C24615] tabular-nums dark:text-orange-300">
            {formatRupiah(person.salesHandled)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Jadwal Shift' : 'Shift Hours'}</span>
          </p>
          <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums dark:text-white">
            {person.shift}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Star className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Akurasi & Rating' : 'Accuracy & Rating'}</span>
          </p>
          <p className="mt-1 text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
            {person.accuracy} • {person.rating}/5
          </p>
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] rounded-xl bg-[#121621] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
        >
          {lang === 'ID' ? 'Tutup' : 'Close'}
        </button>
      </div>
    </ModalShell>
  );
}
