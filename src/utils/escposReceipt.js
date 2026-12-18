import { formatRupiah } from './currency.js';

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

/**
 * Sanitizes text to clean 7-bit printable ASCII so all ESC/POS thermal printers
 * (58mm/80mm BLE, Bluetooth Classic SPP, USB/Serial) print without garbled glyphs.
 */
export function sanitizeEscPosText(input) {
  return String(input ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u00D7/g, 'x')
    .replace(/\u2022/g, '-')
    .replace(/[^\x20-\x7E\n]/g, '');
}

function wrapLine(text, width) {
  const clean = sanitizeEscPosText(text).trim();
  if (!clean) return [];
  const out = [];
  for (const para of clean.split(/\r?\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let line = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const next = `${line} ${words[i]}`;
      if (next.length <= width) {
        line = next;
      } else {
        out.push(line);
        line = words[i];
      }
    }
    out.push(line);
  }
  return out;
}

function formatLeftRight(left, right, width) {
  const l = sanitizeEscPosText(left).trim();
  const r = sanitizeEscPosText(right).trim();
  const gap = width - l.length - r.length;
  if (gap >= 1) {
    return `${l}${' '.repeat(gap)}${r}`;
  }
  const maxLeft = Math.max(1, width - r.length - 1);
  return `${l.slice(0, maxLeft)} ${r}`;
}

function createEscPosBuffer() {
  const bytes = [];
  const push = (...vals) => {
    for (const v of vals) bytes.push(v & 0xff);
  };
  const text = (str) => {
    const clean = sanitizeEscPosText(str);
    for (let i = 0; i < clean.length; i += 1) {
      bytes.push(clean.charCodeAt(i) & 0x7f);
    }
  };
  const line = (str = '') => {
    if (str) text(str);
    push(LF);
  };
  return {
    init: () => push(ESC, 0x40),
    alignLeft: () => push(ESC, 0x61, 0x00),
    alignCenter: () => push(ESC, 0x61, 0x01),
    bold: (on) => push(ESC, 0x45, on ? 0x01 : 0x00),
    doubleHeight: (on) => push(ESC, 0x21, on ? 0x10 : 0x00),
    line,
    feed: (n = 3) => push(ESC, 0x64, Math.max(1, n)),
    cut: () => push(GS, 0x56, 0x42, 0x00),
    openDrawer: () => push(ESC, 0x70, 0x00, 0x19, 0xfa),
    toUint8Array: () => new Uint8Array(bytes),
  };
}

/**
 * Converts a unified receipt model (from `buildReceiptModel`) into raw ESC/POS bytes.
 * Respects paperWidth (58mm = 32 cols, 80mm = 48 cols), Pengaturan Toko visibility flags,
 * autoCutPaper, and openDrawerOnCash.
 */
export function buildEscPosReceipt(model, hardware = {}) {
  if (!model) return new Uint8Array(0);
  const cols = model.isNarrow58 ? 32 : 48;
  const sep = '-'.repeat(cols);
  const eqSep = '='.repeat(cols);
  const buf = createEscPosBuffer();

  buf.init();

  // Header (centered)
  buf.alignCenter();
  buf.bold(true);
  buf.doubleHeight(true);
  for (const l of wrapLine(model.storeDisplayName, cols)) {
    buf.line(l);
  }
  buf.doubleHeight(false);
  buf.bold(false);

  if (model.storeAddress) {
    for (const l of wrapLine(model.storeAddress, cols)) {
      buf.line(l);
    }
  }
  if (model.storePhone) {
    buf.line(`Telp/WA: ${model.storePhone}`);
  }
  if (model.headerNote) {
    for (const l of wrapLine(model.headerNote, cols)) {
      buf.line(l);
    }
  }

  buf.alignLeft();
  buf.line(sep);

  // Transaction info
  buf.line(formatLeftRight(model.isId ? 'No. Nota' : 'Receipt', model.docNumber, cols));
  buf.line(formatLeftRight(model.isId ? 'Tanggal' : 'Date', model.formattedDate, cols));
  buf.line(formatLeftRight(model.partyRoleLabel, model.partyName, cols));
  buf.line(formatLeftRight(model.isId ? 'Bayar' : 'Payment', model.paymentDisplay, cols));
  if (model.showCashierName !== false) {
    buf.line(formatLeftRight(model.isId ? 'Kasir' : 'Cashier', model.cashierName, cols));
  }

  buf.line(sep);

  // Item lines
  if (!model.isExpense && Array.isArray(model.itemizedLines) && model.itemizedLines.length > 0) {
    for (const item of model.itemizedLines) {
      buf.bold(true);
      for (const l of wrapLine(item.productName, cols)) {
        buf.line(l);
      }
      buf.bold(false);
      buf.line(
        formatLeftRight(
          `${item.quantity} x ${formatRupiah(item.unitPrice)}`,
          formatRupiah(item.lineSubtotal),
          cols,
        ),
      );
      if (item.itemNote) {
        for (const l of wrapLine(`  ${model.isId ? 'Catatan' : 'Note'}: ${item.itemNote}`, cols)) {
          buf.line(l);
        }
      }
    }
  } else if (model.fallbackIncomeDescription) {
    for (const l of wrapLine(model.fallbackIncomeDescription, cols)) {
      buf.line(l);
    }
  }

  if (model.notesText) {
    for (const l of wrapLine(`${model.isId ? 'Catatan' : 'Note'}: ${model.notesText}`, cols)) {
      buf.line(l);
    }
  }

  buf.line(sep);

  // Subtotal / Discount / Tax
  if (model.showSubtotalBreakdown) {
    buf.line(formatLeftRight('Subtotal', formatRupiah(model.subtotalAmt), cols));
    if (model.hasDiscount) {
      buf.line(formatLeftRight(model.discountLabel, `-${formatRupiah(model.discountAmt)}`, cols));
    }
    if (model.hasTax) {
      const taxLabel = model.taxRateVal > 0 ? `PPN (${model.taxRateVal}%)` : 'PPN';
      buf.line(formatLeftRight(taxLabel, formatRupiah(model.taxAmt), cols));
    }
    buf.line(sep);
  }

  // Grand Total
  buf.bold(true);
  buf.line(formatLeftRight('TOTAL', formatRupiah(model.finalAmt), cols));
  buf.bold(false);

  if (model.showCashTendered) {
    buf.line(formatLeftRight(model.isId ? 'Dibayar' : 'Paid', formatRupiah(model.amountPaidVal), cols));
    buf.line(formatLeftRight(model.isId ? 'Kembalian' : 'Change', formatRupiah(model.changeAmountVal), cols));
  }

  buf.line(eqSep);

  // Footer
  buf.alignCenter();
  if (model.footerPrimary) {
    for (const l of wrapLine(model.footerPrimary, cols)) {
      buf.line(l);
    }
  }
  if (model.footerInstagram) {
    buf.bold(true);
    buf.line(model.footerInstagram);
    buf.bold(false);
  }

  buf.feed(4);

  if (hardware?.openDrawerOnCash && model.isCashPayment && !model.isDraft) {
    buf.openDrawer();
  }
  if (hardware?.autoCutPaper !== false) {
    buf.cut();
  }

  return buf.toUint8Array();
}

export function buildTestPrintEscPos({
  storeName = 'PumpkinutFood Khas Cepu',
  paperWidth = '80mm',
  autoCutPaper = true,
  isId = true,
} = {}) {
  const cols = paperWidth === '58mm' ? 32 : 48;
  const sep = '-'.repeat(cols);
  const buf = createEscPosBuffer();

  buf.init();
  buf.alignCenter();
  buf.bold(true);
  buf.line(storeName);
  buf.bold(false);
  buf.line(isId ? 'UJI CETAK PRINTER BLUETOOTH' : 'BLUETOOTH PRINTER TEST');
  buf.alignLeft();
  buf.line(sep);
  buf.line(formatLeftRight(isId ? 'Kertas' : 'Paper', paperWidth, cols));
  buf.line(formatLeftRight(isId ? 'Status' : 'Status', 'OK', cols));
  buf.line(sep);
  buf.alignCenter();
  buf.line(isId ? 'Printer siap digunakan.' : 'Printer is ready.');
  buf.feed(3);
  if (autoCutPaper) {
    buf.cut();
  }
  return buf.toUint8Array();
}

export function bytesToBase64(bytes) {
  if (!bytes || bytes.length === 0) return '';
  if (typeof btoa === 'function') {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  return '';
}
