import React, { useMemo } from 'react';
import {
  Archive,
  Banknote,
  Building2,
  ClipboardList,
  ExternalLink,
  Mail,
  MapPin,
  PackageCheck,
  Pencil,
  Phone,
  RotateCcw,
  ShoppingCart,
  User,
} from 'lucide-react';
import {
  PO_STATUS_META,
  SUPPLIER_CATEGORIES,
} from '../../constants/supplierData';
import { formatRupiah } from '../../utils/currency';
import { computeSupplierMetrics } from '../../utils/supplierValidation';
import { formatWibDateTimeDisplay } from '../../utils/transactionValidation';
import InventoryModalShell from '../inventory/InventoryModalShell';

export default function SupplierDetailModal({
  supplier,
  purchaseOrders = [],
  goodsReceipts = [],
  inventoryItems = [],
  onEdit,
  onToggleStatus,
  onCreatePoForSupplier,
  onInspectPo,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';

  const metrics = useMemo(() => {
    if (!supplier) return null;
    return computeSupplierMetrics(
      supplier.id,
      purchaseOrders,
      goodsReceipts,
      inventoryItems,
    );
  }, [supplier, purchaseOrders, goodsReceipts, inventoryItems]);

  const supplierOrders = useMemo(() => {
    if (!supplier) return [];
    return purchaseOrders
      .filter((po) => po.supplierId === supplier.id)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }, [supplier, purchaseOrders]);

  const supplierReceipts = useMemo(() => {
    if (!supplier) return [];
    return goodsReceipts
      .filter((grn) => grn.supplierId === supplier.id)
      .sort(
        (a, b) =>
          new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
      );
  }, [supplier, goodsReceipts]);

  if (!supplier || !metrics) return null;

  const isActive = supplier.status === 'active';
  const catMeta =
    SUPPLIER_CATEGORIES.find((c) => c.id === supplier.category) ||
    SUPPLIER_CATEGORIES[0];

  return (
    <InventoryModalShell
      titleId="supplier-detail-modal-title"
      title={supplier.name}
      subtitle={`${supplier.code} • ${isId ? catMeta.labelId : catMeta.labelEn}`}
      maxWidthClass="max-w-4xl"
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Section 1: Informasi Supplier */}
        <section
          aria-labelledby="sup-detail-info-heading"
          className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/50"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5 dark:border-slate-800">
            <h4
              id="sup-detail-info-heading"
              className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
            >
              <Building2
                className="h-3.5 w-3.5 text-[#C24615]"
                aria-hidden="true"
              />
              <span>{isId ? 'Informasi Supplier' : 'Supplier Information'}</span>
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${catMeta.badgeClass}`}
              >
                {isId ? catMeta.labelId : catMeta.labelEn}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  isActive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {isActive
                  ? isId
                    ? 'Aktif'
                    : 'Active'
                  : isId
                    ? 'Nonaktif'
                    : 'Inactive'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                {isId ? 'Kontak & Identitas' : 'Contact & Identity'}
              </p>
              <p className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{supplier.contactPerson || '-'}</span>
              </p>
              <p className="flex items-center gap-1.5 text-slate-700 tabular-nums dark:text-slate-300">
                <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{supplier.phone || '-'}</span>
              </p>
              <p className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{supplier.email || '-'}</span>
              </p>
              {supplier.npwp && (
                <p className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  NPWP: {supplier.npwp}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                {isId ? 'Alamat Pemasok' : 'Supplier Address'}
              </p>
              <p className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
                <MapPin
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <span>
                  {supplier.address || '-'}
                  {(supplier.city || supplier.province) && (
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {[supplier.city, supplier.province]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  )}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                {isId ? 'Informasi Rekening' : 'Bank Account'}
              </p>
              <p className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
                <Banknote
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <span>
                  {supplier.bankName || supplier.bankAccountNumber ? (
                    <>
                      <span className="font-bold">{supplier.bankName || '-'}</span>{' '}
                      <span className="tabular-nums">
                        {supplier.bankAccountNumber || ''}
                      </span>
                      {supplier.bankAccountHolder && (
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                          a.n. {supplier.bankAccountHolder}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Belum dilengkapi' : 'Not provided'}
                    </span>
                  )}
                </span>
              </p>
              {supplier.notes && (
                <p className="pt-1 text-[11px] italic text-slate-600 dark:text-slate-300">
                  {supplier.notes}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Statistik Pembelian */}
        <section aria-labelledby="sup-detail-stats-heading">
          <h4
            id="sup-detail-stats-heading"
            className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            {isId ? 'Statistik Pembelian Aktual' : 'Actual Purchase Statistics'}
          </h4>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isId ? 'Total PO' : 'Total POs'}
              </p>
              <p className="mt-1 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                {metrics.totalPo}
              </p>
            </div>
            <div className="rounded-xl border border-orange-200/80 bg-orange-50/50 p-3 dark:border-orange-900/50 dark:bg-orange-950/30">
              <p className="text-[11px] font-semibold text-[#C24615] dark:text-orange-300">
                {isId ? 'Nilai Pembelian' : 'Purchase Value'}
              </p>
              <p className="mt-1 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRupiah(metrics.totalPurchaseValue, true)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isId ? 'Total Dipesan' : 'Ordered Qty'}
              </p>
              <p className="mt-1 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                {metrics.totalOrderedQty}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                {isId ? 'Total Diterima' : 'Received Qty'}
              </p>
              <p className="mt-1 text-base font-extrabold text-emerald-900 tabular-nums dark:text-white">
                {metrics.totalReceivedQty}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-sky-200/80 bg-sky-50/50 p-3 dark:border-sky-900/50 dark:bg-sky-950/30 sm:col-span-1">
              <p className="text-[11px] font-semibold text-sky-800 dark:text-sky-300">
                {isId ? 'PO Berjalan' : 'Open POs'}
              </p>
              <p className="mt-1 text-base font-extrabold text-sky-900 tabular-nums dark:text-white">
                {metrics.activePoCount}
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: Riwayat Purchase Order */}
        <section aria-labelledby="sup-detail-po-heading">
          <h4
            id="sup-detail-po-heading"
            className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            <ClipboardList className="h-3.5 w-3.5 text-[#C24615]" aria-hidden="true" />
            <span>
              {isId ? 'Riwayat Purchase Order' : 'Purchase Order History'} (
              {supplierOrders.length})
            </span>
          </h4>

          {supplierOrders.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {isId
                ? 'Belum ada transaksi Purchase Order untuk supplier ini.'
                : 'No Purchase Orders recorded for this supplier yet.'}
            </p>
          ) : (
            <div className="max-h-60 overflow-auto rounded-2xl border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[11px] font-bold uppercase text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">{isId ? 'Nomor PO' : 'PO Number'}</th>
                    <th className="px-3 py-2.5">{isId ? 'Tanggal' : 'Order Date'}</th>
                    <th className="px-3 py-2.5">{isId ? 'Daftar Barang' : 'Items'}</th>
                    <th className="px-3 py-2.5 text-right">{isId ? 'Qty' : 'Qty'}</th>
                    <th className="px-3 py-2.5 text-right">{isId ? 'Total Biaya' : 'Total Cost'}</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">{isId ? 'Tgl Terima' : 'Receipt Date'}</th>
                    <th className="px-3 py-2.5 text-right">{isId ? 'Aksi' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {supplierOrders.map((po) => {
                    const statusMeta =
                      PO_STATUS_META[po.status] || PO_STATUS_META.ordered;
                    const totalQty = (po.items || []).reduce(
                      (s, l) => s + (Number(l.orderedQty) || 0),
                      0,
                    );
                    const itemNames = (po.items || [])
                      .map((l) => `${l.itemName} (${l.orderedQty} ${l.unit})`)
                      .join(', ');
                    const latestReceipt = po.receiptHistory?.[0];

                    return (
                      <tr
                        key={po.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
                          {po.poNumber}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                          {po.orderDate}
                        </td>
                        <td className="max-w-[200px] truncate px-3 py-2.5 text-slate-700 dark:text-slate-200" title={itemNames}>
                          {itemNames || '-'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold tabular-nums text-slate-800 dark:text-slate-200">
                          {totalQty}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums text-[#C24615] dark:text-orange-400">
                          {formatRupiah(po.totalCost, true)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusMeta.badge}`}
                          >
                            {isId ? statusMeta.labelId : statusMeta.labelEn}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                          {latestReceipt
                            ? latestReceipt.receivedDate ||
                              String(latestReceipt.receivedAt).slice(0, 10)
                            : '-'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onInspectPo(po)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <span>{isId ? 'Buka PO' : 'Open PO'}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section 4: Riwayat Penerimaan Barang */}
        <section aria-labelledby="sup-detail-receipts-heading">
          <h4
            id="sup-detail-receipts-heading"
            className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            <PackageCheck
              className="h-3.5 w-3.5 text-emerald-600"
              aria-hidden="true"
            />
            <span>
              {isId ? 'Riwayat Penerimaan Barang' : 'Goods Receipt History'} (
              {supplierReceipts.length})
            </span>
          </h4>

          {supplierReceipts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {isId
                ? 'Belum ada penerimaan barang yang dikonfirmasi dari supplier ini.'
                : 'No confirmed goods receipts from this supplier yet.'}
            </p>
          ) : (
            <div className="max-h-56 overflow-auto rounded-2xl border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[11px] font-bold uppercase text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">{isId ? 'No. Penerimaan' : 'Receipt No.'}</th>
                    <th className="px-3 py-2.5">{isId ? 'Nomor PO' : 'PO Number'}</th>
                    <th className="px-3 py-2.5">{isId ? 'Tanggal Terima' : 'Received At'}</th>
                    <th className="px-3 py-2.5">{isId ? 'Barang Diterima' : 'Items Received'}</th>
                    <th className="px-3 py-2.5 text-right">{isId ? 'Total Qty' : 'Total Qty'}</th>
                    <th className="px-3 py-2.5">{isId ? 'Petugas' : 'Receiver'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {supplierReceipts.map((grn) => {
                    const itemsSummary = (grn.items || [])
                      .map((l) => `${l.itemName} (+${l.quantity} ${l.unit})`)
                      .join(', ');
                    return (
                      <tr
                        key={grn.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {grn.receiptNumber}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-bold tabular-nums text-slate-800 dark:text-slate-200">
                          {grn.poNumber}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                          {formatWibDateTimeDisplay(grn.receivedAt, lang)}
                        </td>
                        <td className="max-w-[220px] truncate px-3 py-2.5 text-slate-700 dark:text-slate-200" title={itemsSummary}>
                          {itemsSummary}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums text-slate-900 dark:text-white">
                          {grn.totalQuantity}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium text-slate-700 dark:text-slate-300">
                          {grn.actor}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onToggleStatus(supplier);
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                isActive
                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              }`}
            >
              {isActive ? (
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isActive
                  ? isId
                    ? 'Nonaktifkan Supplier'
                    : 'Deactivate Supplier'
                  : isId
                    ? 'Aktifkan Kembali'
                    : 'Reactivate'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(supplier);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Edit Supplier' : 'Edit Supplier'}</span>
            </button>
          </div>

          {isActive ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreatePoForSupplier(supplier);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-[#C24615]"
            >
              <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isId ? 'Buat PO untuk Supplier Ini' : 'Create PO for Supplier'}
              </span>
            </button>
          ) : (
            <span className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {isId
                ? 'Supplier nonaktif tidak bisa dipilih untuk PO baru'
                : 'Inactive suppliers cannot receive new POs'}
            </span>
          )}
        </div>
      </div>
    </InventoryModalShell>
  );
}
