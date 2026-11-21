import {
  areUnitsCompatible,
  convertUnitQuantity,
  getUnitFamily,
} from './inventoryCalculations';
import { validateProductImageUrl } from './productImageValidation';

const SKU_PATTERN = /^[A-Za-z0-9\-_]{3,24}$/;

export function isSkuUniqueInOutlet(
  sku,
  outletId,
  existingProducts = [],
  existingInventory = [],
  excludeId = null,
) {
  const normalized = String(sku ?? '').trim().toLowerCase();
  if (!normalized) return false;

  const usedInProducts = existingProducts.some(
    (item) =>
      item.id !== excludeId &&
      (item.outletId || 'OUTLET-001') === outletId &&
      String(item.sku ?? '').trim().toLowerCase() === normalized,
  );
  if (usedInProducts) return false;

  const usedInInventory = existingInventory.some(
    (item) =>
      item.id !== excludeId &&
      (item.outletId || 'OUTLET-001') === outletId &&
      String(item.sku ?? '').trim().toLowerCase() === normalized,
  );
  return !usedInInventory;
}

export function validateProductForm(
  formData,
  existingProducts = [],
  existingInventory = [],
  outletId = 'OUTLET-001',
  lang = 'ID',
) {
  const errors = {};
  const isId = lang === 'ID';

  const name = String(formData.name ?? '').trim();
  if (!name) {
    errors.name = isId ? 'Nama menu wajib diisi.' : 'Menu name is required.';
  } else if (name.length < 3) {
    errors.name = isId
      ? 'Nama menu minimal 3 karakter.'
      : 'Menu name must be at least 3 characters.';
  }

  const sku = String(formData.sku ?? '').trim();
  if (!sku) {
    errors.sku = isId ? 'Kode SKU menu wajib diisi.' : 'Menu SKU is required.';
  } else if (!SKU_PATTERN.test(sku)) {
    errors.sku = isId
      ? 'SKU hanya boleh huruf, angka, tanda hubung (-), atau garis bawah (3-24 karakter).'
      : 'SKU may only contain letters, numbers, hyphens, or underscores (3-24 chars).';
  } else if (
    !isSkuUniqueInOutlet(
      sku,
      outletId,
      existingProducts,
      existingInventory,
      formData.id,
    )
  ) {
    errors.sku = isId
      ? `Kode SKU "${sku}" sudah digunakan di gerai ini.`
      : `SKU "${sku}" is already used in this outlet.`;
  }

  if (!formData.categoryId) {
    errors.categoryId = isId
      ? 'Kategori menu wajib dipilih.'
      : 'Menu category is required.';
  }

  const sellingPrice = Number(formData.sellingPrice);
  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) {
    errors.sellingPrice = isId
      ? 'Harga jual harus lebih besar dari Rp0.'
      : 'Selling price must be greater than Rp0.';
  }

  const manualHpp = Number(formData.hpp);
  if (!Number.isFinite(manualHpp) || manualHpp < 0) {
    errors.hpp = isId
      ? 'Estimasi HPP tidak boleh bernilai negatif.'
      : 'Estimated COGS cannot be negative.';
  }

  if (!['ready', 'preorder', 'inactive'].includes(formData.salesType)) {
    errors.salesType = isId
      ? 'Pilih jenis penjualan menu yang valid.'
      : 'Select a valid sales type.';
  }

  const shouldValidateUrl =
    formData.imageSource === 'url' ||
    (!formData.imageSource && String(formData.photoUrl ?? '').trim().length > 0);
  if (shouldValidateUrl) {
    const urlCheck = validateProductImageUrl(formData.photoUrl, lang);
    if (!urlCheck.isValid) {
      errors.photoUrl = urlCheck.error;
    }
  }

  if (Array.isArray(formData.recipeIngredients) && formData.recipeIngredients.length > 0) {
    for (const ing of formData.recipeIngredients) {
      const qty = Number(ing.quantity);
      if (!ing.inventoryItemId || !Number.isFinite(qty) || qty <= 0) {
        errors.recipeIngredients = isId
          ? 'Setiap bahan pada resep wajib dipilih dengan takaran lebih dari 0.'
          : 'Every recipe ingredient requires a valid item and quantity above 0.';
        break;
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateMaterialForm(
  formData,
  existingProducts = [],
  existingInventory = [],
  outletId = 'OUTLET-001',
  lang = 'ID',
) {
  const errors = {};
  const isId = lang === 'ID';

  const name = String(formData.name ?? '').trim();
  if (!name) {
    errors.name = isId
      ? 'Nama bahan atau kemasan wajib diisi.'
      : 'Material or packaging name is required.';
  } else if (name.length < 2) {
    errors.name = isId
      ? 'Nama item minimal 2 karakter.'
      : 'Item name must be at least 2 characters.';
  }

  const sku = String(formData.sku ?? '').trim();
  if (!sku) {
    errors.sku = isId ? 'Kode SKU wajib diisi.' : 'SKU code is required.';
  } else if (!SKU_PATTERN.test(sku)) {
    errors.sku = isId
      ? 'SKU hanya boleh huruf, angka, tanda hubung (-), atau garis bawah (3-24 karakter).'
      : 'SKU may only contain letters, numbers, hyphens, or underscores (3-24 chars).';
  } else if (
    !isSkuUniqueInOutlet(
      sku,
      outletId,
      existingProducts,
      existingInventory,
      formData.id,
    )
  ) {
    errors.sku = isId
      ? `Kode SKU "${sku}" sudah digunakan di gerai ini.`
      : `SKU "${sku}" is already used in this outlet.`;
  }

  if (!formData.categoryId) {
    errors.categoryId = isId
      ? 'Kategori wajib dipilih.'
      : 'Category is required.';
  }

  if (!formData.supplierId && !String(formData.supplierName ?? '').trim()) {
    errors.supplierId = isId
      ? 'Vendor / supplier wajib dipilih.'
      : 'Supplier / vendor is required.';
  }

  if (!String(formData.unit ?? '').trim()) {
    errors.unit = isId
      ? 'Satuan dasar wajib dipilih.'
      : 'Base unit is required.';
  }

  const quantity = Number(formData.quantity);
  if (!Number.isFinite(quantity) || quantity < 0) {
    errors.quantity = isId
      ? 'Jumlah stok tidak boleh negatif.'
      : 'Stock quantity cannot be negative.';
  }

  const costPerUnit = Number(formData.costPerUnit);
  if (!Number.isFinite(costPerUnit) || costPerUnit < 0) {
    errors.costPerUnit = isId
      ? 'Harga beli per satuan tidak boleh negatif.'
      : 'Purchase cost per unit cannot be negative.';
  }

  const minStock = Number(formData.minStock);
  if (!Number.isFinite(minStock) || minStock < 0) {
    errors.minStock = isId
      ? 'Minimum stok tidak boleh negatif.'
      : 'Minimum stock cannot be negative.';
  }

  const maxStock = Number(formData.maxStock);
  if (!Number.isFinite(maxStock) || maxStock < minStock) {
    errors.maxStock = isId
      ? 'Maksimum stok target minimal sama dengan minimum stok.'
      : 'Maximum target stock must be at least equal to minimum stock.';
  }

  if (formData.expiryDate && formData.receivedDate) {
    if (formData.expiryDate < formData.receivedDate) {
      errors.expiryDate = isId
        ? 'Tanggal kedaluwarsa tidak boleh sebelum tanggal penerimaan.'
        : 'Expiry date cannot precede received date.';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeAdjustedStock(item, adjustmentType, rawQuantity, inputUnit) {
  const currentQty = Math.max(0, Number(item?.quantity) || 0);
  const numericInput = Number(rawQuantity);
  if (!Number.isFinite(numericInput)) {
    return { valid: false, stockAfter: currentQty, delta: 0 };
  }

  const baseUnit = item?.unit || 'pcs';
  const convertedQty =
    inputUnit && inputUnit !== baseUnit
      ? convertUnitQuantity(numericInput, inputUnit, baseUnit)
      : numericInput;

  if (convertedQty === null) {
    return { valid: false, stockAfter: currentQty, delta: 0, incompatibleUnit: true };
  }

  const roundedQty = Number(convertedQty.toFixed(4));
  let stockAfter = currentQty;

  if (
    adjustmentType === 'in' ||
    adjustmentType === 'return' ||
    adjustmentType === 'purchase_in' ||
    adjustmentType === 'void_reversal'
  ) {
    stockAfter = currentQty + Math.abs(roundedQty);
  } else if (
    adjustmentType === 'out' ||
    adjustmentType === 'waste' ||
    adjustmentType === 'production_out'
  ) {
    stockAfter = currentQty - Math.abs(roundedQty);
  } else if (adjustmentType === 'opname') {
    stockAfter = roundedQty;
  } else if (adjustmentType === 'adjustment') {
    stockAfter = currentQty + roundedQty;
  }

  stockAfter = Number(stockAfter.toFixed(4));
  const delta = Number((stockAfter - currentQty).toFixed(4));
  return {
    valid: stockAfter >= 0,
    stockAfter,
    delta,
    convertedQty: Math.abs(delta),
  };
}

export function validateStockAdjustment(formData, item, lang = 'ID') {
  const errors = {};
  const isId = lang === 'ID';
  const allowedTypes = [
    'in',
    'purchase_in',
    'out',
    'production_out',
    'adjustment',
    'return',
    'void_reversal',
    'waste',
    'opname',
  ];

  if (!allowedTypes.includes(formData.type)) {
    errors.type = isId ? 'Pilih tipe mutasi stok.' : 'Select a mutation type.';
  }

  const qty = Number(formData.quantity);
  if (!Number.isFinite(qty)) {
    errors.quantity = isId
      ? 'Masukkan angka kuantitas yang valid.'
      : 'Enter a valid numeric quantity.';
  } else if (formData.type === 'opname' && qty < 0) {
    errors.quantity = isId
      ? 'Hasil stok opname tidak boleh negatif.'
      : 'Stock opname count cannot be negative.';
  } else if (formData.type === 'adjustment' && qty === 0) {
    errors.quantity = isId
      ? 'Selisih penyesuaian stok tidak boleh nol.'
      : 'Stock adjustment delta cannot be zero.';
  } else if (
    [
      'in',
      'purchase_in',
      'out',
      'production_out',
      'return',
      'void_reversal',
      'waste',
    ].includes(formData.type) &&
    qty <= 0
  ) {
    errors.quantity = isId
      ? 'Kuantitas mutasi harus lebih besar dari 0.'
      : 'Mutation quantity must be greater than 0.';
  } else {
    const result = computeAdjustedStock(
      item,
      formData.type,
      qty,
      formData.unit || item?.unit,
    );
    if (result.incompatibleUnit) {
      errors.unit = isId
        ? `Satuan tidak dapat dikonversi ke satuan dasar (${item?.unit}).`
        : `Unit cannot be converted to base unit (${item?.unit}).`;
    } else if (result.stockAfter < 0) {
      errors.quantity = isId
        ? `Stok tidak mencukupi. Sisa tersedia saat ini: ${item?.quantity} ${item?.unit}.`
        : `Insufficient stock. Current available stock: ${item?.quantity} ${item?.unit}.`;
    }
  }

  const reason = String(formData.reason ?? '').trim();
  if (reason.length < 3) {
    errors.reason = isId
      ? 'Alasan mutasi wajib diisi minimal 3 karakter untuk audit trail.'
      : 'Mutation reason must be at least 3 characters for the audit trail.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateRecipeForm(formData, inventoryMap = {}, lang = 'ID') {
  const errors = {};
  const isId = lang === 'ID';

  if (!formData.productId) {
    errors.productId = isId
      ? 'Produk menu untuk resep wajib dipilih.'
      : 'Target menu product is required.';
  }

  const yieldQty = Number(formData.yieldQuantity);
  if (!Number.isFinite(yieldQty) || yieldQty <= 0) {
    errors.yieldQuantity = isId
      ? 'Hasil produksi (yield) harus lebih besar dari 0.'
      : 'Production yield must be greater than 0.';
  }

  if (!Array.isArray(formData.ingredients) || formData.ingredients.length === 0) {
    errors.ingredients = isId
      ? 'Tambahkan minimal 1 bahan baku atau kemasan ke dalam resep.'
      : 'Add at least 1 ingredient or packaging item to the recipe.';
  } else {
    for (const ing of formData.ingredients) {
      const invItem = inventoryMap[ing.inventoryItemId];
      if (!invItem) {
        errors.ingredients = isId
          ? 'Ada baris bahan yang belum dipilih dari inventaris.'
          : 'One or more ingredient rows do not reference a valid inventory item.';
        break;
      }
      const qty = Number(ing.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        errors.ingredients = isId
          ? `Takaran untuk "${invItem.name}" harus lebih besar dari 0.`
          : `Quantity for "${invItem.name}" must be greater than 0.`;
        break;
      }
      const hasPackMassBypass =
        Number(invItem.packMassGrams) > 0 && getUnitFamily(ing.unit) === 'mass';
      if (!hasPackMassBypass && !areUnitsCompatible(ing.unit, invItem.unit)) {
        errors.ingredients = isId
          ? `Satuan "${ing.unit}" untuk "${invItem.name}" tidak cocok dengan satuan dasar "${invItem.unit}".`
          : `Unit "${ing.unit}" for "${invItem.name}" is incompatible with base unit "${invItem.unit}".`;
        break;
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validatePurchaseOrderForm(formData, lang = 'ID') {
  const errors = {};
  const isId = lang === 'ID';

  if (
    !formData.supplierId ||
    formData.supplierId === '__ADD_NEW_SUPPLIER__'
  ) {
    errors.supplierId = isId
      ? 'Supplier tujuan wajib dipilih dari Master Supplier.'
      : 'Please select a supplier from Master Supplier.';
  }

  if (!formData.orderDate) {
    errors.orderDate = isId
      ? 'Tanggal pemesanan wajib diisi.'
      : 'Order date is required.';
  }

  if (!formData.expectedDate) {
    errors.expectedDate = isId
      ? 'Estimasi tanggal kedatangan wajib diisi.'
      : 'Expected arrival date is required.';
  } else if (formData.orderDate && formData.expectedDate < formData.orderDate) {
    errors.expectedDate = isId
      ? 'Estimasi kedatangan tidak boleh sebelum tanggal pesan.'
      : 'Expected date cannot be earlier than order date.';
  }

  if (!Array.isArray(formData.items) || formData.items.length === 0) {
    errors.items = isId
      ? 'PO wajib memiliki minimal 1 item bahan atau kemasan.'
      : 'Purchase Order requires at least 1 line item.';
  } else {
    const seenItemIds = new Set();
    for (const line of formData.items) {
      if (!line.inventoryItemId) {
        errors.items = isId
          ? 'Pilih item inventaris pada setiap baris PO.'
          : 'Select an inventory item for every PO line.';
        break;
      }
      if (seenItemIds.has(line.inventoryItemId)) {
        errors.items = isId
          ? 'Terdapat item bahan/kemasan duplikat pada daftar PO. Gabungkan jumlah pada satu baris.'
          : 'Duplicate items detected in PO lines. Combine quantities into a single row.';
        break;
      }
      seenItemIds.add(line.inventoryItemId);

      const qty = Number(line.orderedQty);
      const cost = Number(line.unitCost);
      if (!Number.isFinite(qty) || qty <= 0) {
        errors.items = isId
          ? 'Jumlah pesanan setiap item harus lebih dari 0.'
          : 'Order quantity for each line item must be greater than 0.';
        break;
      }
      if (!Number.isFinite(cost) || cost < 0) {
        errors.items = isId
          ? 'Harga satuan pada PO tidak boleh negatif.'
          : 'Unit cost on PO cannot be negative.';
        break;
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
