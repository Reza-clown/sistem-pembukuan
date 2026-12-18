import React, { useMemo, useState } from 'react';
import { Plus, Search, ShoppingCart, X, Zap } from 'lucide-react';
import { QUICK_TRANSACTION_TEMPLATES } from '../../constants/transactionData';
import { getCategoryIcon } from '../../utils/categoryIcons';
import { formatRupiah } from '../../utils/currency';

function formatShortRupiah(amount) {
  const num = Math.max(0, Math.round(Number(amount) || 0));
  if (num >= 1000) {
    const rb = num / 1000;
    const formatted = Number.isInteger(rb)
      ? String(rb)
      : rb.toLocaleString('id-ID', {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
    return `Rp ${formatted} rb`;
  }
  return `Rp ${num}`;
}

export default function PosProductCatalog({
  products = [],
  cartItems = [],
  activeChannel = 'Toko Fisik',
  activePaymentMethod = 'Tunai',
  onAddProduct,
  onApplyPreset,
  resolveProductCategoryLabel,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [catalogSearch, setCatalogSearch] = useState('');
  const [failedImageUrls, setFailedImageUrls] = useState(() => new Set());

  const markImageFailed = (url) => {
    if (!url) return;
    setFailedImageUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  const activeProducts = useMemo(
    () =>
      products.filter(
        (prod) => prod.isActive !== false && prod.salesType !== 'inactive',
      ),
    [products],
  );

  const cartQtyByProductId = useMemo(() => {
    const map = new Map();
    for (const item of cartItems) {
      const key = item.productId || String(item.productName || '').toLowerCase();
      map.set(key, (map.get(key) || 0) + Math.max(0, Number(item.qty) || 0));
    }
    return map;
  }, [cartItems]);

  const resolvedPresets = useMemo(() => {
    const rawList = QUICK_TRANSACTION_TEMPLATES.income || [];
    return rawList
      .map((tpl) => {
        const matchedProd = tpl.productName
          ? activeProducts.find(
              (p) =>
                String(p.name || '').trim().toLowerCase() ===
                tpl.productName.toLowerCase(),
            )
          : null;
        if (!matchedProd && activeProducts.length > 0) {
          return null;
        }
        const qty = Math.max(1, Math.round(Number(tpl.qty) || 1));
        const unitPrice = matchedProd
          ? Math.max(0, Math.round(Number(matchedProd.sellingPrice) || 0))
          : Math.max(0, Math.round(Number(tpl.defaultUnitPrice) || 0));
        const computedAmount = unitPrice * qty;
        const productName = matchedProd?.name || tpl.productName;
        const shortChannel = isId ? tpl.shortChannelId : tpl.shortChannelEn;

        return {
          ...tpl,
          matchedProd,
          qty,
          unitPrice,
          computedAmount,
          productName,
          shortPriceLabel: formatShortRupiah(computedAmount),
          chipLabel: `${qty}x ${productName} • ${shortChannel}`,
        };
      })
      .filter(Boolean);
  }, [activeProducts, isId]);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return activeProducts;
    return activeProducts.filter((prod) => {
      const name = String(prod.name || '').toLowerCase();
      const cat = String(
        resolveProductCategoryLabel
          ? resolveProductCategoryLabel(prod)
          : prod.category || `Penjualan ${prod.name}`,
      ).toLowerCase();
      return name.includes(q) || cat.includes(q);
    });
  }, [activeProducts, catalogSearch, resolveProductCategoryLabel]);

  return (
    <section
      aria-label={isId ? 'Katalog Produk POS' : 'POS Product Catalog'}
      className="space-y-4"
    >
      {/* Top Catalog Controls: Instant Search + Quick Fill Chips */}
      <div className="surface-card space-y-3 rounded-2xl p-3.5 sm:p-4">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--tx-text-muted)]"
            aria-hidden="true"
          />
          <input
            id="pos-catalog-search-input"
            type="search"
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            placeholder={isId ? 'Cari produk...' : 'Search product...'}
            aria-label={isId ? 'Cari produk di katalog' : 'Search catalog product'}
            className="h-10 w-full rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/65 pl-9 pr-9 text-xs font-medium text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] transition-colors focus:border-[var(--tx-primary-accent)] focus:bg-[var(--tx-input-bg)] focus:outline-none sm:text-[13px]"
          />
          {catalogSearch && (
            <button
              type="button"
              onClick={() => setCatalogSearch('')}
              aria-label={isId ? 'Hapus kata kunci pencarian' : 'Clear search query'}
              className="absolute right-2.5 flex h-6 w-6 items-center justify-center rounded-lg text-[var(--tx-text-muted)] transition-colors hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Dynamic Isi Cepat Chips from Supabase menu_items */}
        {resolvedPresets.length > 0 && (
          <div
            aria-label={isId ? 'Isi Cepat Transaksi' : 'Quick Fill Presets'}
            className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible lg:pb-0"
          >
            <span className="mr-0.5 inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-[var(--tx-text-secondary)]">
              <Zap
                className="h-3.5 w-3.5 text-[var(--tx-primary-accent)]"
                aria-hidden="true"
              />
              <span>{isId ? 'Isi Cepat:' : 'Quick Fill:'}</span>
            </span>

            {resolvedPresets.map((preset) => {
              const singleCartMatch =
                cartItems.length === 1 &&
                String(cartItems[0]?.productName || '').toLowerCase() ===
                  String(preset.productName || '').toLowerCase() &&
                Number(cartItems[0]?.qty) === preset.qty &&
                activeChannel === preset.channel &&
                activePaymentMethod === preset.paymentMethod;

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  aria-pressed={singleCartMatch}
                  className={`btn-press inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                    singleCartMatch
                      ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)] ring-1 ring-[var(--tx-primary-accent)]/20'
                      : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/55 text-[var(--tx-text-primary)] hover:border-[var(--tx-primary-border)] hover:bg-[var(--tx-primary-subtle)]'
                  }`}
                >
                  <span>{preset.chipLabel}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      singleCartMatch
                        ? 'bg-[var(--tx-card-bg)] text-[var(--tx-primary-accent)]'
                        : 'bg-[var(--tx-card-bg)] text-[var(--tx-text-secondary)]'
                    }`}
                  >
                    {preset.shortPriceLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Product Cards Grid */}
      {activeProducts.length === 0 ? (
        <div className="surface-card rounded-2xl border-dashed px-6 py-12 text-center">
          <p className="text-xs font-bold text-[var(--tx-text-primary)]">
            {isId
              ? 'Memuat daftar produk aktif toko...'
              : 'Loading active store products...'}
          </p>
          <p className="mt-1 text-[11px] text-[var(--tx-text-secondary)]">
            {isId
              ? 'Pastikan produk menu aktif tersedia di halaman Menu & Stok.'
              : 'Ensure active menu products are available in Menu & Inventory.'}
          </p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center rounded-2xl px-6 py-11 text-center">
          <Search
            className="mb-2.5 h-6 w-6 text-[var(--tx-text-muted)]"
            aria-hidden="true"
          />
          <p className="text-xs font-bold text-[var(--tx-text-primary)]">
            {isId
              ? `Produk "${catalogSearch.trim()}" tidak ditemukan`
              : `No products matching "${catalogSearch.trim()}"`}
          </p>
          <p className="mt-1 text-[11px] text-[var(--tx-text-secondary)]">
            {isId
              ? 'Coba kata kunci lain atau tampilkan kembali seluruh menu.'
              : 'Try another keyword or reset search to view all products.'}
          </p>
          <button
            type="button"
            onClick={() => setCatalogSearch('')}
            className="mt-3.5 min-h-[36px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] px-3.5 py-1.5 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:border-[var(--tx-primary-border)] hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            {isId ? 'Tampilkan Semua Produk' : 'Show All Products'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 md:grid-cols-3">
          {filteredProducts.map((prod) => {
            const prodKey = prod.id || String(prod.name || '').toLowerCase();
            const qtyInCart = cartQtyByProductId.get(prodKey) || 0;
            const isInCart = qtyInCart > 0;

            const availableStock = Math.max(
              0,
              Math.round(Number(prod.stock ?? prod.stockQty ?? 0) || 0),
            );
            const minStockLimit = Math.max(0, Number(prod.minStock ?? 10) || 0);

            const hasPhoto =
              Boolean(prod.imageUrl) && !failedImageUrls.has(prod.imageUrl);

            const stockBadgeClass = hasPhoto
              ? availableStock <= 0
                ? 'border-rose-200/80 bg-white/90 text-rose-700 shadow-sm backdrop-blur-sm dark:border-rose-800/70 dark:bg-stone-900/85 dark:text-rose-400'
                : availableStock <= minStockLimit
                  ? 'border-amber-200/80 bg-white/90 text-amber-700 shadow-sm backdrop-blur-sm dark:border-amber-800/70 dark:bg-stone-900/85 dark:text-amber-400'
                  : 'border-emerald-200/80 bg-white/90 text-emerald-700 shadow-sm backdrop-blur-sm dark:border-emerald-800/70 dark:bg-stone-900/85 dark:text-emerald-400'
              : availableStock <= 0
                ? 'border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]'
                : availableStock <= minStockLimit
                  ? 'border-[var(--tx-warning-border)] bg-[var(--tx-warning-bg)] text-[var(--tx-warning-text)]'
                  : 'border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] text-[var(--tx-success-text)]';

            const stockBadgeText =
              availableStock <= 0
                ? isId
                  ? 'Habis'
                  : 'Out'
                : isId
                  ? `Stok: ${availableStock}`
                  : `Stock: ${availableStock}`;

            const categorySubtext = resolveProductCategoryLabel
              ? resolveProductCategoryLabel(prod)
              : prod.category || `Penjualan ${prod.name}`;

            const ProductIcon = getCategoryIcon(
              prod.name || categorySubtext,
              'income',
            );

            return (
              <button
                key={prod.id}
                type="button"
                onClick={() => onAddProduct(prod)}
                aria-label={
                  isId
                    ? `Tambah 1 ${prod.name} (${formatRupiah(prod.sellingPrice, true)} / ${prod.unit || 'pcs'}, ${stockBadgeText})${isInCart ? `, ${qtyInCart} di pesanan` : ''}`
                    : `Add 1 ${prod.name} (${formatRupiah(prod.sellingPrice, true)} / ${prod.unit || 'pcs'}, ${stockBadgeText})${isInCart ? `, ${qtyInCart} in order` : ''}`
                }
                className={`group btn-press flex flex-col rounded-2xl border bg-[var(--tx-card-bg)] p-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] sm:p-3.5 ${
                  isInCart
                    ? 'border-[var(--tx-primary-border)] shadow-[var(--app-shadow-card)] ring-1 ring-[var(--tx-primary)]/25 hover:border-[var(--tx-primary)]'
                    : 'border-[var(--tx-border)] shadow-[var(--app-shadow-card)] hover:border-[var(--tx-primary-border)] hover:shadow-[var(--app-shadow-card-hover)]'
                }`}
              >
                {/* Top Visual Area (real photo with frosted pills, or custom SVG fallback on warm cream) */}
                <div
                  className={`relative flex h-24 w-full items-center justify-center rounded-xl border transition-colors sm:h-32 ${
                    hasPhoto
                      ? 'border-[var(--tx-border)]/70 bg-[var(--tx-surface-secondary)]'
                      : 'border-[var(--tx-primary-border)]/45 bg-[var(--tx-primary-light)]/75 group-hover:bg-[var(--tx-primary-light)]'
                  }`}
                >
                  {hasPhoto ? (
                    <div className="absolute inset-0 overflow-hidden rounded-[11px]">
                      <img
                        src={prod.imageUrl}
                        alt={prod.name}
                        loading="lazy"
                        decoding="async"
                        onError={() => markImageFailed(prod.imageUrl)}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                    </div>
                  ) : (
                    <ProductIcon
                      size={36}
                      className="h-9 w-9 text-[var(--tx-primary)] transition-transform duration-200 group-hover:scale-105 sm:h-10 sm:w-10 dark:text-[var(--tx-primary-accent)]"
                    />
                  )}

                  {/* Top-Left Real-Time Stock Badge */}
                  <span
                    className={`absolute left-2 top-2 z-10 inline-flex items-center rounded-lg border px-1.5 py-0.5 text-[10px] font-bold tabular-nums sm:left-2.5 sm:top-2.5 sm:px-2 sm:text-[11px] ${stockBadgeClass}`}
                  >
                    {stockBadgeText}
                  </span>

                  {/* Top-Right Rounded-Square Cart / + Action Indicator with Cart Qty Badge */}
                  <span
                    aria-hidden="true"
                    className={`absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-xl border transition-colors sm:right-2.5 sm:top-2.5 sm:h-8 sm:w-8 ${
                      hasPhoto
                        ? 'border-white/70 bg-white/90 text-[var(--tx-primary-accent)] shadow-sm backdrop-blur-sm group-hover:border-[var(--tx-primary)] group-hover:bg-[var(--tx-primary)] group-hover:text-white dark:border-stone-700/80 dark:bg-stone-900/85'
                        : isInCart
                          ? 'border-[var(--tx-primary-border)] bg-[var(--tx-card-bg)] text-[var(--tx-primary-accent)] group-hover:border-[var(--tx-primary)] group-hover:bg-[var(--tx-primary)] group-hover:text-white'
                          : 'border-[var(--tx-primary-border)]/70 bg-[var(--tx-card-bg)]/95 text-[var(--tx-primary-accent)] group-hover:border-[var(--tx-primary)] group-hover:bg-[var(--tx-primary)] group-hover:text-white'
                    }`}
                  >
                    {isInCart ? (
                      <ShoppingCart className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    )}

                    {isInCart && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--tx-primary)] px-1 text-[10px] font-extrabold text-white shadow-sm tabular-nums">
                        {qtyInCart}
                      </span>
                    )}
                  </span>
                </div>

                {/* Bottom Card Info Area */}
                <div className="mt-2.5 flex w-full flex-1 flex-col justify-between sm:mt-3">
                  <div>
                    <h3 className="truncate text-xs font-extrabold text-[var(--tx-text-primary)] sm:text-sm">
                      {prod.name}
                    </h3>
                    <p className="mt-0.5 hidden truncate text-xs font-medium text-[var(--tx-text-secondary)] sm:block">
                      {categorySubtext}
                    </p>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-baseline gap-1 sm:mt-3">
                    <span className="text-sm font-extrabold text-[var(--tx-primary-accent)] tabular-nums sm:text-[15px]">
                      {formatRupiah(prod.sellingPrice, true)}
                    </span>
                    <span className="text-[11px] font-medium text-[var(--tx-text-muted)] sm:text-xs">
                      / {prod.unit || 'pcs'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
