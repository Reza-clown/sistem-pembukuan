import { SUPPLIER_CATEGORIES } from '../constants/supplierData';

const CODE_PATTERN = /^[A-Za-z0-9\-_]{3,24}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_ALLOWED_PATTERN = /^[0-9+\-\s()]+$/;
const VALID_CATEGORIES = new Set(SUPPLIER_CATEGORIES.map((c) => c.id));

export function generateNextSupplierCode(suppliers = []) {
  let maxNumber = 0;
  for (const sup of suppliers) {
    const match = String(sup?.code || sup?.id || '').match(/(\d+)$/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNumber) {
        maxNumber = parsed;
      }
    }
  }
  const existingCodes = new Set(
    suppliers.map((s) => String(s?.code || '').trim().toUpperCase()),
  );
  let nextNum = Math.max(maxNumber + 1, suppliers.length + 1);
  let candidate = `SUP-${String(nextNum).padStart(3, '0')}`;
  while (existingCodes.has(candidate)) {
    nextNum += 1;
    candidate = `SUP-${String(nextNum).padStart(3, '0')}`;
  }
  return candidate;
}

export function isSupplierCodeUnique(
  code,
  existingSuppliers = [],
  excludeId = null,
) {
  const normalized = String(code ?? '').trim().toUpperCase();
  if (!normalized) return false;
  return !existingSuppliers.some(
    (item) =>
      item.id !== excludeId &&
      String(item.code ?? '').trim().toUpperCase() === normalized,
  );
}

export function validateSupplierForm(
  formData,
  existingSuppliers = [],
  lang = 'ID',
) {
  const errors = {};
  const isId = lang === 'ID';

  const code = String(formData.code ?? '').trim().toUpperCase();
  if (!code) {
    errors.code = isId
      ? 'Kode supplier wajib diisi.'
      : 'Supplier code is required.';
  } else if (!CODE_PATTERN.test(code)) {
    errors.code = isId
      ? 'Kode supplier hanya boleh huruf, angka, tanda hubung (-), atau garis bawah (3-24 karakter).'
      : 'Supplier code may only contain letters, numbers, hyphens, or underscores (3-24 chars).';
  } else if (
    !isSupplierCodeUnique(code, existingSuppliers, formData.id || null)
  ) {
    errors.code = isId
      ? `Kode supplier "${code}" sudah terdaftar. Gunakan kode lain yang unik.`
      : `Supplier code "${code}" is already in use.`;
  }

  const name = String(formData.name ?? '').trim();
  if (!name) {
    errors.name = isId
      ? 'Nama supplier wajib diisi.'
      : 'Supplier name is required.';
  } else if (name.length < 2) {
    errors.name = isId
      ? 'Nama supplier minimal 2 karakter.'
      : 'Supplier name must be at least 2 characters.';
  }

  if (formData.category && !VALID_CATEGORIES.has(formData.category)) {
    errors.category = isId
      ? 'Pilih kategori supplier yang valid.'
      : 'Select a valid supplier category.';
  }

  const email = String(formData.email ?? '').trim();
  if (email && !EMAIL_PATTERN.test(email)) {
    errors.email = isId
      ? 'Format email supplier tidak valid (contoh: order@pemasok.id).'
      : 'Invalid supplier email format.';
  }

  const phone = String(formData.phone ?? '').trim();
  if (phone) {
    const digits = phone.replace(/\D/g, '');
    if (
      !PHONE_ALLOWED_PATTERN.test(phone) ||
      digits.length < 8 ||
      digits.length > 15
    ) {
      errors.phone = isId
        ? 'Nomor telepon tidak valid (gunakan 8-15 digit angka, boleh disertai spasi atau -).'
        : 'Invalid phone number (use 8-15 digits, spaces or hyphens allowed).';
    }
  }

  const npwp = String(formData.npwp ?? '').trim();
  if (npwp) {
    const npwpDigits = npwp.replace(/\D/g, '');
    if (npwpDigits.length !== 15 && npwpDigits.length !== 16) {
      errors.npwp = isId
        ? 'NPWP harus terdiri dari 15 atau 16 digit angka.'
        : 'NPWP must contain 15 or 16 digits.';
    }
  }

  const bankAcc = String(formData.bankAccountNumber ?? '').trim();
  if (bankAcc) {
    const accDigits = bankAcc.replace(/[\s-]/g, '');
    if (!/^\d{5,24}$/.test(accDigits)) {
      errors.bankAccountNumber = isId
        ? 'Nomor rekening harus berisi 5 hingga 24 digit angka.'
        : 'Bank account number must contain 5 to 24 digits.';
    }
  }

  if (
    formData.status &&
    formData.status !== 'active' &&
    formData.status !== 'inactive'
  ) {
    errors.status = isId
      ? 'Status supplier harus Aktif atau Nonaktif.'
      : 'Supplier status must be Active or Inactive.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeSupplierMetrics(
  supplierId,
  purchaseOrders = [],
  goodsReceipts = [],
  inventoryItems = [],
) {
  const supplierOrders = purchaseOrders.filter(
    (po) => po.supplierId === supplierId,
  );
  const supplierReceipts = goodsReceipts.filter(
    (grn) => grn.supplierId === supplierId,
  );
  const linkedInventoryCount = inventoryItems.filter(
    (item) => item.supplierId === supplierId,
  ).length;

  let activePoCount = 0;
  let completedPoCount = 0;
  let cancelledPoCount = 0;
  let totalPurchaseValue = 0;
  let totalOrderedQty = 0;
  let totalReceivedQty = 0;
  let lastOrderDate = null;

  for (const po of supplierOrders) {
    if (po.status === 'cancelled') {
      cancelledPoCount += 1;
      continue;
    }
    if (po.status === 'received') {
      completedPoCount += 1;
    } else {
      activePoCount += 1;
    }

    totalPurchaseValue += Math.max(0, Math.round(Number(po.totalCost) || 0));

    if (!lastOrderDate || String(po.orderDate || '') > lastOrderDate) {
      lastOrderDate = po.orderDate || null;
    }

    for (const line of po.items || []) {
      totalOrderedQty += Math.max(0, Number(line.orderedQty) || 0);
      totalReceivedQty += Math.max(0, Number(line.receivedQty) || 0);
    }
  }

  let totalReceivedValue = 0;
  let lastReceiptDate = null;
  for (const grn of supplierReceipts) {
    totalReceivedValue += Math.max(0, Math.round(Number(grn.totalAmount) || 0));
    const recDate = grn.receivedDate || String(grn.receivedAt || '').slice(0, 10);
    if (recDate && (!lastReceiptDate || recDate > lastReceiptDate)) {
      lastReceiptDate = recDate;
    }
  }

  return {
    totalPo: supplierOrders.length,
    activePoCount,
    completedPoCount,
    cancelledPoCount,
    totalPurchaseValue,
    totalReceivedValue,
    totalOrderedQty: Number(totalOrderedQty.toFixed(2)),
    totalReceivedQty: Number(totalReceivedQty.toFixed(2)),
    linkedInventoryCount,
    lastOrderDate,
    lastReceiptDate,
    receiptCount: supplierReceipts.length,
    canHardDelete: supplierOrders.length === 0 && linkedInventoryCount === 0,
  };
}

export function computeGlobalSupplierKpis(
  suppliers = [],
  purchaseOrders = [],
  goodsReceipts = [],
) {
  let activeSuppliers = 0;
  let inactiveSuppliers = 0;
  const byCategory = {
    raw_material: 0,
    packaging: 0,
    both: 0,
    other: 0,
  };

  for (const sup of suppliers) {
    if (sup.status === 'inactive') inactiveSuppliers += 1;
    else activeSuppliers += 1;
    const cat = byCategory[sup.category] !== undefined ? sup.category : 'other';
    byCategory[cat] += 1;
  }

  let activePurchaseOrders = 0;
  let completedPurchaseOrders = 0;
  let nonCancelledPurchaseOrders = 0;
  let totalPurchaseValue = 0;

  for (const po of purchaseOrders) {
    if (po.status === 'cancelled') continue;
    nonCancelledPurchaseOrders += 1;
    totalPurchaseValue += Math.max(0, Math.round(Number(po.totalCost) || 0));
    if (po.status === 'received') completedPurchaseOrders += 1;
    else activePurchaseOrders += 1;
  }

  let totalReceivedValue = 0;
  for (const grn of goodsReceipts) {
    totalReceivedValue += Math.max(0, Math.round(Number(grn.totalAmount) || 0));
  }

  return {
    totalSuppliers: suppliers.length,
    activeSuppliers,
    inactiveSuppliers,
    byCategory,
    totalPurchaseOrders: purchaseOrders.length,
    nonCancelledPurchaseOrders,
    activePurchaseOrders,
    completedPurchaseOrders,
    totalPurchaseValue,
    totalReceivedValue,
  };
}
