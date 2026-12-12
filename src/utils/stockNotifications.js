/**
 * Pure helpers for realtime product stock alert classification,
 * anti-spam pop-up logic, and friendly notification copy cleanup.
 */

export function readProductStockValue(row) {
  const raw = row?.stock ?? row?.stock_qty ?? row?.stockQty ?? 0;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
}

export function readProductMinStockValue(row) {
  const raw = row?.min_stock ?? row?.minStock ?? 0;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
}

export function isTrackedActiveProduct(row) {
  if (!row || typeof row !== 'object') return false;
  const isActive = row.is_active !== false && row.isActive !== false;
  const salesType = String(row.sales_type ?? row.salesType ?? 'ready')
    .trim()
    .toLowerCase();
  const trackStock = row.track_stock !== false && row.trackStock !== false;
  const minStock = readProductMinStockValue(row);
  return isActive && salesType !== 'inactive' && trackStock && minStock > 0;
}

/**
 * Returns 'empty' | 'low' | 'safe' | null (null when untracked/inactive/min_stock<=0).
 */
export function classifyProductStockAlert(row) {
  if (!isTrackedActiveProduct(row)) return null;
  const stock = readProductStockValue(row);
  const minStock = readProductMinStockValue(row);
  if (stock <= 0) return 'empty';
  if (stock <= minStock) return 'low';
  return 'safe';
}

/**
 * Evaluates whether a realtime INSERT/UPDATE on `menu_items` should trigger
 * a stock pop-up, or resolve/close an existing alert.
 */
export function evaluateRealtimeProductStockEvent({
  eventType = 'UPDATE',
  prevStock = null,
  nextRow = null,
} = {}) {
  if (!nextRow) {
    return { trigger: false, resolve: false, severity: null };
  }

  const severity = classifyProductStockAlert(nextRow);
  if (severity === null || severity === 'safe') {
    return { trigger: false, resolve: true, severity };
  }

  const nextStock = readProductStockValue(nextRow);
  const minStock = readProductMinStockValue(nextRow);

  if (eventType === 'INSERT') {
    return {
      trigger: nextStock <= minStock,
      resolve: false,
      severity,
    };
  }

  // UPDATE: anti-spam — trigger only when stock actually dropped and is at/below minStock
  const hasPrev =
    prevStock !== null &&
    prevStock !== undefined &&
    Number.isFinite(Number(prevStock));
  if (!hasPrev) {
    return { trigger: false, resolve: false, severity };
  }

  const prevNumeric = Math.max(0, Math.round(Number(prevStock)));
  const dropped = nextStock < prevNumeric && nextStock <= minStock;

  return {
    trigger: dropped,
    resolve: false,
    severity,
  };
}

export function buildRealtimeStockPopupPayload(row, lang = 'ID') {
  if (!row) return null;
  const severity = classifyProductStockAlert(row);
  if (severity !== 'empty' && severity !== 'low') return null;

  const isId = lang !== 'EN';
  const stock = readProductStockValue(row);
  const minStock = readProductMinStockValue(row);
  const unit = String(row.unit || 'pcs').trim() || 'pcs';
  const name = String(row.name || (isId ? 'Produk' : 'Product')).trim();

  return {
    id: `stock-alert-${row.id}`,
    kind: 'stock',
    isSummary: false,
    productId: row.id,
    productName: name,
    severity,
    stock,
    minStock,
    unit,
    title:
      severity === 'empty'
        ? isId
          ? 'Stok Habis'
          : 'Out of Stock'
        : isId
          ? 'Stok Menipis'
          : 'Low Stock',
    detailText:
      severity === 'empty'
        ? isId
          ? `Habis (0 ${unit}) • Min ${minStock}`
          : `Out of stock (0 ${unit}) • Min ${minStock}`
        : isId
          ? `Sisa ${stock} ${unit} (Min ${minStock})`
          : `${stock} ${unit} left (Min ${minStock})`,
  };
}

/**
 * Builds at most ONE concise summary pop-up when a login session starts
 * and one or more products already have low/empty stock.
 */
export function buildSessionSummaryStockAlert(products = [], lang = 'ID') {
  const isId = lang !== 'EN';
  const list = Array.isArray(products) ? products : [];

  const lowProducts = list
    .map((prod) => {
      const severity = classifyProductStockAlert(prod);
      if (severity !== 'empty' && severity !== 'low') return null;
      return {
        id: prod.id,
        name: String(prod.name || 'Produk').trim(),
        stock: readProductStockValue(prod),
        minStock: readProductMinStockValue(prod),
        unit: String(prod.unit || 'pcs').trim() || 'pcs',
        severity,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.severity !== b.severity) {
        return a.severity === 'empty' ? -1 : 1;
      }
      return a.stock - b.stock;
    });

  if (lowProducts.length === 0) return null;

  if (lowProducts.length === 1) {
    const only = lowProducts[0];
    return {
      id: `stock-alert-${only.id}`,
      kind: 'stock',
      isSummary: false,
      productId: only.id,
      productName: only.name,
      severity: only.severity,
      stock: only.stock,
      minStock: only.minStock,
      unit: only.unit,
      title:
        only.severity === 'empty'
          ? isId
            ? 'Stok Habis'
            : 'Out of Stock'
          : isId
            ? 'Stok Menipis'
            : 'Low Stock',
      detailText:
        only.severity === 'empty'
          ? isId
            ? `Habis (0 ${only.unit}) • Min ${only.minStock}`
            : `Out of stock (0 ${only.unit}) • Min ${only.minStock}`
          : isId
            ? `Sisa ${only.stock} ${only.unit} (Min ${only.minStock})`
            : `${only.stock} ${only.unit} left (Min ${only.minStock})`,
    };
  }

  const hasEmpty = lowProducts.some((p) => p.severity === 'empty');
  const previewItems = lowProducts
    .slice(0, 2)
    .map((p) => `${p.name} (${p.stock} ${p.unit})`)
    .join(', ');
  const remainingCount = lowProducts.length - 2;
  const suffix =
    remainingCount > 0
      ? isId
        ? `, +${remainingCount} lainnya`
        : `, +${remainingCount} more`
      : '';

  return {
    id: 'stock-alert-session-summary',
    kind: 'stock',
    isSummary: true,
    productId: null,
    productName: isId
      ? `${lowProducts.length} produk perlu restok`
      : `${lowProducts.length} products need restock`,
    severity: hasEmpty ? 'empty' : 'low',
    count: lowProducts.length,
    title: hasEmpty
      ? isId
        ? 'Perhatian Stok Produk'
        : 'Product Stock Alert'
      : isId
        ? 'Stok Produk Menipis'
        : 'Low Product Stock',
    detailText: `${previewItems}${suffix}`,
  };
}

/**
 * Cleans up legacy "(Laci Kasir)" suffixes and verbose transaction phrasing
 * for display inside the Notification Bell popover.
 */
export function cleanNotificationCopy({ title = '', message = '' } = {}) {
  const cleanTitle = String(title || '')
    .replace(/\s*\(Laci Kasir\)/gi, '')
    .trim();

  let cleanMessage = String(message || '')
    .replace(/\s*\(Laci Kasir\)/gi, '')
    .trim();

  // Condense legacy: "Dana pemasukan sebesar Rp 18.000 via Tunai (INV-20261210-0004) telah tercatat."
  const legacyIncomeMatch = cleanMessage.match(
    /^Dana pemasukan sebesar\s+(Rp\s*[\d.,]+)\s+via\s+(.+?)\s*\(([^)]+)\)\s*telah tercatat\.?$/i,
  );
  if (legacyIncomeMatch) {
    const [, amountPart, methodPart, codePart] = legacyIncomeMatch;
    cleanMessage = `Penjualan ${amountPart.trim()} • ${methodPart.trim()} (${codePart.trim()})`;
  }

  return {
    title: cleanTitle,
    message: cleanMessage,
  };
}
