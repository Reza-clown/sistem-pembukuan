import { OUTLET_CASHIER_SESSION } from '../constants/transactionData.js';
import { normalizeTransactionDiscount } from '../lib/supabaseMappers.js';
import { formatRupiah } from './currency.js';
import { formatWibDateTimeDisplay } from './transactionValidation.js';

/**
 * Normalizes an Indonesian phone/WhatsApp number to digits starting with 62
 * (e.g. "+62 812-3456-7890" -> "6281234567890", "0812-3456" -> "628123456").
 * Returns an empty string if the input has fewer than 8 digits.
 */
export function normalizeIndonesianWaNumber(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D+/g, '');
  if (!digits) return '';

  let normalized = digits;
  if (normalized.startsWith('0062')) {
    normalized = `62${normalized.slice(4)}`;
  } else if (normalized.startsWith('620')) {
    normalized = `62${normalized.slice(3)}`;
  } else if (normalized.startsWith('0')) {
    normalized = `62${normalized.slice(1)}`;
  } else if (normalized.startsWith('8')) {
    normalized = `62${normalized}`;
  }

  if (normalized.length < 8) return '';
  return normalized;
}

/**
 * Formats a stored phone string for compact display, keeping dashes if present
 * or grouping cleanly if raw digits.
 */
export function formatDisplayWaNumber(rawPhone) {
  const trimmed = String(rawPhone || '').trim();
  if (!trimmed) return '';
  if (/[-\s]/.test(trimmed)) {
    return trimmed.replace(/^\+62\s?/, '0');
  }
  const digits = trimmed.replace(/\D+/g, '');
  if (!digits) return trimmed;
  const local = digits.startsWith('62') ? `0${digits.slice(2)}` : digits;
  if (local.length >= 10) {
    return `${local.slice(0, 4)}-${local.slice(4, 8)}-${local.slice(8)}`;
  }
  return local;
}

/**
 * Builds a wa.me link with prefilled message text.
 * If phone is empty or invalid, returns a contact-picker link `https://wa.me/?text=...`.
 */
export function buildWhatsAppReceiptUrl(rawPhone, messageText) {
  const normalized = normalizeIndonesianWaNumber(rawPhone);
  const encodedText = encodeURIComponent(String(messageText || ''));
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

function resolveCleanPaymentDisplay(receiptData, lang = 'ID') {
  const isId = lang !== 'EN';
  const methodRaw = String(
    receiptData?.paymentMethod || receiptData?.paymentLabel || '',
  )
    .trim()
    .toLowerCase();

  if (methodRaw.includes('qris')) {
    return { code: 'QRIS', label: 'QRIS', isCash: false };
  }
  if (methodRaw.includes('tunai') || methodRaw.includes('cash')) {
    return { code: 'Tunai', label: isId ? 'Tunai' : 'Cash', isCash: true };
  }
  return { code: 'Transfer', label: 'Transfer', isCash: false };
}

function isWalkInPlaceholderName(name) {
  const clean = String(name || '').trim().toLowerCase();
  return (
    !clean ||
    clean === 'pelanggan umum' ||
    clean === 'walk-in guest' ||
    clean === 'general customer'
  );
}

/**
 * Builds a unified, realtime receipt model consumed identically by:
 * - ReceiptPreview UI modal
 * - WhatsApp message generator
 * - PNG receipt image exporter
 */
export function buildReceiptModel({
  receiptData,
  outletSettings = null,
  liveParty = null,
  isDraft = false,
  categoryLabel = '',
  lang = 'ID',
} = {}) {
  if (!receiptData) return null;

  const isId = lang !== 'EN';
  const isExpense = receiptData.type === 'expense';
  const status = String(receiptData.status || 'completed').toLowerCase();

  const profileCfg = outletSettings?.profile || {};
  const receiptCfg = outletSettings?.receipt || {};
  const isNarrow58 = receiptCfg.paperWidth === '58mm';
  const showLogo = receiptCfg.showLogo !== false;
  const showAddressAndPhone = receiptCfg.showAddressAndPhone !== false;
  const showCashierName = receiptCfg.showCashierName !== false;
  const showSocialHandle = receiptCfg.showSocialHandle !== false;
  const headerNote = String(receiptCfg.headerNote || '').trim();
  const customFooterNote = String(receiptCfg.footerNote || '').trim();

  const storeDisplayName =
    String(profileCfg.name || profileCfg.displayName || '').trim() ||
    OUTLET_CASHIER_SESSION.outletName;
  const storeAddress = showAddressAndPhone
    ? String(profileCfg.address || '').trim()
    : '';
  const storePhone = showAddressAndPhone
    ? String(profileCfg.phone || '').trim()
    : '';
  const rawInstagram = String(profileCfg.instagram || '').trim();
  const storeInstagram =
    showSocialHandle && rawInstagram
      ? rawInstagram.startsWith('@')
        ? rawInstagram
        : `@${rawInstagram}`
      : '';

  const docNumber =
    receiptData.invoiceNumber ||
    receiptData.transactionCode ||
    receiptData.receiptNumber ||
    receiptData.id ||
    (isId ? 'Otomatis saat disimpan' : 'Auto-generated on save');

  const formattedDate = formatWibDateTimeDisplay(
    receiptData.transactionDate || receiptData.createdAt,
    lang,
  );

  let badgeText = isId ? 'LUNAS' : 'PAID';
  let badgeTone = 'success';
  if (isDraft) {
    badgeText = isId ? 'DRAFT PREVIEW' : 'DRAFT PREVIEW';
    badgeTone = 'warning';
  } else if (status === 'cancelled') {
    badgeText = isId ? 'TRANSAKSI DIBATALKAN' : 'VOIDED TRANSACTION';
    badgeTone = 'danger';
  } else if (status === 'pending') {
    badgeText = isId ? 'MENUNGGU PEMBAYARAN' : 'PENDING PAYMENT';
    badgeTone = 'warning';
  } else if (isExpense) {
    badgeText = isId ? 'PENGELUARAN TERCATAT' : 'EXPENSE RECORDED';
    badgeTone = 'expense';
  }

  const partyType = isExpense ? 'seller' : 'customer';
  const partyId = isExpense
    ? receiptData.sellerId || null
    : receiptData.customerId || null;

  let partyName;
  let partyPhone;
  let isWalkIn = false;

  if (isExpense) {
    partyName =
      String(
        liveParty?.name ||
          receiptData.sellerName ||
          receiptData.customerName ||
          '',
      ).trim() || '-';
    partyPhone = String(
      liveParty?.phone ?? receiptData.sellerPhone ?? '',
    ).trim();
  } else {
    const rawPartyName = String(
      liveParty?.name || receiptData.customerName || '',
    ).trim();
    isWalkIn = !partyId && isWalkInPlaceholderName(rawPartyName);
    partyName = isWalkIn
      ? isId
        ? 'Pelanggan Umum'
        : 'General Customer'
      : rawPartyName || (isId ? 'Pelanggan Umum' : 'General Customer');
    partyPhone = String(
      liveParty?.phone ?? receiptData.customerPhone ?? '',
    ).trim();
  }

  const payment = resolveCleanPaymentDisplay(receiptData, lang);
  const paymentRef = String(
    receiptData.paymentRef || receiptData.paymentReference || '',
  ).trim();
  const cashierName =
    String(
      receiptData.cashierName ||
        outletSettings?.owner?.name ||
        OUTLET_CASHIER_SESSION.cashierName,
    ).trim() || OUTLET_CASHIER_SESSION.cashierName;

  const {
    discountAmount: discountAmt,
    discountLabel: rawDiscountLabel,
    taxAmount: normalizedTaxAmt,
    subtotal: normalizedSubtotal,
    finalAmount: finalAmt,
  } = normalizeTransactionDiscount(receiptData);

  const taxRateVal =
    Number(receiptData.taxRate ?? receiptData.tax_rate ?? 0) || 0;
  const amountPaidVal =
    receiptData.amountPaid !== undefined && receiptData.amountPaid !== null
      ? Math.max(0, Math.round(Number(receiptData.amountPaid) || 0))
      : finalAmt;
  const changeAmountVal =
    receiptData.changeAmount !== undefined && receiptData.changeAmount !== null
      ? Math.max(0, Math.round(Number(receiptData.changeAmount) || 0))
      : Math.max(0, amountPaidVal - finalAmt);

  const rawLines =
    !isExpense &&
    Array.isArray(receiptData.menuItems) &&
    receiptData.menuItems.length > 0
      ? receiptData.menuItems
      : !isExpense && receiptData.productName && Number(receiptData.qty) > 0
        ? [
            {
              productId: receiptData.menuItemId || receiptData.productName,
              productName: receiptData.productName,
              quantity: Number(receiptData.qty) || 1,
              unitPrice:
                Number(receiptData.unitPrice) > 0
                  ? Number(receiptData.unitPrice)
                  : Math.round(
                      normalizedSubtotal /
                        Math.max(1, Number(receiptData.qty) || 1),
                    ),
            },
          ]
        : [];

  const itemizedLines = rawLines
    .map((line, index) => {
      const quantity = Math.max(
        1,
        Math.round(Number(line.quantity ?? line.qty) || 1),
      );
      const unitPrice = Math.max(
        0,
        Math.round(Number(line.unitPrice ?? line.price) || 0),
      );
      const lineSubtotal =
        Number(line.lineSubtotal) > 0
          ? Math.round(Number(line.lineSubtotal))
          : unitPrice * quantity;
      return {
        key: `${line.productId || line.productName || 'item'}-${quantity}-${index}`,
        productName: String(line.productName || '-').trim() || '-',
        quantity,
        unitPrice,
        lineSubtotal,
        itemNote: String(line.itemNote ?? line.item_note ?? '').trim(),
      };
    })
    .filter((line) => line.productName && line.lineSubtotal >= 0);

  const computedLinesSubtotal = itemizedLines.reduce(
    (acc, line) => acc + line.lineSubtotal,
    0,
  );
  const subtotalAmt =
    !isExpense && computedLinesSubtotal > 0
      ? computedLinesSubtotal
      : normalizedSubtotal;

  const hasDiscount = !isExpense && discountAmt > 0;
  const hasTax = !isExpense && normalizedTaxAmt > 0;
  const showSubtotalBreakdown = !isExpense && (hasDiscount || hasTax);
  const showCashTendered =
    !isExpense && payment.isCash && finalAmt > 0 && amountPaidVal > 0;

  const discountLabel = rawDiscountLabel
    ? /^(diskon|discount|potongan)/i.test(rawDiscountLabel)
      ? rawDiscountLabel
      : `${isId ? 'Diskon' : 'Discount'} (${rawDiscountLabel})`
    : isId
      ? 'Diskon'
      : 'Discount';

  const rawDescription = String(receiptData.description || '').trim();
  const rawNotes = String(receiptData.notes || '').trim();

  // For expense receipts, avoid showing generic "Pengeluaran Seller" as redundant description
  const expenseDescription =
    isExpense &&
    rawDescription &&
    rawDescription.toLowerCase() !== 'pengeluaran seller' &&
    rawDescription.toLowerCase() !== 'seller expenses'
      ? rawDescription
      : '';

  const notesText = rawNotes;
  const fallbackIncomeDescription =
    !isExpense && itemizedLines.length === 0
      ? rawDescription || categoryLabel || ''
      : '';

  let footerPrimary;
  let footerInstagram = '';
  if (isDraft) {
    footerPrimary = isId
      ? 'Draft preview belum menjadi bukti pencatatan sah.'
      : 'Draft preview is not an official record yet.';
  } else if (isExpense) {
    footerPrimary = isId
      ? 'Simpan bukti transaksi ini sebagai arsip.'
      : 'Keep this transaction receipt for your records.';
  } else {
    footerPrimary =
      customFooterNote ||
      (isId
        ? `Terima kasih telah berbelanja di ${storeDisplayName}!`
        : `Thank you for shopping at ${storeDisplayName}!`);
    footerInstagram = storeInstagram ? `IG: ${storeInstagram}` : '';
  }

  return {
    isId,
    isExpense,
    isDraft,
    status,
    isNarrow58,
    showLogo,
    showAddressAndPhone,
    showCashierName,
    showSocialHandle,
    headerNote,
    storeDisplayName,
    storeAddress,
    storePhone,
    storeInstagram,
    docNumber,
    formattedDate,
    badgeText,
    badgeTone,
    partyType,
    partyId,
    partyRoleLabel: isExpense
      ? 'Seller'
      : isId
        ? 'Pelanggan'
        : 'Customer',
    partyName,
    partyPhone,
    isWalkIn,
    paymentDisplay: payment.label,
    paymentCode: payment.code,
    isCashPayment: payment.isCash,
    paymentRef,
    cashierName,
    itemizedLines,
    fallbackIncomeDescription,
    expenseDescription,
    notesText,
    subtotalAmt,
    discountAmt,
    discountLabel,
    hasDiscount,
    taxRateVal,
    taxAmt: normalizedTaxAmt,
    hasTax,
    showSubtotalBreakdown,
    finalAmt,
    amountPaidVal,
    changeAmountVal,
    showCashTendered,
    footerPrimary,
    footerInstagram,
  };
}

/**
 * Generates clean, mobile-friendly WhatsApp receipt text matching the receipt card.
 */
export function buildReceiptWhatsAppMessage(model) {
  if (!model) return '';

  const sep = '------------------------------';
  const lines = [];

  lines.push(`*${model.storeDisplayName.toUpperCase()}*`);
  if (model.storeAddress) {
    lines.push(model.storeAddress);
  }
  if (model.storePhone) {
    lines.push(`Telp/WA: ${model.storePhone}`);
  }
  lines.push(sep);

  if (model.isExpense) {
    const headerStatus = model.isDraft
      ? 'BUKTI BAYAR SELLER (DRAFT)'
      : model.status === 'cancelled'
        ? 'BUKTI BAYAR SELLER (DIBATALKAN)'
        : 'BUKTI BAYAR SELLER (TERCATAT)';
    lines.push(`*${headerStatus}*`);
    lines.push(`No. Nota : ${model.docNumber}`);
    lines.push(`Tanggal  : ${model.formattedDate}`);
    lines.push(`Seller   : ${model.partyName}`);
    lines.push(`Bayar    : ${model.paymentDisplay}`);
    if (model.cashierName) {
      lines.push(`Kasir    : ${model.cashierName}`);
    }
    if (model.expenseDescription) {
      lines.push(`Keterangan: ${model.expenseDescription}`);
    }
    if (model.notesText) {
      lines.push(`Catatan  : ${model.notesText}`);
    }
    lines.push(sep);
    lines.push(`*TOTAL    : ${formatRupiah(model.finalAmt, false)}*`);
    lines.push(sep);
    lines.push(model.footerPrimary);
    return lines.join('\n');
  }

  const headerStatus = model.isDraft
    ? 'NOTA TRANSAKSI (DRAFT)'
    : model.status === 'cancelled'
      ? 'NOTA TRANSAKSI (DIBATALKAN)'
      : model.status === 'pending'
        ? 'NOTA TRANSAKSI (MENUNGGU BAYAR)'
        : 'NOTA TRANSAKSI (LUNAS)';

  lines.push(`*${headerStatus}*`);
  lines.push(`No. Nota : ${model.docNumber}`);
  lines.push(`Tanggal  : ${model.formattedDate}`);
  lines.push(`Pelanggan: ${model.partyName}`);
  lines.push(`Bayar    : ${model.paymentDisplay}`);
  if (model.cashierName) {
    lines.push(`Kasir    : ${model.cashierName}`);
  }
  lines.push(sep);

  if (model.itemizedLines.length > 0) {
    for (const item of model.itemizedLines) {
      lines.push(
        `• ${item.productName} (${item.quantity} × ${formatRupiah(item.unitPrice, false)}) = ${formatRupiah(item.lineSubtotal, false)}`,
      );
      if (item.itemNote) {
        lines.push(`  _Catatan: ${item.itemNote}_`);
      }
    }
  } else if (model.fallbackIncomeDescription) {
    lines.push(`• ${model.fallbackIncomeDescription}`);
  }

  if (model.notesText) {
    lines.push(`Catatan: ${model.notesText}`);
  }

  lines.push(sep);

  if (model.showSubtotalBreakdown) {
    lines.push(`Subtotal : ${formatRupiah(model.subtotalAmt, false)}`);
    if (model.hasDiscount) {
      lines.push(
        `${model.discountLabel} : -${formatRupiah(model.discountAmt, false)}`,
      );
    }
    if (model.hasTax) {
      const taxLabel =
        model.taxRateVal > 0 ? `PPN (${model.taxRateVal}%)` : 'PPN';
      lines.push(`${taxLabel} : ${formatRupiah(model.taxAmt, false)}`);
    }
  }

  lines.push(`*TOTAL    : ${formatRupiah(model.finalAmt, false)}*`);

  if (model.showCashTendered) {
    lines.push(`Dibayar  : ${formatRupiah(model.amountPaidVal, false)}`);
    lines.push(`Kembalian: ${formatRupiah(model.changeAmountVal, false)}`);
  }

  lines.push(sep);
  lines.push(model.footerPrimary);
  if (model.footerInstagram) {
    lines.push(model.footerInstagram);
  }

  return lines.join('\n');
}
