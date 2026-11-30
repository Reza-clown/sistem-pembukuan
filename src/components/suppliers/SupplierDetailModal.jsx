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
  canCreatePo = true,
  canUpdate = true,
  canArchive = true,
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
          className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-2.5">
            <h4
              id="sup-detail-info-heading"
              className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
            >
              <Building2
                className="h-3.5 w-3.5 text-[var(--app-primary-accent)]"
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
                    ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                    : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)]'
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
              <p className="text-[11px] font-bold uppercase text-[var(--app-text-secondary)]">
                {isId ? 'Kontak & Identitas' : 'Contact & Identity'}
              </p>
              <p className="flex items-center gap-1.5 font-semibold text-[var(--app-text-primary)]">
                <User className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span>{supplier.contactPerson || '-'}</span>
              </p>
              <p className="flex items-center gap-1.5 text-[var(--app-text-secondary)] tabular-nums">
                <Phone className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span>{supplier.phone || '-'}</span>
              </p>
              <p className="flex items-center gap-1.5 text-[var(--app-text-secondary)]">
                <Mail className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span>{supplier.email || '-'}</span>
              </p>
              {supplier.npwp && (
                <p className="text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                  NPWP: {supplier.npwp}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase text-[var(--app-text-secondary)]">
                {isId ? 'Alamat Pemasok' : 'Supplier Address'}
              </p>
              <p className="flex items-start gap-1.5 text-[var(--app-text-primary)]">
                <MapPin
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
                  aria-hidden="true"
                />
                <span>
                  {supplier.address || '-'}
                  {(supplier.city || supplier.province) && (
                    <span className="block text-[11px] font-semibold text-[var(--app-text-secondary)]">
                      {[supplier.city, supplier.province]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  )}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase text-[var(--app-text-secondary)]">
                {isId ? 'Informasi Rekening' : 'Bank Account'}
              </p>
              <p className="flex items-start gap-1.5 text-[var(--app-text-primary)]">
                <Banknote
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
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
                        <span className="block text-[11px] text-[var(--app-text-secondary)]">
                          a.n. {supplier.bankAccountHolder}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[var(--app-text-secondary)]">
                      {isId ? 'Belum dilengkapi' : 'Not provided'}
                    </span>
                  )}
                </span>
              </p>
              {supplier.notes && (
                <p className="pt-1 text-[11px] italic text-[var(--app-text-secondary)]">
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
            className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
          >
            {isId ? 'Statistik Pembelian Aktual' : 'Actual Purchase Statistics'}
          </h4>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
              <p className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Total PO' : 'Total POs'}
              </p>
              <p className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {metrics.totalPo}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] p-3">
              <p className="text-[11px] font-semibold text-[var(--app-primary-accent)]">
                {isId ? 'Nilai Pembelian' : 'Purchase Value'}
              </p>
              <p className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {formatRupiah(metrics.totalPurchaseValue, true)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
              <p className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Total Dipesan' : 'Ordered Qty'}
              </p>
              <p className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {metrics.totalOrderedQty}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3">
              <p className="text-[11px] font-semibold text-[var(--app-success-text)]">
                {isId ? 'Total Diterima' : 'Received Qty'}
              </p>
              <p className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {metrics.totalReceivedQty}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] p-3 sm:col-span-1">
              <p className="text-[11px] font-semibold text-[var(--app-info-text)]">
                {isId ? 'PO Berjalan' : 'Open POs'}
              </p>
              <p className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {metrics.activePoCount}
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: Riwayat Purchase Order */}
        <section aria-labelledby="sup-detail-po-heading">
          <h4
            id="sup-detail-po-heading"
            className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
          >
            <ClipboardList className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
            <span>
              {isId ? 'Riwayat Purchase Order' : 'Purchase Order History'} (
              {supplierOrders.length})
            </span>
          </h4>

          {supplierOrders.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--app-border)] py-6 text-center text-xs text-[var(--app-text-secondary)]">
              {isId
                ? 'Belum ada transaksi Purchase Order untuk supplier ini.'
                : 'No Purchase Orders recorded for this supplier yet.'}
            </p>
          ) : (
            <div className="max-h-60 overflow-auto rounded-2xl border border-[var(--app-border)]">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase text-[var(--app-text-secondary)]">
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
                <tbody className="divide-y divide-[var(--app-divider)]">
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
                        className="hover:bg-[var(--app-surface-secondary)]"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-extrabold text-[var(--app-text-primary)] tabular-nums">
                          {po.poNumber}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-[var(--app-text-secondary)]">
                          {po.orderDate}
                        </td>
                        <td className="max-w-[200px] truncate px-3 py-2.5 text-[var(--app-text-primary)]" title={itemNames}>
                          {itemNames || '-'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold tabular-nums text-[var(--app-text-primary)]">
                          {totalQty}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums text-[var(--app-primary-accent)]">
                          {formatRupiah(po.totalCost, true)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusMeta.badge}`}
                          >
                            {isId ? statusMeta.labelId : statusMeta.labelEn}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[11px] tabular-nums text-[var(--app-text-secondary)]">
                          {latestReceipt
                            ? latestReceipt.receivedDate ||
                              String(latestReceipt.receivedAt).slice(0, 10)
                            : '-'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onInspectPo(po)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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
            className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
          >
            <PackageCheck
              className="h-3.5 w-3.5 text-[var(--app-success-text)]"
              aria-hidden="true"
            />
            <span>
              {isId ? 'Riwayat Penerimaan Barang' : 'Goods Receipt History'} (
              {supplierReceipts.length})
            </span>
          </h4>

          {supplierReceipts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--app-border)] py-6 text-center text-xs text-[var(--app-text-secondary)]">
              {isId
                ? 'Belum ada penerimaan barang yang dikonfirmasi dari supplier ini.'
                : 'No confirmed goods receipts from this supplier yet.'}
            </p>
          ) : (
            <div className="max-h-56 overflow-auto rounded-2xl border border-[var(--app-border)]">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase text-[var(--app-text-secondary)]">
                  <tr>
                    <th className="px-3 py-2.5">{isId ? 'No. Penerimaan' : 'Receipt No.'}</th>
                    <th className="px-3 py-2.5">{isId ? 'Nomor PO' : 'PO Number'}</th>
                    <th className="px-3 py-2.5">{isId ? 'Tanggal Terima' : 'Received At'}</th>
                    <th className="px-3 py-2.5">{isId ? 'Barang Diterima' : 'Items Received'}</th>
                    <th className="px-3 py-2.5 text-right">{isId ? 'Total Qty' : 'Total Qty'}</th>
                    <th className="px-3 py-2.5">{isId ? 'Petugas' : 'Receiver'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-divider)]">
                  {supplierReceipts.map((grn) => {
                    const itemsSummary = (grn.items || [])
                      .map((l) => `${l.itemName} (+${l.quantity} ${l.unit})`)
                      .join(', ');
                    return (
                      <tr
                        key={grn.id}
                        className="hover:bg-[var(--app-surface-secondary)]"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-extrabold text-[var(--app-success-text)] tabular-nums">
                          {grn.receiptNumber}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-bold tabular-nums text-[var(--app-text-primary)]">
                          {grn.poNumber}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-[var(--app-text-secondary)]">
                          {formatWibDateTimeDisplay(grn.receivedAt, lang)}
                        </td>
                        <td className="max-w-[220px] truncate px-3 py-2.5 text-[var(--app-text-primary)]" title={itemsSummary}>
                          {itemsSummary}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular-nums text-[var(--app-text-primary)]">
                          {grn.totalQuantity}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium text-[var(--app-text-secondary)]">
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {canArchive && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onToggleStatus(supplier);
                }}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                  isActive
                    ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                    : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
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
            )}

            {canUpdate && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(supplier);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Edit Supplier' : 'Edit Supplier'}</span>
              </button>
            )}
          </div>

          {isActive ? (
            canCreatePo && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCreatePoForSupplier(supplier);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isId ? 'Buat PO untuk Supplier Ini' : 'Create PO for Supplier'}
                </span>
              </button>
            )
          ) : (
            <span className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-[11px] font-semibold text-[var(--app-text-secondary)]">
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
