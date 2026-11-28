import { INVENTORY_OUTLET_CONTEXT } from '../constants/inventoryData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapGoodsReceiptFromDb,
  mapGoodsReceiptToDb,
  mapInventoryItemFromDb,
  mapPurchaseOrderFromDb,
  mapPurchaseOrderToDb,
  mapStockMovementFromDb,
  mapStockMovementToDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { formatRupiah } from '../utils/currency';
import {
  computeAdjustedStock,
  validatePurchaseOrderForm,
} from '../utils/stockValidation';
import {
  formatWibTimeOnly,
  getWibDateKey,
  toWibIsoString,
} from '../utils/transactionValidation';
import { getInventoryItems, getStockMovements } from './inventoryService';
import { pushSharedNotification } from './inventoryStorage';
import { getSupplierById, getSuppliers } from './supplierService';

export const PO_API_ENDPOINTS = {
  LIST: '/api/v1/purchase-orders',
  CREATE: '/api/v1/purchase-orders',
  DETAIL: '/api/v1/purchase-orders/:id',
  UPDATE: '/api/v1/purchase-orders/:id',
  RECEIVE: '/api/v1/purchase-orders/:id/receive',
  GOODS_RECEIPTS: '/api/v1/goods-receipts',
};

export const PURCHASE_ORDERS_UPDATED_EVENT =
  'pumpkinut:purchase-orders-updated';

const ACTIVE_PO_STATUSES = [
  'pending_approval',
  'ordered',
  'processing',
  'shipped',
  'partial_received',
];

const RECEIVABLE_PO_STATUSES = [
  'ordered',
  'processing',
  'shipped',
  'partial_received',
];

const ALLOWED_STATUS_TRANSITIONS = {
  draft: ['pending_approval', 'ordered', 'processing', 'cancelled'],
  pending_approval: ['ordered', 'processing', 'cancelled'],
  ordered: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['cancelled'],
  partial_received: [],
  received: [],
  cancelled: [],
};

function dispatchPurchaseOrdersUpdated(orders) {
  dbState.purchaseOrders = orders;
  emitDataSync('purchaseOrders');
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(PURCHASE_ORDERS_UPDATED_EVENT, { detail: orders }),
  );
}

export function buildSupplierSnapshot(supplier, fallbackName = '-') {
  if (!supplier) {
    return {
      id: '',
      code: '-',
      name: fallbackName,
      category: 'raw_material',
      contactPerson: '-',
      phone: '-',
      email: '-',
      address: '-',
      city: '-',
      province: '-',
    };
  }
  return {
    id: supplier.id,
    code: supplier.code || supplier.id,
    name: supplier.name,
    category: supplier.category || 'raw_material',
    contactPerson: supplier.contactPerson || '-',
    phone: supplier.phone || '-',
    email: supplier.email || '-',
    address: supplier.address || '-',
    city: supplier.city || '-',
    province: supplier.province || '-',
  };
}

function normalizePurchaseOrder(po, supplierMap = {}) {
  if (!po || typeof po !== 'object') return null;
  const masterSup = supplierMap[po.supplierId] || null;
  const snapshot =
    po.supplierSnapshot && po.supplierSnapshot.name
      ? po.supplierSnapshot
      : buildSupplierSnapshot(masterSup, po.supplierName || '-');

  const receiptHistory = Array.isArray(po.receiptHistory)
    ? po.receiptHistory.map((rcv, idx) => ({
        ...rcv,
        receiptNumber:
          rcv.receiptNumber ||
          `GRN-${String(po.orderDate || '20261115').replace(/-/g, '')}-${String(idx + 1).padStart(3, '0')}`,
        purchaseOrderId: rcv.purchaseOrderId || po.id,
        poNumber: rcv.poNumber || po.poNumber,
        supplierId: rcv.supplierId || po.supplierId,
      }))
    : [];

  return {
    ...po,
    supplierSnapshot: snapshot,
    supplierName: po.supplierName || snapshot.name,
    receiptHistory,
  };
}

export function getPurchaseOrders() {
  const suppliers = getSuppliers();
  const supplierMap = Object.fromEntries(suppliers.map((s) => [s.id, s]));
  const stored = Array.isArray(dbState.purchaseOrders)
    ? dbState.purchaseOrders
    : [];

  return stored
    .map((po) => normalizePurchaseOrder(po, supplierMap))
    .filter(Boolean)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
}

function backfillGoodsReceiptsFromOrders(orders) {
  const receipts = [];
  for (const po of orders) {
    const costByItemId = Object.fromEntries(
      (po.items || []).map((line) => [
        line.inventoryItemId,
        Number(line.unitCost) || 0,
      ]),
    );
    for (const rcv of po.receiptHistory || []) {
      const items = (rcv.items || []).map((line) => {
        const unitCost = Number(
          line.unitCost ?? costByItemId[line.inventoryItemId] ?? 0,
        );
        const qty = Number(line.quantity) || 0;
        return {
          ...line,
          unitCost,
          subtotal: Math.round(qty * unitCost),
        };
      });
      const totalQuantity = items.reduce(
        (sum, item) => sum + (Number(item.quantity) || 0),
        0,
      );
      const totalAmount = items.reduce(
        (sum, item) => sum + (Number(item.subtotal) || 0),
        0,
      );
      receipts.push({
        id: rcv.id,
        receiptNumber: rcv.receiptNumber,
        idempotencyKey: rcv.idempotencyKey || null,
        purchaseOrderId: po.id,
        poNumber: po.poNumber,
        outletId: po.outletId || dbState.activeOutletId || INVENTORY_OUTLET_CONTEXT.outletId,
        supplierId: po.supplierId,
        supplierName: po.supplierSnapshot?.name || po.supplierName,
        supplierSnapshot: po.supplierSnapshot,
        receivedDate:
          rcv.receivedDate || getWibDateKey(new Date(rcv.receivedAt)),
        receivedAt: rcv.receivedAt,
        actor: rcv.actor || INVENTORY_OUTLET_CONTEXT.actorName,
        notes: rcv.notes || '',
        items,
        totalQuantity: Number(totalQuantity.toFixed(2)),
        totalAmount,
        isDemoSeed: true,
      });
    }
  }
  return receipts.sort(
    (a, b) =>
      new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
  );
}

export function getGoodsReceipts() {
  const stored = Array.isArray(dbState.goodsReceipts)
    ? dbState.goodsReceipts
    : [];
  if (stored.length === 0) {
    const orders = getPurchaseOrders();
    if (orders.some((po) => (po.receiptHistory || []).length > 0)) {
      return backfillGoodsReceiptsFromOrders(orders);
    }
    return [];
  }
  return [...stored].sort(
    (a, b) =>
      new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
  );
}

export async function fetchPurchaseOrdersOverview() {
  const client = requireSupabaseClient();
  const [poRes, grRes] = await Promise.all([
    client.from('purchase_orders').select('*').order('created_at', { ascending: false }).limit(250),
    client.from('goods_receipts').select('*').order('received_at', { ascending: false }).limit(250),
  ]);
  const err = poRes.error || grRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat daftar Purchase Order dari database.',
        'Failed to load Purchase Orders from database.',
      ),
    );
  }
  const orders = (poRes.data || []).map(mapPurchaseOrderFromDb);
  const receipts = (grRes.data || []).map(mapGoodsReceiptFromDb);
  dbState.goodsReceipts = receipts;
  dispatchPurchaseOrdersUpdated(orders);
  return { purchaseOrders: getPurchaseOrders(), goodsReceipts: getGoodsReceipts() };
}

export function getGoodsReceiptsBySupplier(supplierId) {
  return getGoodsReceipts().filter((grn) => grn.supplierId === supplierId);
}

export function getGoodsReceiptsByPo(poId) {
  return getGoodsReceipts().filter((grn) => grn.purchaseOrderId === poId);
}

export function getPendingPoQuantitiesByItem(purchaseOrders = null) {
  const orders = purchaseOrders || getPurchaseOrders();
  const pendingMap = {};
  for (const po of orders) {
    if (!ACTIVE_PO_STATUSES.includes(po.status)) {
      continue;
    }
    for (const line of po.items || []) {
      const remaining = Math.max(
        0,
        (Number(line.orderedQty) || 0) - (Number(line.receivedQty) || 0),
      );
      if (remaining > 0) {
        pendingMap[line.inventoryItemId] =
          (pendingMap[line.inventoryItemId] || 0) + remaining;
      }
    }
  }
  return pendingMap;
}

function generatePoNumber(existingOrders) {
  const compactDate = getWibDateKey(new Date()).replace(/-/g, '');
  let seq = existingOrders.length + 1;
  const used = new Set(
    existingOrders.map((po) => String(po.poNumber || '').toUpperCase()),
  );
  let candidate = `PO-${compactDate}-${String(seq).padStart(3, '0')}`;
  while (used.has(candidate)) {
    seq += 1;
    candidate = `PO-${compactDate}-${String(seq).padStart(3, '0')}`;
  }
  return candidate;
}

function generateReceiptNumber(existingReceipts) {
  const compactDate = getWibDateKey(new Date()).replace(/-/g, '');
  let seq = existingReceipts.length + 1;
  const used = new Set(
    existingReceipts.map((grn) => String(grn.receiptNumber || '').toUpperCase()),
  );
  let candidate = `GRN-${compactDate}-${String(seq).padStart(3, '0')}`;
  while (used.has(candidate)) {
    seq += 1;
    candidate = `GRN-${compactDate}-${String(seq).padStart(3, '0')}`;
  }
  return candidate;
}

export async function createPurchaseOrder(
  payload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const validation = validatePurchaseOrderForm(payload, payload.lang || 'ID');
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data Purchase Order belum valid.');
  }

  const supplierObj = getSupplierById(payload.supplierId);
  if (!supplierObj) {
    throw new Error('Supplier tidak ditemukan pada Master Supplier.');
  }
  if (supplierObj.status !== 'active') {
    throw new Error(
      `Supplier "${supplierObj.name}" sedang berstatus nonaktif dan tidak dapat digunakan untuk membuat PO baru.`,
    );
  }

  const currentOrders = getPurchaseOrders();
  const poNumber =
    String(payload.poNumber ?? '').trim().toUpperCase() ||
    generatePoNumber(currentOrders);

  const duplicatePoNumber = currentOrders.some(
    (po) => String(po.poNumber || '').trim().toUpperCase() === poNumber,
  );
  if (duplicatePoNumber) {
    throw new Error(`Nomor PO "${poNumber}" sudah digunakan.`);
  }

  const inventoryItems = getInventoryItems();
  const invMap = Object.fromEntries(inventoryItems.map((i) => [i.id, i]));
  const nowIso = toWibIsoString();

  const poItems = payload.items.map((line) => {
    const invItem = invMap[line.inventoryItemId];
    if (!invItem) {
      throw new Error(
        `Item inventaris "${line.itemName || line.inventoryItemId}" tidak ditemukan.`,
      );
    }
    return {
      inventoryItemId: line.inventoryItemId,
      itemName: invItem.name,
      sku: invItem.sku,
      unit: invItem.unit,
      orderedQty: Number(line.orderedQty),
      receivedQty: 0,
      unitCost: Math.max(0, Math.round(Number(line.unitCost) || 0)),
    };
  });

  const totalCost = poItems.reduce(
    (sum, line) => sum + Math.round(line.orderedQty * line.unitCost),
    0,
  );
  const allowedInitialStatuses = [
    'draft',
    'pending_approval',
    'ordered',
    'processing',
  ];
  const initialStatus = allowedInitialStatuses.includes(payload.status)
    ? payload.status
    : 'ordered';

  const supplierSnapshot = buildSupplierSnapshot(supplierObj);

  const draft = {
    id: `${poNumber}-${String(Date.now()).slice(-3)}`,
    poNumber,
    outletId: dbState.activeOutletId || INVENTORY_OUTLET_CONTEXT.outletId,
    supplierId: supplierObj.id,
    supplierName: supplierObj.name,
    supplierSnapshot,
    orderDate: payload.orderDate,
    expectedDate: payload.expectedDate,
    status: initialStatus,
    notes: String(payload.notes ?? '').trim(),
    items: poItems,
    totalCost,
    receiptHistory: [],
    createdBy: actor,
  };

  const { data, error } = await client
    .from('purchase_orders')
    .insert(mapPurchaseOrderToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan Purchase Order ke database.',
        'Failed to save Purchase Order to database.',
      ),
    );
  }

  const created = mapPurchaseOrderFromDb(data);
  const nextOrders = [created, ...currentOrders];
  dispatchPurchaseOrdersUpdated(nextOrders);

  pushSharedNotification({
    id: `notif-po-${created.id}`,
    titleId: `PO Supplier Dibuat: ${created.poNumber}`,
    titleEn: `Supplier PO Created: ${created.poNumber}`,
    descId: `${created.supplierName} (${formatRupiah(created.totalCost, true)}). Stok bertambah setelah barang diterima.`,
    descEn: `${created.supplierName} (${formatRupiah(created.totalCost, true)}). Stock updates upon receipt confirmation.`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    purchaseOrder: created,
    purchaseOrders: nextOrders,
    endpoint: PO_API_ENDPOINTS.CREATE,
  };
}

export async function updatePurchaseOrderStatus(
  poId,
  nextStatus,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentOrders = getPurchaseOrders();
  const target = currentOrders.find((po) => po.id === poId);
  if (!target) {
    throw new Error('Purchase Order tidak ditemukan.');
  }
  if (nextStatus === 'received' || nextStatus === 'partial_received') {
    throw new Error(
      'Status penerimaan hanya dapat diperbarui melalui konfirmasi Penerimaan Barang.',
    );
  }
  const allowedNext = ALLOWED_STATUS_TRANSITIONS[target.status] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw new Error(
      `Perubahan status dari "${target.status}" ke "${nextStatus}" tidak diizinkan.`,
    );
  }

  const { data, error } = await client
    .from('purchase_orders')
    .update({ status: nextStatus, updated_by: actor })
    .eq('id', poId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui status Purchase Order di database.',
        'Failed to update Purchase Order status in database.',
      ),
    );
  }

  const updated = mapPurchaseOrderFromDb(data);
  const nextOrders = currentOrders.map((po) => (po.id === poId ? updated : po));
  dispatchPurchaseOrdersUpdated(nextOrders);

  return {
    purchaseOrder: updated,
    purchaseOrders: nextOrders,
    endpoint: PO_API_ENDPOINTS.UPDATE,
  };
}

export async function receivePurchaseOrder(
  poId,
  receivedQuantitiesMap = {},
  optionsOrNotes = '',
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();

  const options =
    typeof optionsOrNotes === 'string'
      ? { notes: optionsOrNotes }
      : optionsOrNotes && typeof optionsOrNotes === 'object'
        ? optionsOrNotes
        : {};
  const notes = String(options.notes ?? '').trim();
  const receiptDate = options.receiptDate || getWibDateKey(new Date());
  const idempotencyKey = options.idempotencyKey
    ? String(options.idempotencyKey).trim()
    : null;

  const currentOrders = getPurchaseOrders();
  const currentInventory = getInventoryItems();
  const currentMovements = getStockMovements();
  const currentReceipts = getGoodsReceipts();

  const targetPo = currentOrders.find((po) => po.id === poId);
  if (!targetPo) {
    throw new Error('Purchase Order tidak ditemukan.');
  }
  if (!RECEIVABLE_PO_STATUSES.includes(targetPo.status)) {
    throw new Error(
      'PO ini sudah selesai diterima, dibatalkan, atau belum berstatus aktif untuk penerimaan barang.',
    );
  }

  if (idempotencyKey) {
    const duplicateInReceipts = currentReceipts.some(
      (grn) => grn.idempotencyKey && grn.idempotencyKey === idempotencyKey,
    );
    const duplicateInPo = (targetPo.receiptHistory || []).some(
      (rcv) => rcv.idempotencyKey && rcv.idempotencyKey === idempotencyKey,
    );
    if (duplicateInReceipts || duplicateInPo) {
      throw new Error(
        'Transaksi penerimaan barang ini sudah dikonfirmasi sebelumnya (duplikasi dicegah).',
      );
    }
  }

  const poItemIdSet = new Set(
    (targetPo.items || []).map((line) => line.inventoryItemId),
  );
  for (const submittedItemId of Object.keys(receivedQuantitiesMap || {})) {
    if (!poItemIdSet.has(submittedItemId)) {
      throw new Error(
        'Item yang diterima harus sesuai dengan daftar item pada Purchase Order terkait.',
      );
    }
  }

  const invMap = Object.fromEntries(currentInventory.map((i) => [i.id, i]));
  const receiptLines = [];

  for (const line of targetPo.items || []) {
    const remaining = Math.max(
      0,
      Number((line.orderedQty - (line.receivedQty || 0)).toFixed(4)),
    );
    const requestedQty =
      receivedQuantitiesMap[line.inventoryItemId] !== undefined
        ? Number(receivedQuantitiesMap[line.inventoryItemId])
        : remaining;

    if (!Number.isFinite(requestedQty) || requestedQty < 0) {
      throw new Error(
        `Jumlah diterima untuk ${line.itemName} tidak valid.`,
      );
    }
    if (requestedQty > remaining) {
      throw new Error(
        `Jumlah diterima (${requestedQty} ${line.unit}) melebihi sisa pesanan PO (${remaining} ${line.unit}) untuk ${line.itemName}.`,
      );
    }
    if (requestedQty > 0) {
      if (!invMap[line.inventoryItemId]) {
        throw new Error(
          `Item inventaris "${line.itemName}" tidak ditemukan di gudang.`,
        );
      }
      receiptLines.push({
        ...line,
        receiveNowQty: Number(requestedQty.toFixed(4)),
      });
    }
  }

  if (receiptLines.length === 0) {
    throw new Error('Masukkan minimal 1 jumlah barang yang diterima.');
  }

  const nowIso = toWibIsoString();
  const receiptId = `RCV-${Date.now()}`;
  const receiptNumber = generateReceiptNumber(currentReceipts);
  const supplierDisplayName =
    targetPo.supplierSnapshot?.name || targetPo.supplierName;

  const updatedInvRows = [];
  const newMovementsDraft = [];

  receiptLines.forEach((rLine, idx) => {
    const invTarget = invMap[rLine.inventoryItemId];
    const computed = computeAdjustedStock(
      invTarget,
      'purchase_in',
      rLine.receiveNowQty,
      rLine.unit,
    );
    if (!computed.valid) {
      throw new Error(
        `Gagal menghitung mutasi stok masuk untuk ${rLine.itemName}.`,
      );
    }

    updatedInvRows.push({
      id: invTarget.id,
      patch: {
        quantity: computed.stockAfter,
        ...(rLine.unitCost >= 0
          ? { cost_per_unit: Math.round(Number(rLine.unitCost)) }
          : {}),
        received_date: receiptDate,
        updated_by: actor,
      },
    });

    const compactDate = nowIso.slice(0, 10).replace(/-/g, '');
    const seq = String(currentMovements.length + idx + 1).padStart(3, '0');
    newMovementsDraft.push({
      id: `MOV-${compactDate}-${seq}${idx}`,
      outletId: targetPo.outletId || dbState.activeOutletId || 'OUTLET-001',
      inventoryItemId: invTarget.id,
      itemName: invTarget.name,
      itemSku: invTarget.sku,
      type: 'purchase_in',
      quantity: computed.convertedQty,
      unit: invTarget.unit,
      stockBefore: invTarget.quantity,
      stockAfter: computed.stockAfter,
      reason: `Penerimaan ${receiptNumber} PO ${targetPo.poNumber} (${supplierDisplayName})`,
      referenceId: receiptNumber,
      purchaseOrderId: targetPo.id,
      poNumber: targetPo.poNumber,
      goodsReceiptId: receiptId,
      receiptNumber,
      supplierId: targetPo.supplierId,
      createdBy: actor,
      createdAt: nowIso,
    });
  });

  const updatedItems = targetPo.items.map((line) => {
    const match = receiptLines.find(
      (r) => r.inventoryItemId === line.inventoryItemId,
    );
    if (!match) return line;
    return {
      ...line,
      receivedQty: Number(
        ((line.receivedQty || 0) + match.receiveNowQty).toFixed(4),
      ),
    };
  });

  const allReceived = updatedItems.every(
    (line) => (line.receivedQty || 0) >= line.orderedQty,
  );
  const nextStatus = allReceived ? 'received' : 'partial_received';

  const receiptItems = receiptLines.map((r) => ({
    inventoryItemId: r.inventoryItemId,
    itemName: r.itemName,
    sku: r.sku,
    quantity: r.receiveNowQty,
    unit: r.unit,
    unitCost: r.unitCost,
    subtotal: Math.round(r.receiveNowQty * r.unitCost),
  }));
  const totalQuantity = Number(
    receiptItems
      .reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
      .toFixed(2),
  );
  const totalAmount = receiptItems.reduce(
    (sum, item) => sum + (Number(item.subtotal) || 0),
    0,
  );

  const receiptNotes =
    notes ||
    (allReceived
      ? 'Seluruh barang PO diterima lengkap dan masuk stok.'
      : 'Penerimaan barang sebagian dicatat ke stok.');

  const receiptEntry = {
    id: receiptId,
    receiptNumber,
    idempotencyKey,
    purchaseOrderId: targetPo.id,
    poNumber: targetPo.poNumber,
    supplierId: targetPo.supplierId,
    receivedDate: receiptDate,
    receivedAt: nowIso,
    actor,
    notes: receiptNotes,
    items: receiptItems,
  };

  const goodsReceiptRecord = {
    ...receiptEntry,
    outletId: targetPo.outletId || dbState.activeOutletId || INVENTORY_OUTLET_CONTEXT.outletId,
    supplierName: supplierDisplayName,
    supplierSnapshot: targetPo.supplierSnapshot,
    totalQuantity,
    totalAmount,
    isDemoSeed: false,
  };

  const nextReceiptHistory = [receiptEntry, ...(targetPo.receiptHistory || [])];

  // Persist updates to Supabase
  const invUpdateResults = await Promise.all(
    updatedInvRows.map((entry) =>
      client
        .from('inventory_items')
        .update(entry.patch)
        .eq('id', entry.id)
        .select('*')
        .single(),
    ),
  );
  const invErr = invUpdateResults.find((r) => r.error)?.error;
  if (invErr) {
    throw new Error(
      formatSupabaseError(
        invErr,
        'Gagal memperbarui stok gudang saat penerimaan PO.',
        'Failed to update warehouse stock during PO receipt.',
      ),
    );
  }

  const [movInsertRes, grInsertRes, poUpdateRes] = await Promise.all([
    client
      .from('stock_movements')
      .insert(newMovementsDraft.map(mapStockMovementToDb))
      .select('*'),
    client
      .from('goods_receipts')
      .insert(mapGoodsReceiptToDb(goodsReceiptRecord))
      .select('*')
      .single(),
    client
      .from('purchase_orders')
      .update({
        status: nextStatus,
        items: updatedItems,
        receipt_history: nextReceiptHistory,
        updated_by: actor,
      })
      .eq('id', poId)
      .select('*')
      .single(),
  ]);

  const txErr = movInsertRes.error || grInsertRes.error || poUpdateRes.error;
  if (txErr) {
    throw new Error(
      formatSupabaseError(
        txErr,
        'Gagal mencatat dokumen penerimaan PO ke database.',
        'Failed to save PO goods receipt record to database.',
      ),
    );
  }

  const updatedInvMap = Object.fromEntries(
    invUpdateResults.map((r) => {
      const m = mapInventoryItemFromDb(r.data);
      return [m.id, m];
    }),
  );
  const nextItems = currentInventory.map((item) => updatedInvMap[item.id] || item);
  const nextMovements = [
    ...(movInsertRes.data || []).map(mapStockMovementFromDb),
    ...currentMovements,
  ];
  const savedReceipt = mapGoodsReceiptFromDb(grInsertRes.data);
  const nextReceipts = [savedReceipt, ...currentReceipts];
  const updatedPo = mapPurchaseOrderFromDb(poUpdateRes.data);
  const nextOrders = currentOrders.map((po) =>
    po.id === poId ? updatedPo : po,
  );

  dbState.inventoryItems = nextItems;
  dbState.stockMovements = nextMovements;
  dbState.goodsReceipts = nextReceipts;
  dispatchPurchaseOrdersUpdated(nextOrders);

  pushSharedNotification({
    id: `notif-po-rcv-${targetPo.id}-${Date.now()}`,
    titleId: `Barang PO Diterima: ${receiptNumber}`,
    titleEn: `PO Goods Received: ${receiptNumber}`,
    descId: `${receiptLines.length} item dari ${supplierDisplayName} (${targetPo.poNumber}) masuk ke stok inventaris.`,
    descEn: `${receiptLines.length} item(s) from ${supplierDisplayName} (${targetPo.poNumber}) added to inventory stock.`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'success',
  });

  return {
    purchaseOrder: updatedPo,
    purchaseOrders: nextOrders,
    goodsReceipt: savedReceipt,
    goodsReceipts: nextReceipts,
    items: nextItems,
    endpoint: PO_API_ENDPOINTS.RECEIVE,
  };
}

export function getSupplierPurchaseFinanceSummary(bounds = null) {
  const suppliers = getSuppliers();
  const orders = getPurchaseOrders();
  const receipts = getGoodsReceipts();

  const inBounds = (dateStr) => {
    if (!bounds || !Number.isFinite(bounds.startMs) || !Number.isFinite(bounds.endMs)) {
      return true;
    }
    const ts = Date.parse(dateStr);
    if (!Number.isFinite(ts)) return true;
    return ts >= bounds.startMs && ts <= bounds.endMs;
  };

  const scopedOrders = orders.filter((po) =>
    inBounds(po.createdAt || `${po.orderDate}T12:00:00+07:00`),
  );
  const scopedReceipts = receipts.filter((grn) =>
    inBounds(grn.receivedAt || `${grn.receivedDate}T12:00:00+07:00`),
  );

  let nonCancelledCount = 0;
  let activePoCount = 0;
  let totalPurchaseValue = 0;
  for (const po of scopedOrders) {
    if (po.status === 'cancelled') continue;
    nonCancelledCount += 1;
    totalPurchaseValue += Math.max(0, Math.round(Number(po.totalCost) || 0));
    if (po.status !== 'received') activePoCount += 1;
  }

  let totalReceivedValue = 0;
  let liveReceivedValue = 0;
  for (const grn of scopedReceipts) {
    const amt = Math.max(0, Math.round(Number(grn.totalAmount) || 0));
    totalReceivedValue += amt;
    if (!grn.isDemoSeed) liveReceivedValue += amt;
  }

  return {
    totalSuppliers: suppliers.length,
    activeSuppliers: suppliers.filter((s) => s.status === 'active').length,
    totalPoCount: nonCancelledCount,
    activePoCount,
    totalPurchaseValue,
    totalReceivedValue,
    liveReceivedValue,
    receiptCount: scopedReceipts.length,
  };
}
