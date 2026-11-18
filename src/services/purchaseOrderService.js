import {
  INITIAL_PURCHASE_ORDERS,
  INITIAL_SUPPLIERS,
  INVENTORY_OUTLET_CONTEXT,
} from '../constants/inventoryData';
import { formatRupiah } from '../utils/currency';
import { validatePurchaseOrderForm } from '../utils/stockValidation';
import { formatWibTimeOnly, getWibDateKey, toWibIsoString } from '../utils/transactionValidation';
import { getInventoryItems, recordStockAdjustment } from './inventoryService';
import {
  pushSharedNotification,
  readJsonStorage,
  STORAGE_KEYS,
  writeJsonStorage,
} from './inventoryStorage';

export const PO_API_ENDPOINTS = {
  LIST: '/api/v1/purchase-orders',
  CREATE: '/api/v1/purchase-orders',
  DETAIL: '/api/v1/purchase-orders/:id',
  UPDATE: '/api/v1/purchase-orders/:id',
  RECEIVE: '/api/v1/purchase-orders/:id/receive',
};

export function getPurchaseOrders() {
  const stored = readJsonStorage(STORAGE_KEYS.PURCHASE_ORDERS, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(STORAGE_KEYS.PURCHASE_ORDERS, INITIAL_PURCHASE_ORDERS);
    return INITIAL_PURCHASE_ORDERS;
  }
  return [...stored].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function getPendingPoQuantitiesByItem(purchaseOrders = null) {
  const orders = purchaseOrders || getPurchaseOrders();
  const pendingMap = {};
  for (const po of orders) {
    if (!['pending_approval', 'ordered', 'partial_received'].includes(po.status)) {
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
  const seq = String(existingOrders.length + 1).padStart(3, '0');
  return `PO-${compactDate}-${seq}`;
}

export async function createPurchaseOrder(
  payload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const validation = validatePurchaseOrderForm(payload, payload.lang || 'ID');
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data Purchase Order belum valid.');
  }

  const currentOrders = getPurchaseOrders();
  const inventoryItems = getInventoryItems();
  const invMap = Object.fromEntries(inventoryItems.map((i) => [i.id, i]));
  const supplierObj = INITIAL_SUPPLIERS.find((s) => s.id === payload.supplierId);
  const nowIso = toWibIsoString();

  const poItems = payload.items.map((line) => {
    const invItem = invMap[line.inventoryItemId];
    return {
      inventoryItemId: line.inventoryItemId,
      itemName: invItem?.name || line.itemName || 'Bahan Baku',
      sku: invItem?.sku || line.sku || '-',
      unit: invItem?.unit || line.unit || 'pcs',
      orderedQty: Number(line.orderedQty),
      receivedQty: 0,
      unitCost: Math.max(0, Math.round(Number(line.unitCost) || 0)),
    };
  });

  const totalCost = poItems.reduce(
    (sum, line) => sum + Math.round(line.orderedQty * line.unitCost),
    0,
  );
  const poNumber =
    String(payload.poNumber ?? '').trim() || generatePoNumber(currentOrders);

  // Creating a PO never increments inventory stock; stock updates only during receivePurchaseOrder.
  const created = {
    id: `${poNumber}-${String(Date.now()).slice(-3)}`,
    poNumber,
    outletId: INVENTORY_OUTLET_CONTEXT.outletId,
    supplierId: payload.supplierId || 'SUP-001',
    supplierName:
      supplierObj?.name || String(payload.supplierName ?? '').trim() || '-',
    orderDate: payload.orderDate,
    expectedDate: payload.expectedDate,
    status: payload.status || 'ordered',
    notes: String(payload.notes ?? '').trim(),
    items: poItems,
    totalCost,
    receiptHistory: [],
    createdBy: actor,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const nextOrders = [created, ...currentOrders];
  writeJsonStorage(STORAGE_KEYS.PURCHASE_ORDERS, nextOrders);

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
  await new Promise((resolve) => setTimeout(resolve, 130));
  const currentOrders = getPurchaseOrders();
  const target = currentOrders.find((po) => po.id === poId);
  if (!target) {
    throw new Error('Purchase Order tidak ditemukan.');
  }
  if (target.status === 'received') {
    throw new Error('PO yang sudah diterima penuh tidak dapat diubah statusnya.');
  }

  const nowIso = toWibIsoString();
  const updated = {
    ...target,
    status: nextStatus,
    updatedAt: nowIso,
    updatedBy: actor,
  };
  const nextOrders = currentOrders.map((po) => (po.id === poId ? updated : po));
  writeJsonStorage(STORAGE_KEYS.PURCHASE_ORDERS, nextOrders);

  return {
    purchaseOrder: updated,
    purchaseOrders: nextOrders,
    endpoint: PO_API_ENDPOINTS.UPDATE,
  };
}

export async function receivePurchaseOrder(
  poId,
  receivedQuantitiesMap = {},
  notes = '',
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const currentOrders = getPurchaseOrders();
  const targetPo = currentOrders.find((po) => po.id === poId);
  if (!targetPo) {
    throw new Error('Purchase Order tidak ditemukan.');
  }
  if (targetPo.status === 'cancelled' || targetPo.status === 'received') {
    throw new Error('PO ini sudah selesai atau dibatalkan.');
  }

  const receiptLines = [];
  for (const line of targetPo.items || []) {
    const remaining = Math.max(0, line.orderedQty - (line.receivedQty || 0));
    const requestedQty =
      receivedQuantitiesMap[line.inventoryItemId] !== undefined
        ? Number(receivedQuantitiesMap[line.inventoryItemId])
        : remaining;

    if (!Number.isFinite(requestedQty) || requestedQty < 0) {
      throw new Error(`Jumlah diterima untuk ${line.itemName} tidak valid.`);
    }
    if (requestedQty > remaining) {
      throw new Error(
        `Jumlah diterima (${requestedQty} ${line.unit}) melebihi sisa pesanan PO (${remaining} ${line.unit}) untuk ${line.itemName}.`,
      );
    }
    if (requestedQty > 0) {
      receiptLines.push({
        ...line,
        receiveNowQty: requestedQty,
      });
    }
  }

  if (receiptLines.length === 0) {
    throw new Error('Masukkan minimal 1 jumlah barang yang diterima.');
  }

  for (const rLine of receiptLines) {
    await recordStockAdjustment(
      rLine.inventoryItemId,
      {
        type: 'purchase_in',
        quantity: rLine.receiveNowQty,
        unit: rLine.unit,
        reason: `Penerimaan barang PO ${targetPo.poNumber} (${targetPo.supplierName})`,
        referenceId: targetPo.poNumber,
        overrideCostPerUnit: rLine.unitCost,
      },
      actor,
    );
  }

  const nowIso = toWibIsoString();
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

  const receiptEntry = {
    id: `RCV-${Date.now()}`,
    receivedAt: nowIso,
    actor,
    notes:
      String(notes ?? '').trim() ||
      (allReceived
        ? 'Seluruh barang PO diterima lengkap dan masuk stok.'
        : 'Penerimaan barang sebagian dicatat ke stok.'),
    items: receiptLines.map((r) => ({
      inventoryItemId: r.inventoryItemId,
      itemName: r.itemName,
      quantity: r.receiveNowQty,
      unit: r.unit,
    })),
  };

  const updatedPo = {
    ...targetPo,
    status: nextStatus,
    items: updatedItems,
    receiptHistory: [receiptEntry, ...(targetPo.receiptHistory || [])],
    updatedAt: nowIso,
    updatedBy: actor,
  };

  const nextOrders = currentOrders.map((po) =>
    po.id === poId ? updatedPo : po,
  );
  writeJsonStorage(STORAGE_KEYS.PURCHASE_ORDERS, nextOrders);

  pushSharedNotification({
    id: `notif-po-rcv-${targetPo.id}-${Date.now()}`,
    titleId: `Barang PO Diterima: ${targetPo.poNumber}`,
    titleEn: `PO Goods Received: ${targetPo.poNumber}`,
    descId: `${receiptLines.length} item dari ${targetPo.supplierName} masuk ke stok inventaris.`,
    descEn: `${receiptLines.length} item(s) from ${targetPo.supplierName} added to inventory stock.`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'success',
  });

  return {
    purchaseOrder: updatedPo,
    purchaseOrders: nextOrders,
    items: getInventoryItems(),
    endpoint: PO_API_ENDPOINTS.RECEIVE,
  };
}
