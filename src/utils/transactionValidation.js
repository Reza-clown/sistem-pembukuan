const MAX_TRANSACTION_AMOUNT = 500000000;
const RECEIPT_PATTERN = /^[A-Za-z0-9\-_./]{3,40}$/;

const MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function getWibParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour,
    minute: map.minute,
    second: map.second,
  };
}

export function getWibDateParts(date = new Date()) {
  return getWibParts(date);
}

export function getWibDateKey(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return getWibDateKey(new Date());
  const p = getWibParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

export function toWibDateTimeLocalValue(value) {
  if (!value) return getCurrentWibDateTimeLocal();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    return value;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return getCurrentWibDateTimeLocal();
  const p = getWibParts(date);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function getCurrentWibDateTimeLocal() {
  const p = getWibParts(new Date());
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function toWibIsoString(dateTimeLocalValue) {
  if (!dateTimeLocalValue) {
    const p = getWibParts(new Date());
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}+07:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dateTimeLocalValue)) {
    return `${dateTimeLocalValue}:00+07:00`;
  }
  const parsed = new Date(dateTimeLocalValue);
  if (Number.isNaN(parsed.getTime())) {
    return getCurrentWibDateTimeLocal() + ':00+07:00';
  }
  const p = getWibParts(parsed);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}+07:00`;
}

export function formatWibDateTimeDisplay(value, lang = 'ID') {
  if (!value) return '-';
  const normalized =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? `${value}:00+07:00` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return '-';

  const p = getWibParts(date);
  const monthIdx = Math.max(0, Math.min(11, Number.parseInt(p.month, 10) - 1));
  const monthName = lang === 'ID' ? MONTHS_ID[monthIdx] : MONTHS_EN[monthIdx];
  const dayNum = Number.parseInt(p.day, 10);
  return `${dayNum} ${monthName} ${p.year}, ${p.hour}:${p.minute} WIB`;
}

export function formatWibDateOnly(value, lang = 'ID') {
  if (!value) return '-';
  const normalized =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? `${value}:00+07:00` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return '-';
  const p = getWibParts(date);
  const monthIdx = Math.max(0, Math.min(11, Number.parseInt(p.month, 10) - 1));
  const monthName = lang === 'ID' ? MONTHS_ID[monthIdx] : MONTHS_EN[monthIdx];
  const dayNum = Number.parseInt(p.day, 10);
  return `${dayNum} ${monthName} ${p.year}`;
}

export function formatWibTimeOnly(value) {
  if (!value) return '-';
  const normalized =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? `${value}:00+07:00` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return '-';
  const p = getWibParts(date);
  return `${p.hour}:${p.minute} WIB`;
}

export function isValidTransactionDate(dateTimeLocalValue) {
  if (!dateTimeLocalValue) return false;
  const normalized =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dateTimeLocalValue)
      ? `${dateTimeLocalValue}:00+07:00`
      : dateTimeLocalValue;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return false;

  const maxFutureMs = Date.now() + 24 * 60 * 60 * 1000;
  return parsed.getTime() <= maxFutureMs && parsed.getFullYear() >= 2020;
}

export function validateTransactionForm(
  formData,
  categoriesForType = [],
  existingTransactions = [],
  lang = 'ID',
) {
  const errors = {};
  const isId = lang === 'ID';

  if (formData.type !== 'income' && formData.type !== 'expense') {
    errors.type = isId
      ? 'Pilih jenis transaksi pemasukan atau pengeluaran.'
      : 'Please select income or expense flow type.';
  }

  const amount = Number(formData.amount);
  const hasFullDiscount =
    formData.type === 'income' &&
    Number(formData.discountAmount) > 0 &&
    Number(formData.subtotalAmount) > 0 &&
    amount === 0;
  if (!Number.isInteger(amount) || amount < 0 || (!hasFullDiscount && amount <= 0)) {
    errors.amount = isId
      ? 'Nominal transaksi harus lebih besar dari Rp0.'
      : 'Transaction amount must be greater than Rp0.';
  } else if (amount > MAX_TRANSACTION_AMOUNT) {
    errors.amount = isId
      ? 'Nominal maksimal per transaksi kasir adalah Rp500.000.000.'
      : 'Maximum amount per cashier entry is Rp500,000,000.';
  }

  if (!formData.transactionDate) {
    errors.transactionDate = isId
      ? 'Tanggal dan waktu transaksi wajib diisi.'
      : 'Transaction date and time is required.';
  } else if (!isValidTransactionDate(formData.transactionDate)) {
    errors.transactionDate = isId
      ? 'Tanggal transaksi tidak valid atau melebihi batas 24 jam ke depan.'
      : 'Transaction date is invalid or more than 24 hours in the future.';
  }

  if (formData.type === 'expense') {
    const hasSeller =
      Boolean(formData.sellerId) || Boolean(String(formData.sellerName ?? '').trim());
    if (!hasSeller) {
      errors.sellerId = isId
        ? 'Pilih seller terlebih dahulu sebelum menyimpan.'
        : 'Please select a seller first.';
    }
  } else {
    const categoryExists = categoriesForType.some(
      (cat) => cat.id === formData.category,
    );
    if (!formData.category || !categoryExists) {
      errors.category = isId
        ? 'Pilih kategori transaksi yang sesuai jenis transaksi.'
        : 'Select a valid category matching the transaction type.';
    }
  }

  const trimmedDescription = String(formData.description ?? '').trim();
  if (formData.type !== 'expense') {
    if (!trimmedDescription) {
      errors.description = isId
        ? 'Deskripsi transaksi wajib diisi untuk keperluan audit.'
        : 'Transaction description is required for audit records.';
    } else if (trimmedDescription.length < 3) {
      errors.description = isId
        ? 'Deskripsi transaksi minimal 3 karakter.'
        : 'Description must be at least 3 characters.';
    } else if (trimmedDescription.length > 160) {
      errors.description = isId
        ? 'Deskripsi transaksi maksimal 160 karakter.'
        : 'Description must not exceed 160 characters.';
    }
  } else if (trimmedDescription.length > 160) {
    errors.description = isId
      ? 'Catatan maksimal 160 karakter.'
      : 'Notes must not exceed 160 characters.';
  }

  const validMethods = ['QRIS', 'Tunai', 'Transfer', 'qris', 'cash', 'non_cash'];
  if (!validMethods.includes(formData.paymentMethod)) {
    errors.paymentMethod = isId
      ? 'Pilih salah satu metode pembayaran.'
      : 'Please choose a payment method.';
  } else if (
    (formData.paymentMethod === 'Transfer' || formData.paymentMethod === 'non_cash') &&
    !formData.paymentAccountId
  ) {
    errors.paymentAccountId = isId
      ? 'Pilih rekening bank tujuan.'
      : 'Please choose a destination bank account.';
  }

  const trimmedReceipt = String(formData.receiptNumber ?? '').trim();
  if (trimmedReceipt) {
    if (!RECEIPT_PATTERN.test(trimmedReceipt)) {
      errors.receiptNumber = isId
        ? 'Nomor nota hanya boleh berisi huruf, angka, tanda hubung (-), garis miring (/), atau titik (min. 3 karakter).'
        : 'Receipt number may only contain letters, numbers, hyphens, slashes, or dots (min. 3 chars).';
    } else {
      const duplicate = existingTransactions.some(
        (trx) =>
          trx.id !== formData.id &&
          trx.receiptNumber &&
          trx.receiptNumber.toLowerCase() === trimmedReceipt.toLowerCase(),
      );
      if (duplicate) {
        errors.receiptNumber = isId
          ? `Nomor nota "${trimmedReceipt}" sudah pernah dicatat di toko ini.`
          : `Receipt number "${trimmedReceipt}" has already been recorded in this store.`;
      }
    }
  }

  const trimmedNotes = String(formData.notes ?? '').trim();
  if (trimmedNotes.length > 300) {
    errors.notes = isId
      ? 'Catatan tambahan maksimal 300 karakter.'
      : 'Additional notes cannot exceed 300 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
