import { convertUnitQuantity } from './inventoryCalculations';

export function validateProductForm(
  formData,
  existingProducts = [],
  existingInventory = [],
  lang = 'ID',
) {
  const errors = {};
  const isId = lang === 'ID';
  void existingProducts;
  void existingInventory;

  const name = String(formData.name ?? '').trim();
  if (!name) {
    errors.name = isId ? 'Nama produk wajib diisi.' : 'Product name is required.';
  } else if (name.length < 2) {
    errors.name = isId
      ? 'Nama produk minimal 2 karakter.'
      : 'Product name must be at least 2 characters.';
  }

  if (!formData.categoryId) {
    errors.categoryId = isId
      ? 'Kategori produk wajib dipilih.'
      : 'Product category is required.';
  }

  const sellingPrice = Number(formData.sellingPrice);
  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) {
    errors.sellingPrice = isId
      ? 'Harga jual harus lebih besar dari Rp0.'
      : 'Selling price must be greater than Rp0.';
  }

  const buyPrice = Number(formData.buyPrice ?? formData.hpp ?? 0);
  if (!Number.isFinite(buyPrice) || buyPrice < 0) {
    errors.hpp = isId
      ? 'Harga beli tidak boleh bernilai negatif.'
      : 'Buy price cannot be negative.';
  }

  const stockQty = Number(formData.stockQty ?? formData.stock ?? 0);
  if (!Number.isFinite(stockQty) || stockQty < 0) {
    errors.stockQty = isId
      ? 'Stok tidak boleh bernilai negatif.'
      : 'Stock cannot be negative.';
  }

  const minStock = Number(formData.minStock ?? 0);
  if (!Number.isFinite(minStock) || minStock < 0) {
    errors.minStock = isId
      ? 'Stok minimal tidak boleh bernilai negatif.'
      : 'Minimum stock cannot be negative.';
  }

  if (!['ready', 'preorder', 'inactive'].includes(formData.salesType)) {
    errors.salesType = isId
      ? 'Pilih status produk yang valid.'
      : 'Select a valid product status.';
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
  lang = 'ID',
) {
  const errors = {};
  const isId = lang === 'ID';
  void existingProducts;
  void existingInventory;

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

  if (!formData.categoryId) {
    errors.categoryId = isId
      ? 'Kategori wajib dipilih.'
      : 'Category is required.';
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

  const rawQtyText = String(formData.quantity ?? '').trim();
  const qty = Number(rawQtyText);
  if (rawQtyText === '' || !Number.isFinite(qty)) {
    errors.quantity = isId
      ? 'Masukkan angka stok yang valid.'
      : 'Enter a valid numeric quantity.';
  } else if (formData.type === 'opname' && qty < 0) {
    errors.quantity = isId
      ? 'Stok fisik tidak boleh kurang dari 0.'
      : 'Physical stock count cannot be negative.';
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
      ? 'Jumlah stok harus lebih besar dari 0.'
      : 'Stock quantity must be greater than 0.';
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
        ? `Stok akhir tidak boleh negatif. Stok saat ini: ${item?.quantity} ${item?.unit}.`
        : `Final stock cannot be negative. Current stock: ${item?.quantity} ${item?.unit}.`;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
