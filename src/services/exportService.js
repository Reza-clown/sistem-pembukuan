import { FINANCIAL_API_ENDPOINTS } from '../constants/financialData.js';
import { formatRupiah } from '../utils/currency.js';
import {
  formatWibDate,
  formatWibDateTime,
  getCurrentMonthPeriodKey,
  getTodayWibKey,
} from '../utils/dateFormatter.js';
import {
  buildProductLookup,
  calculateTransactionProductProfit,
  resolveProductHpp,
} from '../utils/inventoryCalculations.js';
import { resolvePaymentMethodInfo } from '../utils/transactionFilters.js';

function escapeCsvCell(value) {
  const stringValue = String(value ?? '');
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatIntId(value, lang = 'ID') {
  return new Intl.NumberFormat(lang === 'ID' ? 'id-ID' : 'en-US').format(
    Math.round(Number(value) || 0),
  );
}

function formatPctId(value, lang = 'ID', decimals = 1) {
  const num = Number.isFinite(Number(value)) ? Number(value) : 0;
  return new Intl.NumberFormat(lang === 'ID' ? 'id-ID' : 'en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

function formatSignedRupiah(value, withSpace = true) {
  const num = Math.round(Number(value) || 0);
  if (num < 0) {
    return `-${formatRupiah(Math.abs(num), withSpace)}`;
  }
  return formatRupiah(num, withSpace);
}

function sanitizeFilenameSegment(text, fallback = 'Semua') {
  const cleaned = String(text || '')
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

/**
 * Centralized single source of truth for Financial Screen, PDF, Excel (.xlsx), and CSV exports.
 */
export function buildFinancialExportDataset({
  outletName = 'PumpkinutFood',
  periodLabel = 'Semua',
  accounts = [],
  summary = {},
  inventoryValuation = null,
  products = [],
  transactions = [],
  categoryType = 'all',
  accountId = 'all',
  includeInventory,
  generatedAt = new Date(),
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const normalizedCategoryType =
    categoryType === 'income' || categoryType === 'expense'
      ? categoryType
      : 'all';

  const allRawIncomeAcc =
    accounts.find((a) => (a?.accountType || a?.categoryGroup) === 'income') ||
    null;
  const allExpenseAccounts = accounts
    .filter((a) => (a?.accountType || a?.categoryGroup) === 'expense')
    .sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0));

  const selectedAccount =
    accountId && accountId !== 'all'
      ? accounts.find(
          (a) =>
            a &&
            (a.id === accountId ||
              a.nameId === accountId ||
              a.categoryName === accountId),
        ) || null
      : null;

  const isSpecificAccount = Boolean(selectedAccount);
  const scopeMode = selectedAccount
    ? (selectedAccount.accountType || selectedAccount.categoryGroup) === 'income'
      ? 'income'
      : 'expense'
    : normalizedCategoryType;

  const shouldIncludeInventory =
    includeInventory !== undefined
      ? Boolean(includeInventory)
      : scopeMode === 'all' && !isSpecificAccount;

  const baseRevenue =
    summary?.netRevenue !== undefined && summary?.netRevenue !== null
      ? Math.max(0, Math.round(Number(summary.netRevenue) || 0))
      : Math.max(0, Math.round(Number(allRawIncomeAcc?.amount) || 0));
  const baseExpense =
    summary?.totalOpex !== undefined && summary?.totalOpex !== null
      ? Math.max(0, Math.round(Number(summary.totalOpex) || 0))
      : allExpenseAccounts.reduce(
          (sum, acc) => sum + Math.max(0, Math.round(Number(acc.amount) || 0)),
          0,
        );
  const baseCompletedOrdersCount =
    summary?.completedOrdersCount !== undefined &&
    summary?.completedOrdersCount !== null
      ? Math.max(0, Math.round(Number(summary.completedOrdersCount) || 0))
      : Math.max(0, Math.round(Number(allRawIncomeAcc?.frequencyCount) || 0));
  const baseExpenseOrdersCount =
    summary?.expenseOrdersCount !== undefined &&
    summary?.expenseOrdersCount !== null
      ? Math.max(0, Math.round(Number(summary.expenseOrdersCount) || 0))
      : allExpenseAccounts.reduce(
          (sum, acc) =>
            sum + Math.max(0, Math.round(Number(acc.frequencyCount) || 0)),
          0,
        );

  const fullLedgerRows = [];
  if (allRawIncomeAcc || baseRevenue > 0 || baseCompletedOrdersCount > 0) {
    const trxCount = allRawIncomeAcc?.frequencyCount ?? baseCompletedOrdersCount;
    const amt = Math.max(
      0,
      Math.round(Number(allRawIncomeAcc?.amount ?? baseRevenue) || 0),
    );
    fullLedgerRows.push({
      id: allRawIncomeAcc?.id || 'penjualan_produk',
      categoryName: allRawIncomeAcc?.categoryName || 'Penjualan Produk',
      name: isId
        ? allRawIncomeAcc?.nameId || 'Penjualan Produk'
        : allRawIncomeAcc?.nameEn || 'Product Sales',
      category: isId ? 'Pemasukan' : 'Income',
      trxCount: Math.max(0, Math.round(Number(trxCount) || 0)),
      amount: amt,
      signedAmount: amt,
      isIncome: true,
    });
  }

  for (const exp of allExpenseAccounts) {
    const amt = Math.max(0, Math.round(Number(exp.amount) || 0));
    fullLedgerRows.push({
      id: exp.id,
      categoryName: exp.categoryName || exp.nameId || 'Modal Produk (Harga Beli)',
      name: isId
        ? exp.nameId || exp.categoryName || 'Modal Produk (Harga Beli)'
        : exp.nameEn || exp.categoryName || 'Product Cost (Buy Price)',
      category: isId ? 'Modal Produk' : 'Product Cost',
      trxCount: Math.max(0, Math.round(Number(exp.frequencyCount) || 0)),
      amount: amt,
      signedAmount: -amt,
      isIncome: false,
    });
  }

  const ledgerRows = isSpecificAccount
    ? fullLedgerRows.filter((row) => row.id === selectedAccount.id)
    : scopeMode === 'income'
      ? fullLedgerRows.filter((row) => row.isIncome)
      : scopeMode === 'expense'
        ? fullLedgerRows.filter((row) => !row.isIncome)
        : fullLedgerRows;

  let totalRevenue = baseRevenue;
  let totalExpense = baseExpense;
  let completedOrdersCount = baseCompletedOrdersCount;
  let expenseOrdersCount = baseExpenseOrdersCount;

  if (scopeMode === 'income') {
    if (isSpecificAccount) {
      totalRevenue = ledgerRows.reduce((s, r) => s + r.amount, 0);
      completedOrdersCount = ledgerRows.reduce((s, r) => s + r.trxCount, 0);
    }
    totalExpense = 0;
    expenseOrdersCount = 0;
  } else if (scopeMode === 'expense') {
    if (isSpecificAccount) {
      totalExpense = ledgerRows.reduce((s, r) => s + r.amount, 0);
      expenseOrdersCount = ledgerRows.reduce((s, r) => s + r.trxCount, 0);
    }
    totalRevenue = 0;
    completedOrdersCount = 0;
  }

  const profit = scopeMode === 'all' ? totalRevenue - totalExpense : 0;
  const totalTransactions =
    scopeMode === 'income'
      ? completedOrdersCount
      : scopeMode === 'expense'
        ? expenseOrdersCount
        : completedOrdersCount + expenseOrdersCount;
  const expenseRatioPct =
    scopeMode === 'all' && totalRevenue > 0
      ? Math.round((totalExpense / totalRevenue) * 1000) / 10
      : 0;
  const profitMarginPct =
    scopeMode === 'all' && totalRevenue > 0
      ? Math.round((profit / totalRevenue) * 1000) / 10
      : 0;

  const selectedPosName = isSpecificAccount
    ? (isId
        ? selectedAccount.nameId || selectedAccount.categoryName
        : selectedAccount.nameEn || selectedAccount.categoryName)
    : null;
  const categoryLabel = isSpecificAccount
    ? selectedPosName
    : scopeMode === 'income'
      ? isId
        ? 'Pemasukan (Semua Pos)'
        : 'Income (All Accounts)'
      : scopeMode === 'expense'
        ? isId
          ? 'Modal Produk (Harga Beli)'
          : 'Product Cost (Buy Price)'
        : isId
          ? 'Semua'
          : 'All';
  const categorySlug = isSpecificAccount
    ? selectedPosName
    : scopeMode === 'income'
      ? isId
        ? 'Pemasukan'
        : 'Income'
      : scopeMode === 'expense'
        ? isId
          ? 'Modal-Produk'
          : 'Product-Cost'
        : isId
          ? 'Semua'
          : 'All';

  const productLookup = buildProductLookup(products);
  const transactionRows = (Array.isArray(transactions) ? transactions : [])
    .filter((trx) => {
      if (!trx || trx.isDemoSeed) return false;
      if (trx.status && trx.status !== 'completed') return false;
      if (trx.type === 'expense') return false;
      return true;
    })
    .sort(
      (a, b) =>
        new Date(b.transactionDate || b.createdAt || 0).getTime() -
        new Date(a.transactionDate || a.createdAt || 0).getTime(),
    )
    .map((trx) => {
      const amt = Math.max(
        0,
        Math.round(Number(trx.finalAmount ?? trx.amount ?? 0) || 0),
      );
      const calc = calculateTransactionProductProfit(trx, productLookup);
      const isCostScope = scopeMode === 'expense';
      const displayAmt = isCostScope ? calc.costTotal : amt;
      const rawRef =
        trx.receiptNumber ||
        trx.invoiceNumber ||
        trx.transactionCode ||
        trx.description ||
        trx.id ||
        '-';
      const cleanNotes = String(trx.notes || '').trim();
      const cleanDesc = String(trx.description || '').trim();
      const noteText =
        cleanNotes ||
        (cleanDesc && cleanDesc !== rawRef ? cleanDesc : '') ||
        '-';
      const refText =
        noteText !== '-'
          ? `${rawRef} - ${noteText}`.slice(0, 72)
          : String(rawRef).slice(0, 72);
      const accountName = isCostScope
        ? isId
          ? 'Modal Produk'
          : 'Product Cost'
        : isId
          ? 'Penjualan Produk'
          : 'Product Sales';
      const paymentMethod = String(trx.paymentMethod || 'Tunai').trim();
      return {
        id: trx.id || refText,
        dateLabel: formatWibDate(trx.transactionDate || trx.createdAt, lang),
        reference: refText,
        accountName,
        paymentMethod,
        note: noteText,
        categoryLabel: isCostScope
          ? isId
            ? 'Modal Produk'
            : 'Product Cost'
          : isId
            ? 'Pemasukan'
            : 'Income',
        amount: displayAmt,
        costTotal: calc.costTotal,
        profit: calc.profit,
        signedAmount: isCostScope ? -displayAmt : displayAmt,
        isIncome: !isCostScope,
      };
    });

  const activeProducts = Array.isArray(products)
    ? products.filter(
        (p) => p && p.isActive !== false && p.salesType !== 'inactive',
      )
    : [];

  const productRows = activeProducts.map((p) => {
    const stock = Math.max(0, Math.round(Number(p.stock ?? p.stockQty ?? 0) || 0));
    const costPrice = resolveProductHpp(p);
    const sellingPrice = Math.max(
      0,
      Math.round(Number(p.sellingPrice ?? p.price ?? 0) || 0),
    );
    return {
      id: p.id,
      name: String(p.name || 'Produk'),
      stock,
      costPrice,
      sellingPrice,
      assetValue: stock * costPrice,
      potentialRevenue: stock * sellingPrice,
    };
  });

  const computedFromProducts = productRows.reduce(
    (acc, row) => ({
      totalStock: acc.totalStock + row.stock,
      totalCostValue: acc.totalCostValue + row.assetValue,
      totalSellingValue: acc.totalSellingValue + row.potentialRevenue,
      activeProductsCount: acc.activeProductsCount + 1,
    }),
    {
      totalStock: 0,
      totalCostValue: 0,
      totalSellingValue: 0,
      activeProductsCount: 0,
    },
  );

  const stockSummary =
    productRows.length > 0
      ? computedFromProducts
      : {
          totalStock: Math.max(
            0,
            Math.round(Number(inventoryValuation?.totalStock) || 0),
          ),
          totalCostValue: Math.max(
            0,
            Math.round(Number(inventoryValuation?.totalCostValue) || 0),
          ),
          totalSellingValue: Math.max(
            0,
            Math.round(Number(inventoryValuation?.totalSellingValue) || 0),
          ),
          activeProductsCount: Math.max(
            0,
            Math.round(Number(inventoryValuation?.activeProductsCount) || 0),
          ),
        };

  return {
    outletName: String(outletName || 'PumpkinutFood').trim(),
    periodLabel: String(periodLabel || (isId ? 'Semua' : 'All')).trim(),
    categoryLabel,
    categorySlug,
    scopeMode,
    isSpecificAccount,
    selectedAccountName: selectedPosName,
    includeInventory: shouldIncludeInventory,
    printedAtWib: `${formatWibDateTime(generatedAt, lang)} WIB`,
    dateSlug: getTodayWibKey().replace(/-/g, ''),
    summary: {
      totalRevenue,
      totalExpense,
      profit,
      completedOrdersCount,
      expenseOrdersCount,
      totalTransactions,
      expenseRatioPct,
      profitMarginPct,
    },
    ledgerRows,
    transactionRows,
    inventory: {
      ...stockSummary,
      products: productRows,
    },
  };
}

// CRC-32 lookup table for valid uncompressed ZIP (.xlsx) generation.
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildStoredZipBlob(entries) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes =
      entry.data instanceof Uint8Array ? entry.data : encoder.encode(entry.data);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const cdSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function columnLetters(colIndexZeroBased) {
  let n = colIndexZeroBased + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/**
 * OOXML Style indices mapped in xl/styles.xml:
 * 0: Regular text
 * 1: Page Title (14pt Bold dark)
 * 2: Section Header (10.5pt Bold orange on soft warm fill)
 * 3: Table Header (10pt Bold dark on slate fill + bottom border)
 * 4: Currency IDR ("Rp "#,##0)
 * 5: Bold Currency IDR (total rows)
 * 6: Integer / Unit (#,##0)
 * 7: Bold Integer / Unit (total rows)
 * 8: Percentage (0.0%)
 * 9: Muted metadata text
 * 10: Bold text on soft highlight fill (total row label)
 * 11: Profit positive bold currency (green on soft green)
 * 12: Profit negative bold currency (red on soft red)
 * 13: Right-aligned bold header (for numeric/table header columns)
 */
const XLSX_STYLE = {
  TEXT: 0,
  TITLE: 1,
  SECTION: 2,
  TH: 3,
  CURRENCY: 4,
  CURRENCY_BOLD: 5,
  INT: 6,
  INT_BOLD: 7,
  PCT: 8,
  MUTED: 9,
  TOTAL_LABEL: 10,
  PROFIT_POS: 11,
  PROFIT_NEG: 12,
  TH_RIGHT: 13,
};

function computeColumnWidths(rows) {
  const maxLengths = [];
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    row.forEach((rawCell, idx) => {
      const cell =
        rawCell && typeof rawCell === 'object' && 'v' in rawCell
          ? rawCell
          : { v: rawCell, s: XLSX_STYLE.TEXT };
      let len = 0;
      if (typeof cell.v === 'number') {
        if (
          cell.s === XLSX_STYLE.CURRENCY ||
          cell.s === XLSX_STYLE.CURRENCY_BOLD ||
          cell.s === XLSX_STYLE.PROFIT_POS ||
          cell.s === XLSX_STYLE.PROFIT_NEG
        ) {
          len = `Rp ${Math.abs(Math.round(cell.v)).toLocaleString('id-ID')}`.length + 4;
        } else if (cell.s === XLSX_STYLE.PCT) {
          len = 10;
        } else {
          len = String(Math.round(cell.v)).length + 4;
        }
      } else {
        len = String(cell.v ?? '').length;
      }
      maxLengths[idx] = Math.max(maxLengths[idx] || 10, len);
    });
  }
  return maxLengths.map((len) => Math.min(48, Math.max(12, len + 5)));
}

function buildWorksheetXml(rows) {
  const colWidths = computeColumnWidths(rows);
  const colsXml = colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`,
    )
    .join('');

  const rowXml = rows
    .map((row, rIdx) => {
      if (!Array.isArray(row) || row.length === 0) {
        return `<row r="${rIdx + 1}"/>`;
      }
      const cellsXml = row
        .map((rawCell, cIdx) => {
          const ref = `${columnLetters(cIdx)}${rIdx + 1}`;
          const cellObj =
            rawCell && typeof rawCell === 'object' && 'v' in rawCell
              ? rawCell
              : { v: rawCell, s: XLSX_STYLE.TEXT };
          const styleId = Number.isInteger(cellObj.s) ? cellObj.s : XLSX_STYLE.TEXT;

          if (typeof cellObj.v === 'number' && Number.isFinite(cellObj.v)) {
            return `<c r="${ref}" s="${styleId}"><v>${cellObj.v}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t>${escapeXml(
            cellObj.v ?? '',
          )}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${rowXml}</sheetData>
</worksheet>`;
}

export function buildXlsxBlob(sheets) {
  const safeSheets = sheets.map((s, idx) => ({
    name: String(s.name || `Sheet${idx + 1}`)
      .slice(0, 31)
      .replace(/[\\/?*[\]:]/g, '-'),
    rows: s.rows,
  }));

  const contentTypesOverrides = safeSheets
    .map(
      (_, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('');

  const workbookSheets = safeSheets
    .map(
      (s, idx) =>
        `<sheet name="${escapeXml(s.name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`,
    )
    .join('');

  const workbookRels = safeSheets
    .map(
      (_, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`,
    )
    .join('');

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="3">
    <numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0;-&quot;Rp &quot;#,##0;&quot;Rp &quot;0"/>
    <numFmt numFmtId="165" formatCode="#,##0"/>
    <numFmt numFmtId="166" formatCode="0.0%"/>
  </numFmts>
  <fonts count="7">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFC2410C"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><sz val="9"/><color rgb="FF64748B"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF15803D"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFB91C1C"/><name val="Calibri"/></font>
  </fonts>
  <fills count="7">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF7ED"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF0FDF4"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF2F2"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left/><right/><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="14">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="164" fontId="3" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="165" fontId="3" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="5" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="164" fontId="6" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right"/></xf>
  </cellXfs>
</styleSheet>`;

  const entries = [
    {
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${contentTypesOverrides}
</Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${workbookSheets}</sheets>
</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${workbookRels}
  <Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    {
      name: 'xl/styles.xml',
      data: stylesXml,
    },
    ...safeSheets.map((s, idx) => ({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      data: buildWorksheetXml(s.rows),
    })),
  ];

  return buildStoredZipBlob(entries);
}

export function buildExcelSheets(dataset, lang = 'ID') {
  const isId = lang === 'ID';
  const {
    summary,
    ledgerRows,
    transactionRows = [],
    inventory,
    outletName,
    periodLabel,
    categoryLabel,
    scopeMode,
    isSpecificAccount,
    includeInventory,
    printedAtWib,
  } = dataset;
  const profitStyle =
    summary.profit >= 0 ? XLSX_STYLE.PROFIT_POS : XLSX_STYLE.PROFIT_NEG;

  const summaryRows =
    scopeMode === 'income'
      ? [
          [
            { v: isId ? 'Total Pendapatan' : 'Total Revenue', s: XLSX_STYLE.TOTAL_LABEL },
            { v: summary.totalRevenue, s: XLSX_STYLE.PROFIT_POS },
            {
              v: `${formatIntId(summary.completedOrdersCount, lang)} ${isId ? 'transaksi' : 'transactions'}`,
              s: XLSX_STYLE.MUTED,
            },
          ],
          [
            { v: isId ? 'Jumlah Transaksi' : 'Total Transactions', s: XLSX_STYLE.TEXT },
            { v: summary.completedOrdersCount, s: XLSX_STYLE.INT },
            { v: categoryLabel, s: XLSX_STYLE.MUTED },
          ],
        ]
      : scopeMode === 'expense'
        ? [
            [
              { v: isId ? 'Total Pengeluaran' : 'Total Expenses', s: XLSX_STYLE.TOTAL_LABEL },
              { v: summary.totalExpense, s: XLSX_STYLE.PROFIT_NEG },
              {
                v: `${formatIntId(summary.expenseOrdersCount, lang)} ${isId ? 'transaksi' : 'transactions'}`,
                s: XLSX_STYLE.MUTED,
              },
            ],
            [
              { v: isId ? 'Jumlah Transaksi' : 'Total Transactions', s: XLSX_STYLE.TEXT },
              { v: summary.expenseOrdersCount, s: XLSX_STYLE.INT },
              { v: categoryLabel, s: XLSX_STYLE.MUTED },
            ],
          ]
        : [
            [
              { v: isId ? 'Total Pendapatan' : 'Total Revenue', s: XLSX_STYLE.TEXT },
              { v: summary.totalRevenue, s: XLSX_STYLE.CURRENCY },
              {
                v: `${formatIntId(summary.completedOrdersCount, lang)} ${isId ? 'transaksi' : 'transactions'}`,
                s: XLSX_STYLE.MUTED,
              },
            ],
            [
              { v: isId ? 'Pengeluaran' : 'Expenses', s: XLSX_STYLE.TEXT },
              { v: summary.totalExpense, s: XLSX_STYLE.CURRENCY },
              {
                v: `${formatPctId(summary.expenseRatioPct, lang, 1)}% ${isId ? 'dari pendapatan' : 'of revenue'}`,
                s: XLSX_STYLE.MUTED,
              },
            ],
            [
              { v: 'Profit', s: XLSX_STYLE.TOTAL_LABEL },
              { v: summary.profit, s: profitStyle },
              {
                v: `Margin ${formatPctId(summary.profitMarginPct, lang, 1)}%`,
                s: XLSX_STYLE.TOTAL_LABEL,
              },
            ],
            [
              { v: 'Margin Profit (%)', s: XLSX_STYLE.TEXT },
              { v: summary.profitMarginPct / 100, s: XLSX_STYLE.PCT },
              {
                v: isId ? 'Profit / Total Pendapatan' : 'Profit / Total Revenue',
                s: XLSX_STYLE.MUTED,
              },
            ],
          ];

  const ledgerTotalsRows =
    scopeMode === 'income'
      ? [
          [
            { v: isId ? 'Total Pendapatan' : 'Total Revenue', s: XLSX_STYLE.TOTAL_LABEL },
            { v: isId ? 'Pemasukan' : 'Income', s: XLSX_STYLE.TOTAL_LABEL },
            { v: summary.completedOrdersCount, s: XLSX_STYLE.INT_BOLD },
            { v: summary.totalRevenue, s: XLSX_STYLE.PROFIT_POS },
          ],
        ]
      : scopeMode === 'expense'
        ? [
            [
              { v: isId ? 'Total Pengeluaran' : 'Total Expenses', s: XLSX_STYLE.TOTAL_LABEL },
              { v: isId ? 'Pengeluaran' : 'Expense', s: XLSX_STYLE.TOTAL_LABEL },
              { v: summary.expenseOrdersCount, s: XLSX_STYLE.INT_BOLD },
              { v: -summary.totalExpense, s: XLSX_STYLE.PROFIT_NEG },
            ],
          ]
        : [
            [
              { v: isId ? 'Total Pendapatan' : 'Total Revenue', s: XLSX_STYLE.TOTAL_LABEL },
              { v: isId ? 'Pemasukan' : 'Income', s: XLSX_STYLE.TOTAL_LABEL },
              { v: summary.completedOrdersCount, s: XLSX_STYLE.INT_BOLD },
              { v: summary.totalRevenue, s: XLSX_STYLE.CURRENCY_BOLD },
            ],
            [
              { v: isId ? 'Total Pengeluaran' : 'Total Expenses', s: XLSX_STYLE.TOTAL_LABEL },
              { v: isId ? 'Pengeluaran' : 'Expense', s: XLSX_STYLE.TOTAL_LABEL },
              { v: summary.expenseOrdersCount, s: XLSX_STYLE.INT_BOLD },
              { v: -summary.totalExpense, s: XLSX_STYLE.CURRENCY_BOLD },
            ],
            [
              { v: 'Profit', s: XLSX_STYLE.TOTAL_LABEL },
              {
                v: `Margin ${formatPctId(summary.profitMarginPct, lang, 1)}%`,
                s: XLSX_STYLE.TOTAL_LABEL,
              },
              { v: '', s: XLSX_STYLE.TOTAL_LABEL },
              { v: summary.profit, s: profitStyle },
            ],
          ];

  const sheet1Rows = [
    [{ v: `${isId ? 'Laporan Keuangan' : 'Financial Report'} - ${outletName}`, s: XLSX_STYLE.TITLE }],
    [{ v: `${isId ? 'Periode' : 'Period'}: ${periodLabel}`, s: XLSX_STYLE.MUTED }],
    [{ v: `${isId ? 'Kategori' : 'Category'}: ${categoryLabel}`, s: XLSX_STYLE.MUTED }],
    [{ v: `${isId ? 'Tanggal Unduh' : 'Downloaded'}: ${printedAtWib}`, s: XLSX_STYLE.MUTED }],
    [],
    [
      { v: isId ? 'Ringkasan Utama' : 'Summary', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
    ],
    [
      { v: isId ? 'Metrik' : 'Metric', s: XLSX_STYLE.TH },
      { v: isId ? 'Nilai' : 'Value', s: XLSX_STYLE.TH_RIGHT },
      { v: isId ? 'Keterangan' : 'Notes', s: XLSX_STYLE.TH },
      { v: '', s: XLSX_STYLE.TH },
    ],
    ...summaryRows,
    [],
    [
      { v: isId ? 'Rincian Pos Keuangan' : 'Financial Breakdown', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
    ],
    [
      { v: isId ? 'Pos Keuangan' : 'Account', s: XLSX_STYLE.TH },
      { v: isId ? 'Kategori' : 'Category', s: XLSX_STYLE.TH },
      { v: isId ? 'Jumlah Transaksi' : 'Transactions', s: XLSX_STYLE.TH_RIGHT },
      { v: isId ? 'Nominal (Rp)' : 'Amount (Rp)', s: XLSX_STYLE.TH_RIGHT },
    ],
    ...ledgerRows.map((row) => [
      { v: row.name, s: XLSX_STYLE.TEXT },
      { v: row.category, s: XLSX_STYLE.TEXT },
      { v: row.trxCount, s: XLSX_STYLE.INT },
      { v: row.signedAmount, s: XLSX_STYLE.CURRENCY },
    ]),
    ...ledgerTotalsRows,
  ];

  const sheets = [
    { name: isId ? 'Laporan Keuangan' : 'Financial Report', rows: sheet1Rows },
  ];

  if ((isSpecificAccount || scopeMode !== 'all') && transactionRows.length > 0) {
    const trxTotal = transactionRows.reduce((s, t) => s + t.signedAmount, 0);
    const isExpReport = scopeMode === 'expense';
    const trxSheetRows = [
      [
        {
          v: `${isExpReport ? (isId ? 'Rincian Modal Produk' : 'Product Cost Details') : isId ? 'Rincian Transaksi' : 'Transaction Details'} - ${outletName}`,
          s: XLSX_STYLE.TITLE,
        },
      ],
      [{ v: `${isId ? 'Periode' : 'Period'}: ${periodLabel} | ${isId ? 'Kategori' : 'Category'}: ${categoryLabel}`, s: XLSX_STYLE.MUTED }],
      [],
      [
        { v: isId ? 'Tanggal' : 'Date', s: XLSX_STYLE.TH },
        { v: isId ? 'Pos Keuangan' : 'Account', s: XLSX_STYLE.TH },
        { v: isId ? 'No. Nota / Keterangan' : 'Receipt / Description', s: XLSX_STYLE.TH },
        { v: isId ? 'Kategori' : 'Category', s: XLSX_STYLE.TH },
        { v: isId ? 'Nominal (Rp)' : 'Amount (Rp)', s: XLSX_STYLE.TH_RIGHT },
        { v: isId ? 'Modal (Rp)' : 'Cost (Rp)', s: XLSX_STYLE.TH_RIGHT },
        { v: 'Profit (Rp)', s: XLSX_STYLE.TH_RIGHT },
      ],
      ...transactionRows.map((trx) => [
        { v: trx.dateLabel, s: XLSX_STYLE.TEXT },
        { v: trx.accountName, s: XLSX_STYLE.TEXT },
        { v: trx.reference, s: XLSX_STYLE.TEXT },
        { v: trx.categoryLabel, s: XLSX_STYLE.TEXT },
        { v: trx.signedAmount, s: XLSX_STYLE.CURRENCY },
        { v: trx.costTotal ?? 0, s: XLSX_STYLE.CURRENCY },
        { v: trx.profit ?? 0, s: XLSX_STYLE.CURRENCY },
      ]),
      [
        { v: 'Total', s: XLSX_STYLE.TOTAL_LABEL },
        { v: `${formatIntId(transactionRows.length, lang)} ${isId ? 'transaksi' : 'transactions'}`, s: XLSX_STYLE.TOTAL_LABEL },
        { v: '', s: XLSX_STYLE.TOTAL_LABEL },
        { v: '', s: XLSX_STYLE.TOTAL_LABEL },
        {
          v: trxTotal,
          s: trxTotal >= 0 ? XLSX_STYLE.PROFIT_POS : XLSX_STYLE.PROFIT_NEG,
        },
        {
          v: transactionRows.reduce((s, t) => s + (t.costTotal || 0), 0),
          s: XLSX_STYLE.CURRENCY_BOLD,
        },
        {
          v: transactionRows.reduce((s, t) => s + (t.profit || 0), 0),
          s: XLSX_STYLE.PROFIT_POS,
        },
      ],
    ];
    sheets.push({
      name: isId ? 'Rincian Transaksi' : 'Transaction Details',
      rows: trxSheetRows,
    });
  }

  if (includeInventory) {
    const sheetStockRows = [
      [{ v: `${isId ? 'Posisi Stok' : 'Inventory Stock'} - ${outletName}`, s: XLSX_STYLE.TITLE }],
      [{ v: `${isId ? 'Tanggal Unduh' : 'Downloaded'}: ${printedAtWib}`, s: XLSX_STYLE.MUTED }],
      [],
      [
        { v: isId ? 'Ringkasan Stok (Realtime)' : 'Stock Summary (Realtime)', s: XLSX_STYLE.SECTION },
        { v: '', s: XLSX_STYLE.SECTION },
      ],
      [
        { v: isId ? 'Komponen' : 'Metric', s: XLSX_STYLE.TH },
        { v: isId ? 'Nilai' : 'Value', s: XLSX_STYLE.TH_RIGHT },
      ],
      [
        { v: isId ? 'Total Stok (Unit)' : 'Total Stock (Units)', s: XLSX_STYLE.TEXT },
        { v: inventory.totalStock, s: XLSX_STYLE.INT },
      ],
      [
        { v: isId ? 'Jumlah Produk Aktif' : 'Active Products', s: XLSX_STYLE.TEXT },
        { v: inventory.activeProductsCount, s: XLSX_STYLE.INT },
      ],
      [
        { v: isId ? 'Nilai Aset Stok (Rp)' : 'Stock Cost Value (Rp)', s: XLSX_STYLE.TEXT },
        { v: inventory.totalCostValue, s: XLSX_STYLE.CURRENCY },
      ],
      [
        { v: isId ? 'Potensi Pendapatan Stok (Rp)' : 'Potential Revenue (Rp)', s: XLSX_STYLE.TEXT },
        { v: inventory.totalSellingValue, s: XLSX_STYLE.CURRENCY },
      ],
      [],
      [
        { v: isId ? 'Rincian Stok per Produk' : 'Stock Breakdown by Product', s: XLSX_STYLE.SECTION },
        { v: '', s: XLSX_STYLE.SECTION },
        { v: '', s: XLSX_STYLE.SECTION },
        { v: '', s: XLSX_STYLE.SECTION },
        { v: '', s: XLSX_STYLE.SECTION },
        { v: '', s: XLSX_STYLE.SECTION },
      ],
      [
        { v: isId ? 'Nama Produk' : 'Product Name', s: XLSX_STYLE.TH },
        { v: isId ? 'Stok (Unit)' : 'Stock (Unit)', s: XLSX_STYLE.TH_RIGHT },
        { v: isId ? 'Harga Modal (Rp)' : 'Cost Price (Rp)', s: XLSX_STYLE.TH_RIGHT },
        { v: isId ? 'Harga Jual (Rp)' : 'Selling Price (Rp)', s: XLSX_STYLE.TH_RIGHT },
        { v: isId ? 'Nilai Aset (Rp)' : 'Asset Value (Rp)', s: XLSX_STYLE.TH_RIGHT },
        { v: isId ? 'Potensi Pendapatan (Rp)' : 'Potential Revenue (Rp)', s: XLSX_STYLE.TH_RIGHT },
      ],
      ...inventory.products.map((prod) => [
        { v: prod.name, s: XLSX_STYLE.TEXT },
        { v: prod.stock, s: XLSX_STYLE.INT },
        { v: prod.costPrice, s: XLSX_STYLE.CURRENCY },
        { v: prod.sellingPrice, s: XLSX_STYLE.CURRENCY },
        { v: prod.assetValue, s: XLSX_STYLE.CURRENCY },
        { v: prod.potentialRevenue, s: XLSX_STYLE.CURRENCY },
      ]),
      [
        { v: 'Total', s: XLSX_STYLE.TOTAL_LABEL },
        { v: inventory.totalStock, s: XLSX_STYLE.INT_BOLD },
        { v: '', s: XLSX_STYLE.TOTAL_LABEL },
        { v: '', s: XLSX_STYLE.TOTAL_LABEL },
        { v: inventory.totalCostValue, s: XLSX_STYLE.CURRENCY_BOLD },
        { v: inventory.totalSellingValue, s: XLSX_STYLE.CURRENCY_BOLD },
      ],
    ];
    sheets.push({
      name: isId ? 'Posisi Stok' : 'Stock Position',
      rows: sheetStockRows,
    });
  }

  return sheets;
}

export function buildCsvBlob(dataset, lang = 'ID') {
  const isId = lang === 'ID';
  const {
    summary,
    ledgerRows,
    transactionRows = [],
    inventory,
    outletName,
    periodLabel,
    categoryLabel,
    scopeMode,
    isSpecificAccount,
    includeInventory,
    printedAtWib,
  } = dataset;

  const summaryLines =
    scopeMode === 'income'
      ? [
          [
            isId ? 'Total Pendapatan' : 'Total Revenue',
            summary.totalRevenue,
            `${formatIntId(summary.completedOrdersCount, lang)} ${isId ? 'transaksi' : 'transactions'}`,
          ]
            .map(escapeCsvCell)
            .join(','),
        ]
      : scopeMode === 'expense'
        ? [
            [
              isId ? 'Total Pengeluaran' : 'Total Expenses',
              summary.totalExpense,
              `${formatIntId(summary.expenseOrdersCount, lang)} ${isId ? 'transaksi' : 'transactions'}`,
            ]
              .map(escapeCsvCell)
              .join(','),
          ]
        : [
            [
              isId ? 'Total Pendapatan' : 'Total Revenue',
              summary.totalRevenue,
              `${formatIntId(summary.completedOrdersCount, lang)} ${isId ? 'transaksi' : 'transactions'}`,
            ]
              .map(escapeCsvCell)
              .join(','),
            [
              isId ? 'Pengeluaran' : 'Expenses',
              summary.totalExpense,
              `${formatPctId(summary.expenseRatioPct, lang, 1)}% ${isId ? 'dari pendapatan' : 'of revenue'}`,
            ]
              .map(escapeCsvCell)
              .join(','),
            [
              'Profit',
              summary.profit,
              `Margin ${formatPctId(summary.profitMarginPct, lang, 1)}%`,
            ]
              .map(escapeCsvCell)
              .join(','),
          ];

  const lines = [
    [isId ? 'Usaha' : 'Business', outletName].map(escapeCsvCell).join(','),
    [isId ? 'Periode' : 'Period', periodLabel].map(escapeCsvCell).join(','),
    [isId ? 'Kategori' : 'Category', categoryLabel].map(escapeCsvCell).join(','),
    [isId ? 'Tanggal Unduh' : 'Downloaded', printedAtWib].map(escapeCsvCell).join(','),
    '',
    escapeCsvCell(isId ? 'Ringkasan Keuangan' : 'Financial Summary'),
    [
      isId ? 'Metrik' : 'Metric',
      isId ? 'Nilai' : 'Value',
      isId ? 'Satuan / Keterangan' : 'Unit / Notes',
    ]
      .map(escapeCsvCell)
      .join(','),
    ...summaryLines,
    '',
    escapeCsvCell(isId ? 'Rincian Pos Keuangan' : 'Financial Breakdown'),
    [
      isId ? 'Pos Keuangan' : 'Account',
      isId ? 'Kategori' : 'Category',
      isId ? 'Jumlah Transaksi' : 'Transactions',
      isId ? 'Nominal' : 'Amount',
    ]
      .map(escapeCsvCell)
      .join(','),
    ...ledgerRows.map((row) =>
      [row.name, row.category, row.trxCount, row.signedAmount]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];

  if ((isSpecificAccount || scopeMode === 'expense') && transactionRows.length > 0) {
    const isExpReport = scopeMode === 'expense';
    lines.push(
      '',
      escapeCsvCell(
        isExpReport
          ? isId
            ? 'Rincian Modal Produk'
            : 'Product Cost Details'
          : isId
            ? 'Rincian Transaksi'
            : 'Transaction Details',
      ),
      [
        isId ? 'Tanggal' : 'Date',
        isId ? 'Pos Keuangan' : 'Account',
        isId ? 'No. Nota / Ket' : 'Receipt / Description',
        isId ? 'Kategori' : 'Category',
        isId ? 'Nominal' : 'Amount',
        isId ? 'Modal (Harga Beli)' : 'Cost (Buy Price)',
        'Profit',
      ]
        .map(escapeCsvCell)
        .join(','),
      ...transactionRows.map((trx) =>
        [
          trx.dateLabel,
          trx.accountName,
          trx.reference,
          trx.categoryLabel,
          trx.signedAmount,
          trx.costTotal ?? 0,
          trx.profit ?? 0,
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    );
  }

  if (includeInventory) {
    lines.push(
      '',
      escapeCsvCell(isId ? 'Posisi Stok Realtime' : 'Realtime Inventory Valuation'),
      [
        isId ? 'Komponen' : 'Item',
        isId ? 'Nilai' : 'Value',
        isId ? 'Keterangan' : 'Notes',
      ]
        .map(escapeCsvCell)
        .join(','),
      [
        isId ? 'Total Stok' : 'Total Stock',
        inventory.totalStock,
        `unit (${formatIntId(inventory.activeProductsCount, lang)} ${isId ? 'produk aktif' : 'active products'})`,
      ]
        .map(escapeCsvCell)
        .join(','),
      [
        isId ? 'Nilai Aset Stok' : 'Stock Asset Value',
        inventory.totalCostValue,
        'IDR',
      ]
        .map(escapeCsvCell)
        .join(','),
      [
        isId ? 'Potensi Pendapatan Stok' : 'Potential Revenue',
        inventory.totalSellingValue,
        'IDR',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
}

// Helvetica average/exact glyph width estimator in 1/1000 em for clean A4 alignment
const NARROW_CHARS = new Set(['i', 'l', 'I', '!', '.', ',', ':', ';', '|', "'", ' ']);
const MEDIUM_NARROW = new Set(['f', 'j', 'r', 't', '-', '(', ')', '[', ']', '/']);
const WIDE_CHARS = new Set(['m', 'w', 'M', 'W', '@', '%']);

function measurePdfTextWidth(text, fontSize = 9, bold = false) {
  const str = String(text ?? '');
  let emUnits = 0;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (ch === ' ') {
      emUnits += 278;
    } else if (NARROW_CHARS.has(ch)) {
      emUnits += 278;
    } else if (MEDIUM_NARROW.has(ch)) {
      emUnits += 350;
    } else if (WIDE_CHARS.has(ch)) {
      emUnits += 820;
    } else if (ch >= '0' && ch <= '9') {
      emUnits += 556;
    } else if (ch >= 'A' && ch <= 'Z') {
      emUnits += 675;
    } else {
      emUnits += 535;
    }
  }
  const boldFactor = bold ? 1.04 : 1;
  return (emUnits / 1000) * fontSize * boldFactor;
}

function encodePdfWinAnsi(text) {
  const str = String(text ?? '')
    .replace(/–/g, '-')
    .replace(/—/g, '-');
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    const code = str.charCodeAt(i);
    if (ch === '\\') out += '\\\\';
    else if (ch === '(') out += '\\(';
    else if (ch === ')') out += '\\)';
    else if (code === 0x2022) out += '\\225'; // Bullet (•) in WinAnsiEncoding
    else if (code >= 0x20 && code <= 0x7e) out += ch;
    else out += ' ';
  }
  return out;
}

function truncatePdfText(text, maxWidthPt, fontSize, bold = false) {
  const raw = String(text ?? '');
  if (measurePdfTextWidth(raw, fontSize, bold) <= maxWidthPt) return raw;
  let trimmed = raw;
  while (trimmed.length > 1 && measurePdfTextWidth(`${trimmed}...`, fontSize, bold) > maxWidthPt) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

function pdfRgb(hex, stroke = false) {
  const clean = hex.replace('#', '');
  const r = (Number.parseInt(clean.slice(0, 2), 16) / 255).toFixed(3);
  const g = (Number.parseInt(clean.slice(2, 4), 16) / 255).toFixed(3);
  const b = (Number.parseInt(clean.slice(4, 6), 16) / 255).toFixed(3);
  return `${r} ${g} ${b} ${stroke ? 'RG' : 'rg'}`;
}

export function buildFinancialPdfBlob(dataset, lang = 'ID') {
  const isId = lang === 'ID';
  const {
    summary,
    ledgerRows,
    transactionRows = [],
    inventory,
    outletName,
    periodLabel,
    categoryLabel,
    scopeMode,
    isSpecificAccount,
    includeInventory,
    printedAtWib,
  } = dataset;
  const isProfitPositive = summary.profit >= 0;

  const PAGE_W = 595;
  const MARGIN = 36;
  const CONTENT_W = PAGE_W - MARGIN * 2; // 523pt
  const RIGHT_EDGE = PAGE_W - MARGIN; // 559pt

  const pages = [];
  let cmds = [];

  const drawRect = (x, y, w, h, fillHex = null, strokeHex = null, lineWidth = 0.75) => {
    if (fillHex) {
      cmds.push('q');
      cmds.push(pdfRgb(fillHex, false));
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      cmds.push('Q');
    }
    if (strokeHex) {
      cmds.push('q');
      cmds.push(`${lineWidth} w`);
      cmds.push(pdfRgb(strokeHex, true));
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      cmds.push('Q');
    }
  };

  const drawLine = (x1, y1, x2, y2, hex = '#E2E8F0', lineWidth = 0.6) => {
    cmds.push('q');
    cmds.push(`${lineWidth} w`);
    cmds.push(pdfRgb(hex, true));
    cmds.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    cmds.push('Q');
  };

  const drawText = (
    text,
    x,
    y,
    { size = 9, bold = false, color = '#0F172A', align = 'left', maxWidth = null } = {},
  ) => {
    const finalStr = maxWidth ? truncatePdfText(text, maxWidth, size, bold) : String(text ?? '');
    const width = measurePdfTextWidth(finalStr, size, bold);
    const drawX = align === 'right' ? x - width : x;
    cmds.push('BT');
    cmds.push(`${bold ? '/F2' : '/F1'} ${size} Tf`);
    cmds.push(pdfRgb(color, false));
    cmds.push(`1 0 0 1 ${drawX.toFixed(2)} ${y.toFixed(2)} Tm`);
    cmds.push(`(${encodePdfWinAnsi(finalStr)}) Tj`);
    cmds.push('ET');
  };

  const renderPageHeader = (compact = false) => {
    drawText(outletName, MARGIN, 800, { size: 10.5, bold: true, color: '#EA580C' });
    drawText(isId ? 'Laporan Keuangan' : 'Financial Report', MARGIN, 778, {
      size: compact ? 15 : 18,
      bold: true,
      color: '#0F172A',
    });
    drawText(`${isId ? 'Periode' : 'Period'}: ${periodLabel}`, RIGHT_EDGE, 802, {
      size: 9,
      bold: true,
      color: '#1E293B',
      align: 'right',
    });
    drawText(`${isId ? 'Kategori' : 'Category'}: ${categoryLabel}`, RIGHT_EDGE, 789, {
      size: 8.5,
      bold: true,
      color: '#EA580C',
      align: 'right',
    });
    drawText(`${isId ? 'Dicetak' : 'Printed'}: ${printedAtWib}`, RIGHT_EDGE, 776, {
      size: 8,
      color: '#64748B',
      align: 'right',
    });
    drawLine(MARGIN, 762, RIGHT_EDGE, 762, '#F25C10', 1.5);
  };

  const startNewPage = (compactHeader = false) => {
    if (cmds.length > 0) {
      pages.push(cmds);
    }
    cmds = [];
    renderPageHeader(compactHeader);
    return compactHeader ? 740 : 746;
  };

  let cursorY = startNewPage(false);

  // Summary Cards adapted cleanly to scopeMode
  const cards =
    scopeMode === 'income'
      ? [
          {
            title: isId ? 'Total Pendapatan' : 'Total Revenue',
            value: `+${formatRupiah(summary.totalRevenue, true)}`,
            sub: categoryLabel,
            fill: '#F0FDF4',
            border: '#BBF7D0',
            valColor: '#15803D',
            subColor: '#15803D',
            accentSub: true,
          },
          {
            title: isId ? 'Total Transaksi' : 'Total Transactions',
            value: `${formatIntId(summary.completedOrdersCount, lang)} ${isId ? 'transaksi' : 'transactions'}`,
            sub: `${isId ? 'Periode' : 'Period'}: ${periodLabel}`,
            fill: '#F8FAFC',
            border: '#E2E8F0',
            valColor: '#0F172A',
            subColor: '#64748B',
            accentSub: false,
          },
        ]
      : scopeMode === 'expense'
        ? [
            {
              title: isId ? 'Total Pengeluaran' : 'Total Expenses',
              value: formatRupiah(summary.totalExpense, true),
              sub: categoryLabel,
              fill: '#FEF2F2',
              border: '#FECACA',
              valColor: '#B91C1C',
              subColor: '#B91C1C',
              accentSub: true,
            },
            {
              title: isId ? 'Total Transaksi' : 'Total Transactions',
              value: `${formatIntId(summary.expenseOrdersCount, lang)} ${isId ? 'transaksi' : 'transactions'}`,
              sub: `${isId ? 'Periode' : 'Period'}: ${periodLabel}`,
              fill: '#F8FAFC',
              border: '#E2E8F0',
              valColor: '#0F172A',
              subColor: '#64748B',
              accentSub: false,
            },
          ]
        : [
            {
              title: isId ? 'Total Pendapatan' : 'Total Revenue',
              value: formatRupiah(summary.totalRevenue, true),
              sub: `${formatIntId(summary.completedOrdersCount, lang)} ${isId ? 'transaksi' : 'transactions'}`,
              fill: '#FFFBF7',
              border: '#FED7AA',
              valColor: '#0F172A',
              subColor: '#64748B',
              accentSub: false,
            },
            {
              title: isId ? 'Pengeluaran' : 'Expenses',
              value: formatRupiah(summary.totalExpense, true),
              sub: `${formatPctId(summary.expenseRatioPct, lang, 1)}% ${isId ? 'dari pendapatan' : 'of revenue'}`,
              fill: '#F8FAFC',
              border: '#E2E8F0',
              valColor: '#0F172A',
              subColor: '#64748B',
              accentSub: false,
            },
            {
              title: 'Profit',
              value: formatSignedRupiah(summary.profit, true),
              sub: `Margin ${formatPctId(summary.profitMarginPct, lang, 1)}%`,
              fill: isProfitPositive ? '#F0FDF4' : '#FEF2F2',
              border: isProfitPositive ? '#BBF7D0' : '#FECACA',
              valColor: isProfitPositive ? '#15803D' : '#B91C1C',
              subColor: isProfitPositive ? '#15803D' : '#B91C1C',
              accentSub: true,
            },
          ];

  const cardGap = 11;
  const cardW = (CONTENT_W - cardGap * (cards.length - 1)) / cards.length;
  const cardH = 60;
  const cardBottomY = cursorY - cardH;

  cards.forEach((c, idx) => {
    const cx = MARGIN + idx * (cardW + cardGap);
    drawRect(cx, cardBottomY, cardW, cardH, c.fill, c.border, 0.8);
    drawText(c.title, cx + 11, cardBottomY + 44, {
      size: 8.5,
      bold: true,
      color: '#64748B',
    });
    drawText(c.value, cx + 11, cardBottomY + 24, {
      size: 13.5,
      bold: true,
      color: c.valColor,
      maxWidth: cardW - 22,
    });
    drawText(c.sub, cx + 11, cardBottomY + 9, {
      size: 8,
      bold: c.accentSub,
      color: c.subColor,
      maxWidth: cardW - 22,
    });
  });

  cursorY = cardBottomY - 22;

  // Section 1: Unified Ledger Table
  const drawTableHeader = (topY) => {
    drawText(isId ? 'Rincian Pos Keuangan' : 'Financial Breakdown', MARGIN, topY, {
      size: 10.5,
      bold: true,
      color: '#0F172A',
    });
    const headerTop = topY - 9;
    const headerH = 22;
    drawRect(MARGIN, headerTop - headerH, CONTENT_W, headerH, '#F1F5F9', '#E2E8F0', 0.7);
    const textY = headerTop - 14.5;
    drawText(isId ? 'Pos Keuangan' : 'Account', MARGIN + 10, textY, {
      size: 8.5,
      bold: true,
      color: '#475569',
    });
    drawText(isId ? 'Kategori' : 'Category', MARGIN + 230, textY, {
      size: 8.5,
      bold: true,
      color: '#475569',
    });
    drawText(isId ? 'Transaksi' : 'Transactions', MARGIN + 368, textY, {
      size: 8.5,
      bold: true,
      color: '#475569',
      align: 'right',
    });
    drawText('Nominal', RIGHT_EDGE - 10, textY, {
      size: 8.5,
      bold: true,
      color: '#475569',
      align: 'right',
    });
    return headerTop - headerH;
  };

  cursorY = drawTableHeader(cursorY);

  const rowH = 21;
  for (let i = 0; i < ledgerRows.length; i += 1) {
    if (cursorY - rowH < 96) {
      cursorY = startNewPage(true);
      cursorY = drawTableHeader(cursorY);
    }
    const row = ledgerRows[i];
    const rowBottom = cursorY - rowH;
    if (i % 2 === 1) {
      drawRect(MARGIN, rowBottom, CONTENT_W, rowH, '#FAFAFA', null);
    }
    drawLine(MARGIN, rowBottom, RIGHT_EDGE, rowBottom, '#E2E8F0', 0.5);

    const textY = rowBottom + 7;
    drawText(row.name, MARGIN + 10, textY, {
      size: 8.8,
      bold: row.isIncome,
      color: '#0F172A',
      maxWidth: 210,
    });
    drawText(row.category, MARGIN + 230, textY, {
      size: 8.5,
      color: row.isIncome ? '#15803D' : '#64748B',
    });
    drawText(formatIntId(row.trxCount, lang), MARGIN + 368, textY, {
      size: 8.8,
      color: '#334155',
      align: 'right',
    });
    drawText(formatSignedRupiah(row.signedAmount, true), RIGHT_EDGE - 10, textY, {
      size: 8.8,
      bold: true,
      color: row.isIncome ? '#15803D' : '#B91C1C',
      align: 'right',
    });

    cursorY = rowBottom;
  }

  // Closing Total Rows adapted cleanly to scopeMode
  const totalsRows =
    scopeMode === 'income'
      ? [
          {
            label: isId ? 'Total Pendapatan' : 'Total Revenue',
            tag: isId ? 'Pemasukan' : 'Income',
            count: formatIntId(summary.completedOrdersCount, lang),
            value: `+${formatRupiah(summary.totalRevenue, true)}`,
            fill: '#F0FDF4',
            valColor: '#15803D',
          },
        ]
      : scopeMode === 'expense'
        ? [
            {
              label: isId ? 'Total Pengeluaran' : 'Total Expenses',
              tag: isId ? 'Pengeluaran' : 'Expense',
              count: formatIntId(summary.expenseOrdersCount, lang),
              value: `-${formatRupiah(summary.totalExpense, true)}`,
              fill: '#FEF2F2',
              valColor: '#B91C1C',
            },
          ]
        : [
            {
              label: isId ? 'Total Pendapatan' : 'Total Revenue',
              tag: isId ? 'Pemasukan' : 'Income',
              count: formatIntId(summary.completedOrdersCount, lang),
              value: formatRupiah(summary.totalRevenue, true),
              fill: '#F8FAFC',
              valColor: '#0F172A',
            },
            {
              label: isId ? 'Total Pengeluaran' : 'Total Expenses',
              tag: isId ? 'Pengeluaran' : 'Expense',
              count: formatIntId(summary.expenseOrdersCount, lang),
              value: `-${formatRupiah(summary.totalExpense, true)}`,
              fill: '#F8FAFC',
              valColor: '#B91C1C',
            },
            {
              label: 'Profit',
              tag: `Margin ${formatPctId(summary.profitMarginPct, lang, 1)}%`,
              count: '',
              value: formatSignedRupiah(summary.profit, true),
              fill: isProfitPositive ? '#F0FDF4' : '#FEF2F2',
              valColor: isProfitPositive ? '#15803D' : '#B91C1C',
            },
          ];

  if (cursorY - totalsRows.length * rowH < 60) {
    cursorY = startNewPage(true);
  }

  for (const tRow of totalsRows) {
    const rowBottom = cursorY - rowH;
    drawRect(MARGIN, rowBottom, CONTENT_W, rowH, tRow.fill, '#CBD5E1', 0.6);
    const textY = rowBottom + 7;
    drawText(tRow.label, MARGIN + 10, textY, {
      size: 9,
      bold: true,
      color: '#0F172A',
    });
    drawText(tRow.tag, MARGIN + 230, textY, {
      size: 8.5,
      bold: true,
      color: tRow.valColor,
    });
    if (tRow.count) {
      drawText(tRow.count, MARGIN + 368, textY, {
        size: 8.8,
        bold: true,
        color: '#0F172A',
        align: 'right',
      });
    }
    drawText(tRow.value, RIGHT_EDGE - 10, textY, {
      size: 9.2,
      bold: true,
      color: tRow.valColor,
      align: 'right',
    });
    cursorY = rowBottom;
  }

  // Optional Section: Transaction Details when specific account or Product Cost scope is chosen
  if ((isSpecificAccount || scopeMode === 'expense') && transactionRows.length > 0) {
    const isExpReport = scopeMode === 'expense';
    const maxPdfTrx = 60;
    const shownTrx = transactionRows.slice(0, maxPdfTrx);
    const drawTrxHeader = (topY) => {
      drawText(
        isExpReport
          ? isId
            ? `Rincian Modal Produk (${categoryLabel})`
            : `Product Cost Details (${categoryLabel})`
          : isId
            ? `Rincian Transaksi (${categoryLabel})`
            : `Transaction Details (${categoryLabel})`,
        MARGIN,
        topY,
        { size: 10.5, bold: true, color: '#0F172A' },
      );
      const headerTop = topY - 9;
      const headerH = 21;
      drawRect(MARGIN, headerTop - headerH, CONTENT_W, headerH, '#F1F5F9', '#E2E8F0', 0.7);
      const textY = headerTop - 14;
      drawText(isId ? 'Tanggal' : 'Date', MARGIN + 10, textY, {
        size: 8.2,
        bold: true,
        color: '#475569',
      });
      drawText(
        isId ? 'No. Nota / Keterangan' : 'Receipt / Note',
        MARGIN + 92,
        textY,
        { size: 8.2, bold: true, color: '#475569' },
      );
      drawText(
        isExpReport ? (isId ? 'Metode' : 'Method') : isId ? 'Pos' : 'Account',
        MARGIN + 225,
        textY,
        { size: 8.2, bold: true, color: '#475569' },
      );
      drawText(
        isExpReport ? (isId ? 'Catatan' : 'Notes') : '',
        MARGIN + 296,
        textY,
        { size: 8.2, bold: true, color: '#475569' },
      );
      drawText(isExpReport ? (isId ? 'Modal' : 'Cost') : 'Nominal', RIGHT_EDGE - 10, textY, {
        size: 8.2,
        bold: true,
        color: '#475569',
        align: 'right',
      });
      return headerTop - headerH;
    };

    if (cursorY - 22 - 44 < 68) {
      cursorY = startNewPage(true);
    } else {
      cursorY -= 20;
    }
    cursorY = drawTrxHeader(cursorY);

    const trxRowH = 19;
    for (let i = 0; i < shownTrx.length; i += 1) {
      if (cursorY - trxRowH < 56) {
        cursorY = startNewPage(true);
        cursorY = drawTrxHeader(cursorY);
      }
      const trx = shownTrx[i];
      const rowBottom = cursorY - trxRowH;
      if (i % 2 === 1) {
        drawRect(MARGIN, rowBottom, CONTENT_W, trxRowH, '#FAFAFA', null);
      }
      drawLine(MARGIN, rowBottom, RIGHT_EDGE, rowBottom, '#E2E8F0', 0.45);
      const textY = rowBottom + 6;
      drawText(trx.dateLabel, MARGIN + 10, textY, {
        size: 8,
        color: '#475569',
        maxWidth: 78,
      });
      if (isExpReport) {
        drawText(trx.accountName, MARGIN + 92, textY, {
          size: 8.2,
          bold: true,
          color: '#0F172A',
          maxWidth: 125,
        });
        drawText(trx.paymentMethod, MARGIN + 225, textY, {
          size: 8,
          color: '#475569',
          maxWidth: 66,
        });
        drawText(trx.note, MARGIN + 296, textY, {
          size: 8,
          color: '#475569',
          maxWidth: 145,
        });
      } else {
        drawText(trx.reference, MARGIN + 92, textY, {
          size: 8.2,
          color: '#0F172A',
          maxWidth: 126,
        });
        drawText(trx.accountName, MARGIN + 225, textY, {
          size: 8,
          color: '#475569',
          maxWidth: 195,
        });
      }
      drawText(formatSignedRupiah(trx.signedAmount, true), RIGHT_EDGE - 10, textY, {
        size: 8.4,
        bold: true,
        color: trx.isIncome ? '#15803D' : '#B91C1C',
        align: 'right',
      });
      cursorY = rowBottom;
    }

    if (transactionRows.length > maxPdfTrx) {
      if (cursorY - 18 < 50) {
        cursorY = startNewPage(true);
      }
      cursorY -= 14;
      drawText(
        isId
          ? `+ ${formatIntId(transactionRows.length - maxPdfTrx, lang)} transaksi lainnya tersedia lengkap di unduhan Excel (.xlsx)`
          : `+ ${formatIntId(transactionRows.length - maxPdfTrx, lang)} more transactions available in Excel (.xlsx)`,
        MARGIN,
        cursorY,
        { size: 8, color: '#64748B' },
      );
    }
  }

  // Optional Stock Position Block (Realtime)
  if (includeInventory) {
    const stockCardW = (CONTENT_W - cardGap * 2) / 3;
    const stockBlockHeight = 76;
    if (cursorY - 22 - stockBlockHeight < 52) {
      cursorY = startNewPage(true);
    } else {
      cursorY -= 22;
    }

    drawText(isId ? 'Posisi Stok (Realtime)' : 'Stock Position (Realtime)', MARGIN, cursorY, {
      size: 10.5,
      bold: true,
      color: '#0F172A',
    });

    const stockCardY = cursorY - 10 - 52;
    const stockCards = [
      {
        title: isId ? 'Total Stok' : 'Total Stock',
        value: `${formatIntId(inventory.totalStock, lang)} unit`,
        sub: `${formatIntId(inventory.activeProductsCount, lang)} ${isId ? 'produk aktif' : 'active products'}`,
      },
      {
        title: isId ? 'Nilai Aset Stok (Modal)' : 'Stock Cost Value',
        value: formatRupiah(inventory.totalCostValue, true),
        sub: '',
      },
      {
        title: isId ? 'Potensi Pendapatan Stok' : 'Potential Revenue',
        value: formatRupiah(inventory.totalSellingValue, true),
        sub: '',
      },
    ];

    stockCards.forEach((sc, idx) => {
      const sx = MARGIN + idx * (stockCardW + cardGap);
      drawRect(sx, stockCardY, stockCardW, 52, '#F8FAFC', '#E2E8F0', 0.75);
      drawText(sc.title, sx + 11, stockCardY + 36, {
        size: 8.2,
        bold: true,
        color: '#64748B',
      });
      drawText(sc.value, sx + 11, sc.sub ? stockCardY + 19 : stockCardY + 15, {
        size: 12,
        bold: true,
        color: '#0F172A',
        maxWidth: stockCardW - 22,
      });
      if (sc.sub) {
        drawText(sc.sub, sx + 11, stockCardY + 7, {
          size: 7.8,
          color: '#64748B',
        });
      }
    });
  }

  if (cmds.length > 0) {
    pages.push(cmds);
  }

  const totalPages = pages.length;
  const encoder = new TextEncoder();
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj('');
  const pagesId = addObj('');
  const fontRegularId = addObj(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  );
  const fontBoldId = addObj(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  );

  const pageIds = [];
  for (let p = 0; p < totalPages; p += 1) {
    cmds = [...pages[p]];
    drawLine(MARGIN, 42, RIGHT_EDGE, 42, '#E2E8F0', 0.6);
    drawText(
      isId
        ? 'PumpkinutFood \u2022 Data tersinkronisasi realtime'
        : 'PumpkinutFood \u2022 Realtime database synced',
      MARGIN,
      28,
      { size: 8, color: '#64748B' },
    );
    drawText(
      isId ? `Halaman ${p + 1} dari ${totalPages}` : `Page ${p + 1} of ${totalPages}`,
      RIGHT_EDGE,
      28,
      { size: 8, bold: true, color: '#475569', align: 'right' },
    );

    const streamStr = cmds.join('\n');
    const streamLen = encoder.encode(streamStr).length;
    const contentId = addObj(
      `<< /Length ${streamLen} >>\nstream\n${streamStr}\nendstream`,
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const chunks = [encoder.encode('%PDF-1.4\n')];
  const offsets = [0];
  let byteOffset = chunks[0].length;

  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(byteOffset);
    const objBytes = encoder.encode(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
    chunks.push(objBytes);
    byteOffset += objBytes.length;
  }

  const xrefStart = byteOffset;
  const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`];
  for (let i = 1; i <= objects.length; i += 1) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  xrefLines.push(
    `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`,
  );
  chunks.push(encoder.encode(xrefLines.join('')));

  return new Blob(chunks, { type: 'application/pdf' });
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportFinancialReport({
  format = 'xlsx', // 'xlsx' | 'csv' | 'pdf'
  outletName = 'PumpkinutFood',
  periodCode = getCurrentMonthPeriodKey(),
  periodLabel = 'Semua',
  accounts = [],
  summary,
  inventoryValuation = null,
  products = [],
  transactions = [],
  categoryType = 'all',
  accountId = 'all',
  includeInventory,
  permissions = { export: true, financial_access: true },
  lang = 'ID',
}) {
  const isId = lang === 'ID';

  if (permissions && permissions.export === false) {
    throw new Error(
      isId
        ? 'Akses ekspor ditolak: peran Anda tidak memiliki izin ekspor laporan keuangan.'
        : 'Export denied: your role lacks financial export permission.',
    );
  }

  const dataset = buildFinancialExportDataset({
    outletName,
    periodLabel,
    accounts,
    summary,
    inventoryValuation,
    products,
    transactions,
    categoryType,
    accountId,
    includeInventory,
    generatedAt: new Date(),
    lang,
  });

  const hasFinancialData =
    dataset.ledgerRows.length > 0 || dataset.summary.totalTransactions > 0;
  const hasStockData =
    dataset.includeInventory && dataset.inventory.activeProductsCount > 0;

  if (!hasFinancialData && !hasStockData) {
    throw new Error(
      isId
        ? 'Belum ada data pada filter ini.'
        : 'There is no data matching this filter.',
    );
  }

  const periodSlug = sanitizeFilenameSegment(
    periodLabel || periodCode,
    isId ? 'Semua' : 'All',
  );
  const categorySlug = sanitizeFilenameSegment(
    dataset.categorySlug,
    isId ? 'Semua' : 'All',
  );
  const baseFilename =
    dataset.scopeMode === 'expense'
      ? `Laporan-Modal-Produk-PumpkinutFood-${periodSlug}-${dataset.dateSlug}`
      : dataset.scopeMode === 'income'
        ? `Laporan-Pemasukan-PumpkinutFood-${periodSlug}-${categorySlug}-${dataset.dateSlug}`
        : `Laporan-Keuangan-PumpkinutFood-${periodSlug}-${categorySlug}-${dataset.dateSlug}`;

  if (format === 'xlsx') {
    const sheets = buildExcelSheets(dataset, lang);
    const blob = buildXlsxBlob(sheets);
    const filename = `${baseFilename}.xlsx`;
    triggerDownload(blob, filename);
    return {
      filename,
      format: 'xlsx',
      sheetCount: sheets.length,
      endpoint: FINANCIAL_API_ENDPOINTS.EXPORT,
    };
  }

  if (format === 'pdf') {
    const blob = buildFinancialPdfBlob(dataset, lang);
    const filename = `${baseFilename}.pdf`;
    triggerDownload(blob, filename);
    return {
      filename,
      format: 'pdf',
      sheetCount: 1,
      endpoint: FINANCIAL_API_ENDPOINTS.EXPORT,
    };
  }

  const blob = buildCsvBlob(dataset, lang);
  const filename = `${baseFilename}.csv`;
  triggerDownload(blob, filename);

  return {
    filename,
    format: 'csv',
    sheetCount: 1,
    endpoint: FINANCIAL_API_ENDPOINTS.EXPORT,
  };
}

export function exportAccountDetailCsv(account, sourceData, periodLabel, lang = 'ID') {
  const isId = lang === 'ID';
  const rows = [
    [isId ? 'Detail Pos Keuangan PumpkinutFood' : 'PumpkinutFood Account Detail'],
    [isId ? 'Pos Keuangan' : 'Account', isId ? account.nameId : account.nameEn],
    [isId ? 'Periode' : 'Period', periodLabel],
    [isId ? 'Nominal' : 'Amount', account.amount || 0],
    [],
    [
      isId ? 'Referensi' : 'Reference',
      isId ? 'Tanggal' : 'Date',
      isId ? 'Deskripsi' : 'Description',
      isId ? 'Pelanggan' : 'Customer',
      isId ? 'Kasir / Pelaksana' : 'Actor',
      isId ? 'Nominal' : 'Amount',
      'Status',
    ],
    ...(sourceData?.transactions || []).map((t) => [
      t.id,
      formatWibDate(t.transactionDate || t.createdAt, lang),
      t.description,
      t.customerName || (t.type === 'income' ? 'Pelanggan Umum' : '-'),
      t.cashierName || '-',
      t.amount || 0,
      t.status,
    ]),
    ...(sourceData?.adjustments || []).map((j) => [
      j.id,
      formatWibDate(j.createdAt, lang),
      `Koreksi: ${j.reason}`,
      '-',
      j.createdBy,
      j.amount || 0,
      j.direction,
    ]),
  ];

  const csvContent = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const filename = `Rincian-${sanitizeFilenameSegment(isId ? account.nameId : account.nameEn)}-${getTodayWibKey().replace(/-/g, '')}.csv`;
  triggerDownload(blob, filename);
  return { filename };
}

export function exportCustomersCsv(customers = [], statsMap = new Map(), lang = 'ID') {
  const isId = lang === 'ID';
  const rows = [
    [
      isId ? 'Nama Pelanggan' : 'Customer Name',
      isId ? 'Tipe' : 'Type',
      isId ? 'No. HP / WhatsApp' : 'Phone / WhatsApp',
      'Email',
      isId ? 'Alamat' : 'Address',
      isId ? 'Total Transaksi' : 'Orders Count',
      isId ? 'Total Belanja (IDR)' : 'Total Spend (IDR)',
      isId ? 'Transaksi Terakhir' : 'Last Order',
      isId ? 'Catatan' : 'Notes',
    ],
    ...customers.map((cust) => {
      const stat = statsMap instanceof Map ? statsMap.get(cust.id) : statsMap?.[cust.id];
      return [
        cust.name || '-',
        cust.customerType || 'Reguler',
        cust.phone || '-',
        cust.email || '-',
        cust.address || '-',
        stat?.completedCount || 0,
        stat?.totalSpend || 0,
        stat?.lastTransactionAt ? formatWibDate(stat.lastTransactionAt, lang) : '-',
        cust.notes || '-',
      ];
    }),
  ];

  const csvContent = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const filename = `Data-Pelanggan-PumpkinutFood-${getTodayWibKey().replace(/-/g, '')}.csv`;
  triggerDownload(blob, filename);
  return { filename, exportedCount: customers.length };
}

function normalizeExportChannel(rawChannel, type, lang = 'ID') {
  const isId = lang === 'ID';
  const cleaned = String(rawChannel || '').trim().toLowerCase();
  if (type === 'expense') {
    if (cleaned === 'whatsapp' || cleaned === 'wa') return 'WhatsApp';
    return '-';
  }
  if (cleaned === 'whatsapp' || cleaned === 'wa' || cleaned.includes('whatsapp')) {
    return 'WhatsApp';
  }
  return isId ? 'Toko Fisik' : 'In-Store';
}

function normalizePaymentLabel(filterKey, lang = 'ID') {
  const isId = lang === 'ID';
  if (filterKey === 'qris') return 'QRIS';
  if (filterKey === 'transfer') return 'Transfer';
  return isId ? 'Tunai' : 'Cash';
}

function resolveLookupName(mapObj, key) {
  if (!key || !mapObj) return '';
  if (mapObj instanceof Map) {
    return mapObj.get(key)?.name || '';
  }
  return mapObj[key]?.name || '';
}

/**
 * Single centralized dataset builder for Riwayat Transaksi PDF (Landscape), Excel (.xlsx), and CSV exports.
 * Strictly includes `status === 'completed'` entries only (draft and cancelled are excluded).
 */
export function buildTransactionHistoryExportDataset({
  outletName = 'PumpkinutFood',
  periodLabel = 'Semua',
  categoryType = 'all', // 'all' | 'income' | 'expense'
  paymentFilter = 'all', // 'all' | 'cash' | 'qris' | 'transfer'
  transactions = [],
  customerMap = {},
  products = null,
  generatedAt = new Date(),
  lang = 'ID',
} = {}) {
  const isId = lang === 'ID';
  const normalizedCategoryType =
    categoryType === 'income' || categoryType === 'expense' ? categoryType : 'all';
  const normalizedPaymentFilter =
    paymentFilter === 'cash' || paymentFilter === 'qris' || paymentFilter === 'transfer'
      ? paymentFilter
      : 'all';
  const productLookup = buildProductLookup(Array.isArray(products) ? products : []);

  const paymentBuckets = {
    cash: {
      id: 'cash',
      label: isId ? 'Tunai' : 'Cash',
      count: 0,
      incomeTotal: 0,
      expenseTotal: 0,
      profitTotal: 0,
      displayTotal: 0,
      netAmount: 0,
    },
    qris: {
      id: 'qris',
      label: 'QRIS',
      count: 0,
      incomeTotal: 0,
      expenseTotal: 0,
      profitTotal: 0,
      displayTotal: 0,
      netAmount: 0,
    },
    transfer: {
      id: 'transfer',
      label: 'Transfer',
      count: 0,
      incomeTotal: 0,
      expenseTotal: 0,
      profitTotal: 0,
      displayTotal: 0,
      netAmount: 0,
    },
  };

  let incomeCount = 0;
  let expenseCount = 0;
  let incomeTotal = 0;
  let expenseTotal = 0;
  let profitTotal = 0;

  const rows = [];
  const sourceList = Array.isArray(transactions) ? transactions : [];

  for (const trx of sourceList) {
    if (!trx || trx.isDemoSeed) continue;
    const status = String(trx.status || 'completed').toLowerCase();
    if (status !== 'completed') continue;

    const isExpense = trx.type === 'expense';
    if (isExpense) continue;
    const trxType = 'income';
    if (normalizedCategoryType === 'expense') {
      continue;
    }

    const payInfo = resolvePaymentMethodInfo(trx);
    const payKey = payInfo.filterKey || 'cash';
    if (normalizedPaymentFilter !== 'all' && payKey !== normalizedPaymentFilter) {
      continue;
    }

    const absAmount = Math.round(
      Math.abs(Number(trx.totalAmount) || Number(trx.amount) || 0),
    );
    const calc = calculateTransactionProductProfit(trx, productLookup);
    const costTotal = Math.max(0, Math.round(calc.costTotal || 0));
    const profit = Math.round(absAmount - costTotal);

    incomeCount += 1;
    incomeTotal += absAmount;
    expenseTotal += costTotal;
    profitTotal += profit;

    const bucket = paymentBuckets[payKey] || paymentBuckets.cash;
    bucket.count += 1;
    bucket.incomeTotal += absAmount;
    bucket.expenseTotal += costTotal;
    bucket.profitTotal += profit;

    const partyName =
      resolveLookupName(customerMap, trx.customerId) ||
      String(trx.customerName || '').trim() ||
      (isId ? 'Pelanggan Umum' : 'Walk-in');

    const lineItems = Array.isArray(trx.menuItems)
      ? trx.menuItems.filter(Boolean)
      : [];
    const totalQty =
      lineItems.length > 0
        ? lineItems.reduce(
            (sum, line) => sum + Math.max(0, Number(line.quantity ?? line.qty) || 0),
            0,
          ) || Math.max(1, Number(trx.qty) || 1)
        : Math.max(1, Number(trx.qty) || 1);
    const productName =
      lineItems.length > 0
        ? lineItems
            .map((line) => String(line.productName ?? line.name ?? '').trim())
            .filter(Boolean)
            .join(', ')
        : String(trx.productName || trx.description || '').trim() || '-';
    const rawNote = String(trx.notes || trx.description || '').trim();
    const statusLabel =
      status === 'completed'
        ? isId
          ? 'Selesai'
          : 'Completed'
        : status === 'cancelled'
          ? isId
            ? 'Dibatalkan'
            : 'Void'
          : status;

    rows.push({
      id: trx.id || '',
      dateTimeLabel: formatWibDateTime(trx.transactionDate || trx.createdAt, lang),
      receiptNumber: String(trx.receiptNumber || trx.id || '-'),
      type: trxType,
      categoryName: isId ? 'Penjualan Produk' : 'Product Sales',
      productName: productName || rawNote || '-',
      qty: totalQty,
      partyName,
      paymentKey: payKey,
      paymentMethodLabel: normalizePaymentLabel(payKey, lang),
      channelLabel: normalizeExportChannel(trx.salesChannel, trxType, lang),
      note: rawNote || '-',
      amount: absAmount,
      costTotal,
      profit,
      signedAmount: absAmount,
      statusLabel,
    });
  }

  const paymentSummary = ['cash', 'qris', 'transfer'].map((key) => {
    const b = paymentBuckets[key];
    const netAmount = b.incomeTotal - b.expenseTotal;
    return {
      ...b,
      netAmount,
      displayTotal: b.incomeTotal,
    };
  });

  const netAmount = incomeTotal - expenseTotal;
  const categoryLabel =
    normalizedCategoryType === 'income'
      ? isId
        ? 'Penjualan Produk'
        : 'Product Sales'
      : normalizedCategoryType === 'expense'
        ? isId
          ? 'Modal Produk'
          : 'Product Cost'
        : isId
          ? 'Semua'
          : 'All';

  const paymentLabel =
    normalizedPaymentFilter === 'all'
      ? isId
        ? 'Semua'
        : 'All'
      : normalizePaymentLabel(normalizedPaymentFilter, lang);

  return {
    outletName,
    periodLabel,
    categoryType: normalizedCategoryType,
    categoryLabel,
    paymentFilter: normalizedPaymentFilter,
    paymentLabel,
    printedAtWib: formatWibDateTime(generatedAt, lang),
    summary: {
      totalCount: rows.length,
      incomeCount,
      expenseCount,
      incomeTotal,
      expenseTotal,
      costTotal: expenseTotal,
      profitTotal,
      netAmount,
    },
    paymentSummary,
    rows,
  };
}

export function buildTransactionHistoryExcelSheets(dataset, lang = 'ID') {
  const isId = lang === 'ID';
  const {
    outletName,
    periodLabel,
    categoryLabel,
    paymentLabel,
    printedAtWib,
    summary,
    paymentSummary,
    rows,
  } = dataset;

  const kpiMetricRows = [
    [
      { v: isId ? 'Total Transaksi' : 'Total Transactions', s: XLSX_STYLE.TEXT },
      { v: summary.totalCount, s: XLSX_STYLE.INT_BOLD },
      { v: isId ? 'Penjualan Produk' : 'Product Sales', s: XLSX_STYLE.MUTED },
    ],
    [
      { v: isId ? 'Total Pendapatan' : 'Total Revenue', s: XLSX_STYLE.TEXT },
      { v: summary.incomeTotal, s: XLSX_STYLE.CURRENCY_BOLD },
      { v: isId ? 'Penjualan Produk' : 'Product Sales', s: XLSX_STYLE.MUTED },
    ],
    [
      { v: isId ? 'Total Pengeluaran (Harga Beli)' : 'Total Expenses (Buy Price)', s: XLSX_STYLE.TEXT },
      { v: summary.expenseTotal, s: XLSX_STYLE.CURRENCY_BOLD },
      { v: isId ? 'Harga beli produk terjual' : 'Sold product buy price', s: XLSX_STYLE.MUTED },
    ],
    [
      { v: 'Total Profit', s: XLSX_STYLE.TEXT },
      {
        v: summary.profitTotal,
        s: summary.profitTotal >= 0 ? XLSX_STYLE.PROFIT_POS : XLSX_STYLE.PROFIT_NEG,
      },
      { v: isId ? 'Pendapatan - Modal (Harga Beli)' : 'Revenue - Cost (Buy Price)', s: XLSX_STYLE.MUTED },
    ],
  ];

  const paymentBreakdownRows = [
    [
      { v: isId ? 'Rekap per Metode Pembayaran' : 'Breakdown by Payment Method', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
    ],
    [
      { v: isId ? 'Metode Pembayaran' : 'Payment Method', s: XLSX_STYLE.TH },
      { v: isId ? 'Jumlah Transaksi' : 'Transactions', s: XLSX_STYLE.TH_RIGHT },
      { v: isId ? 'Total Pendapatan (Rp)' : 'Total Revenue (Rp)', s: XLSX_STYLE.TH_RIGHT },
      { v: isId ? 'Total Modal (Rp)' : 'Total Cost (Rp)', s: XLSX_STYLE.TH_RIGHT },
      { v: 'Total Profit (Rp)', s: XLSX_STYLE.TH_RIGHT },
    ],
    ...paymentSummary.map((item) => [
      { v: item.label, s: XLSX_STYLE.TEXT },
      { v: item.count, s: XLSX_STYLE.INT },
      { v: item.incomeTotal, s: XLSX_STYLE.CURRENCY },
      { v: item.expenseTotal, s: XLSX_STYLE.CURRENCY },
      { v: item.profitTotal, s: XLSX_STYLE.CURRENCY },
    ]),
    [
      { v: 'Total', s: XLSX_STYLE.TOTAL_LABEL },
      { v: summary.totalCount, s: XLSX_STYLE.INT_BOLD },
      { v: summary.incomeTotal, s: XLSX_STYLE.CURRENCY_BOLD },
      { v: summary.expenseTotal, s: XLSX_STYLE.CURRENCY_BOLD },
      {
        v: summary.profitTotal,
        s: summary.profitTotal >= 0 ? XLSX_STYLE.PROFIT_POS : XLSX_STYLE.PROFIT_NEG,
      },
    ],
  ];

  const summaryRows = [
    [{ v: `${isId ? 'Riwayat Transaksi' : 'Transaction History'} - ${outletName}`, s: XLSX_STYLE.TITLE }],
    [
      { v: isId ? 'Usaha' : 'Business', s: XLSX_STYLE.MUTED },
      { v: outletName, s: XLSX_STYLE.TEXT },
    ],
    [
      { v: isId ? 'Periode' : 'Period', s: XLSX_STYLE.MUTED },
      { v: periodLabel, s: XLSX_STYLE.TEXT },
    ],
    [
      { v: isId ? 'Kategori' : 'Category', s: XLSX_STYLE.MUTED },
      { v: categoryLabel, s: XLSX_STYLE.TEXT },
    ],
    [
      { v: isId ? 'Pembayaran' : 'Payment Method', s: XLSX_STYLE.MUTED },
      { v: paymentLabel, s: XLSX_STYLE.TEXT },
    ],
    [
      { v: isId ? 'Waktu Unduh' : 'Downloaded At', s: XLSX_STYLE.MUTED },
      { v: printedAtWib, s: XLSX_STYLE.TEXT },
    ],
    [],
    [
      { v: isId ? 'Ringkasan Utama' : 'Summary KPIs', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
      { v: '', s: XLSX_STYLE.SECTION },
    ],
    [
      { v: isId ? 'Metrik' : 'Metric', s: XLSX_STYLE.TH },
      { v: isId ? 'Nilai' : 'Value', s: XLSX_STYLE.TH_RIGHT },
      { v: isId ? 'Keterangan' : 'Notes', s: XLSX_STYLE.TH },
    ],
    ...kpiMetricRows,
    [],
    ...paymentBreakdownRows,
  ];

  const historyRows = [
    [
      { v: isId ? 'Tanggal' : 'Date', s: XLSX_STYLE.TH },
      { v: isId ? 'No. Nota' : 'Receipt No.', s: XLSX_STYLE.TH },
      { v: isId ? 'Produk' : 'Product', s: XLSX_STYLE.TH },
      { v: 'Qty', s: XLSX_STYLE.TH_RIGHT },
      { v: isId ? 'Pelanggan' : 'Customer', s: XLSX_STYLE.TH },
      { v: isId ? 'Pembayaran' : 'Payment', s: XLSX_STYLE.TH },
      { v: isId ? 'Pendapatan (Rp)' : 'Revenue (Rp)', s: XLSX_STYLE.TH_RIGHT },
      { v: isId ? 'Pengeluaran (Harga Beli)' : 'Expenses (Buy Price)', s: XLSX_STYLE.TH_RIGHT },
      { v: 'Profit (Rp)', s: XLSX_STYLE.TH_RIGHT },
      { v: 'Status', s: XLSX_STYLE.TH },
    ],
    ...rows.map((row) => [
      { v: row.dateTimeLabel, s: XLSX_STYLE.TEXT },
      { v: row.receiptNumber, s: XLSX_STYLE.TEXT },
      { v: row.productName, s: XLSX_STYLE.TEXT },
      { v: Number(row.qty) || 1, s: XLSX_STYLE.INT },
      { v: row.partyName, s: XLSX_STYLE.TEXT },
      { v: row.paymentMethodLabel, s: XLSX_STYLE.TEXT },
      { v: row.amount, s: XLSX_STYLE.CURRENCY },
      { v: row.costTotal, s: XLSX_STYLE.CURRENCY },
      { v: row.profit, s: XLSX_STYLE.CURRENCY },
      { v: row.statusLabel, s: XLSX_STYLE.TEXT },
    ]),
    [
      { v: 'Total', s: XLSX_STYLE.TOTAL_LABEL },
      { v: `${formatIntId(rows.length, lang)} ${isId ? 'transaksi' : 'transactions'}`, s: XLSX_STYLE.TOTAL_LABEL },
      { v: '', s: XLSX_STYLE.TOTAL_LABEL },
      {
        v: rows.reduce((sum, r) => sum + (Number(r.qty) || 0), 0),
        s: XLSX_STYLE.INT_BOLD,
      },
      { v: '', s: XLSX_STYLE.TOTAL_LABEL },
      { v: '', s: XLSX_STYLE.TOTAL_LABEL },
      { v: summary.incomeTotal, s: XLSX_STYLE.CURRENCY_BOLD },
      { v: summary.expenseTotal, s: XLSX_STYLE.CURRENCY_BOLD },
      {
        v: summary.profitTotal,
        s: summary.profitTotal >= 0 ? XLSX_STYLE.PROFIT_POS : XLSX_STYLE.PROFIT_NEG,
      },
      { v: '', s: XLSX_STYLE.TOTAL_LABEL },
    ],
  ];

  return [
    { name: isId ? 'Ringkasan' : 'Summary', rows: summaryRows },
    { name: isId ? 'Riwayat Transaksi' : 'Transaction History', rows: historyRows },
  ];
}

export function buildTransactionHistoryCsvBlob(dataset, lang = 'ID') {
  const isId = lang === 'ID';
  const headers = [
    isId ? 'Tanggal' : 'Date',
    isId ? 'No. Nota' : 'Receipt No.',
    isId ? 'Produk' : 'Product',
    'Qty',
    isId ? 'Pelanggan' : 'Customer',
    isId ? 'Pembayaran' : 'Payment',
    isId ? 'Pendapatan (Rp)' : 'Revenue (Rp)',
    isId ? 'Pengeluaran (Harga Beli)' : 'Expenses (Buy Price)',
    'Profit (Rp)',
    'Status',
  ];

  const rows = dataset.rows || [];
  const totalQty = rows.reduce((sum, r) => sum + (Number(r.qty) || 0), 0);
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.dateTimeLabel,
        row.receiptNumber,
        row.productName,
        Number(row.qty) || 1,
        row.partyName,
        row.paymentMethodLabel,
        Number(row.amount) || 0,
        Number(row.costTotal) || 0,
        Number(row.profit) || 0,
        row.statusLabel,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  lines.push(
    [
      'Total',
      `${formatIntId(rows.length, lang)} ${isId ? 'transaksi' : 'transactions'}`,
      '',
      totalQty,
      '',
      '',
      Number(dataset.summary?.incomeTotal) || 0,
      Number(dataset.summary?.expenseTotal) || 0,
      Number(dataset.summary?.profitTotal) || 0,
      '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
}

export function buildTransactionHistoryPdfBlob(dataset, lang = 'ID') {
  const isId = lang === 'ID';
  const {
    outletName,
    periodLabel,
    categoryLabel,
    paymentLabel,
    paymentFilter,
    printedAtWib,
    summary,
    paymentSummary,
    rows,
  } = dataset;

  // A4 Landscape dimensions in pt (842 x 595)
  const PAGE_W = 842;
  const PAGE_H = 595;
  const MARGIN = 30;
  const CONTENT_W = PAGE_W - MARGIN * 2; // 782pt
  const RIGHT_EDGE = PAGE_W - MARGIN; // 812pt

  const pages = [];
  let cmds = [];

  const drawRect = (x, y, w, h, fillHex = null, strokeHex = null, lineWidth = 0.75) => {
    if (fillHex) {
      cmds.push('q');
      cmds.push(pdfRgb(fillHex, false));
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      cmds.push('Q');
    }
    if (strokeHex) {
      cmds.push('q');
      cmds.push(`${lineWidth} w`);
      cmds.push(pdfRgb(strokeHex, true));
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
      cmds.push('Q');
    }
  };

  const drawLine = (x1, y1, x2, y2, hex = '#E2E8F0', lineWidth = 0.6) => {
    cmds.push('q');
    cmds.push(`${lineWidth} w`);
    cmds.push(pdfRgb(hex, true));
    cmds.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    cmds.push('Q');
  };

  const drawText = (
    text,
    x,
    y,
    { size = 8.5, bold = false, color = '#0F172A', align = 'left', maxWidth = null } = {},
  ) => {
    const finalStr = maxWidth ? truncatePdfText(text, maxWidth, size, bold) : String(text ?? '');
    const width = measurePdfTextWidth(finalStr, size, bold);
    const drawX = align === 'right' ? x - width : x;
    cmds.push('BT');
    cmds.push(`${bold ? '/F2' : '/F1'} ${size} Tf`);
    cmds.push(pdfRgb(color, false));
    cmds.push(`1 0 0 1 ${drawX.toFixed(2)} ${y.toFixed(2)} Tm`);
    cmds.push(`(${encodePdfWinAnsi(finalStr)}) Tj`);
    cmds.push('ET');
  };

  // Column geometry summing exactly to 782pt
  const cols = [
    { key: 'dateTimeLabel', label: isId ? 'Tanggal' : 'Date', w: 82, align: 'left' },
    { key: 'receiptNumber', label: isId ? 'No. Nota' : 'Receipt No.', w: 92, align: 'left' },
    { key: 'productName', label: isId ? 'Produk' : 'Product', w: 136, align: 'left' },
    { key: 'qty', label: 'Qty', w: 34, align: 'right' },
    { key: 'partyName', label: isId ? 'Pelanggan' : 'Customer', w: 98, align: 'left' },
    { key: 'paymentMethodLabel', label: isId ? 'Pembayaran' : 'Payment', w: 62, align: 'left' },
    { key: 'amount', label: isId ? 'Pendapatan' : 'Revenue', w: 74, align: 'right' },
    { key: 'costTotal', label: isId ? 'Pengeluaran' : 'Expenses', w: 74, align: 'right' },
    { key: 'profit', label: 'Profit', w: 74, align: 'right' },
    { key: 'statusLabel', label: 'Status', w: 56, align: 'left' },
  ];

  const renderPageHeader = (compact = false) => {
    drawText(outletName, MARGIN, PAGE_H - 34, { size: 10, bold: true, color: '#EA580C' });
    drawText(isId ? 'Riwayat Transaksi' : 'Transaction History', MARGIN, PAGE_H - (compact ? 51 : 54), {
      size: compact ? 13 : 16,
      bold: true,
      color: '#0F172A',
    });
    drawText(`${isId ? 'Periode' : 'Period'}: ${periodLabel}`, RIGHT_EDGE, PAGE_H - 32, {
      size: 8.5,
      bold: true,
      color: '#1E293B',
      align: 'right',
    });
    drawText(
      `${isId ? 'Kategori' : 'Category'}: ${categoryLabel} \u2022 ${isId ? 'Pembayaran' : 'Payment'}: ${paymentLabel}`,
      RIGHT_EDGE,
      PAGE_H - 44,
      {
        size: 8.2,
        bold: true,
        color: '#EA580C',
        align: 'right',
      },
    );
    drawText(`${isId ? 'Dicetak' : 'Printed'}: ${printedAtWib}`, RIGHT_EDGE, PAGE_H - 56, {
      size: 7.8,
      color: '#64748B',
      align: 'right',
    });
    const ruleY = PAGE_H - 64;
    drawLine(MARGIN, ruleY, RIGHT_EDGE, ruleY, '#F97316', 1.2);
    return ruleY - 12;
  };

  const renderTableHeader = (yPos) => {
    const headerH = 22;
    const boxY = yPos - headerH;
    drawRect(MARGIN, boxY, CONTENT_W, headerH, '#F1F5F9', '#CBD5E1', 0.6);
    let colX = MARGIN;
    cols.forEach((col) => {
      const textX = col.align === 'right' ? colX + col.w - 6 : colX + 6;
      drawText(col.label, textX, boxY + 7.5, {
        size: 7.8,
        bold: true,
        color: '#334155',
        align: col.align,
        maxWidth: col.w - 10,
      });
      colX += col.w;
    });
    return boxY;
  };

  let cursorY = renderPageHeader(false);

  // Summary KPI Cards adapted cleanly by selected categoryType (Total Transaksi, Total Pendapatan, Total Pengeluaran)
  const cardGap = 8;
  const cardH = 44;
  const cardY = cursorY - cardH;

  const kpiCards = [
    {
      label: isId ? 'TOTAL TRANSAKSI' : 'TOTAL TRANSACTIONS',
      value: `${formatIntId(summary.totalCount, lang)} ${isId ? 'transaksi' : 'trx'}`,
      color: '#0F172A',
      bg: '#F8FAFC',
      border: '#CBD5E1',
    },
    {
      label: isId ? 'TOTAL PENDAPATAN' : 'TOTAL REVENUE',
      value: formatRupiah(summary.incomeTotal, true),
      color: '#15803D',
      bg: '#F0FDF4',
      border: '#BBF7D0',
    },
    {
      label: isId ? 'PENGELUARAN (MODAL)' : 'EXPENSES (BUY PRICE)',
      value: formatRupiah(summary.expenseTotal, true),
      color: '#B91C1C',
      bg: '#FEF2F2',
      border: '#FECACA',
    },
    {
      label: 'TOTAL PROFIT',
      value: formatRupiah(summary.profitTotal, true),
      color: summary.profitTotal >= 0 ? '#15803D' : '#B91C1C',
      bg: summary.profitTotal >= 0 ? '#F0FDF4' : '#FEF2F2',
      border: summary.profitTotal >= 0 ? '#BBF7D0' : '#FECACA',
    },
  ];

  const cardW = (CONTENT_W - cardGap * (kpiCards.length - 1)) / kpiCards.length;

  kpiCards.forEach((card, idx) => {
    const cx = MARGIN + idx * (cardW + cardGap);
    drawRect(cx, cardY, cardW, cardH, card.bg, card.border, 0.7);
    drawText(card.label, cx + 10, cardY + 29, {
      size: 7.2,
      bold: true,
      color: '#64748B',
    });
    drawText(card.value, cx + 10, cardY + 11, {
      size: 11.5,
      bold: true,
      color: card.color,
      maxWidth: cardW - 20,
    });
  });

  cursorY = cardY - 8;

  // Compact payment method summary strip when paymentFilter === 'all'
  if (paymentFilter === 'all') {
    const stripH = 22;
    const stripY = cursorY - stripH;
    drawRect(MARGIN, stripY, CONTENT_W, stripH, '#FFF7ED', '#FED7AA', 0.6);
    const parts = paymentSummary.map((item) => {
      const amountLabel =
        dataset.categoryType === 'income'
          ? formatRupiah(item.incomeTotal, true)
          : dataset.categoryType === 'expense'
            ? formatRupiah(item.expenseTotal, true)
            : `+${formatRupiah(item.incomeTotal, true)} / -${formatRupiah(item.expenseTotal, true)}`;
      return `${item.label}: ${formatIntId(item.count, lang)} trx (${amountLabel})`;
    });
    drawText(
      `${isId ? 'Rekap Pembayaran' : 'Payment Summary'}:   ${parts.join('   \u2022   ')}`,
      MARGIN + 10,
      stripY + 7.5,
      {
        size: 8.1,
        bold: true,
        color: '#9A3412',
        maxWidth: CONTENT_W - 20,
      },
    );
    cursorY = stripY - 10;
  } else {
    cursorY -= 4;
  }

  const startNewPage = () => {
    pages.push(cmds);
    cmds = [];
    cursorY = renderPageHeader(true);
    cursorY = renderTableHeader(cursorY);
  };

  cursorY = renderTableHeader(cursorY);

  const rowH = 19;
  const minBottomY = 48;

  rows.forEach((row, idx) => {
    if (cursorY - rowH < minBottomY) {
      startNewPage();
    }

    const rowY = cursorY - rowH;
    if (idx % 2 === 1) {
      drawRect(MARGIN, rowY, CONTENT_W, rowH, '#F8FAFC', null, 0);
    }

    let colX = MARGIN;
    cols.forEach((col) => {
      if (col.key === 'amount') {
        const amtText = formatRupiah(row.amount, true);
        drawText(amtText, colX + col.w - 6, rowY + 6, {
          size: 7.9,
          bold: true,
          color: '#0F172A',
          align: 'right',
          maxWidth: col.w - 10,
        });
      } else if (col.key === 'costTotal') {
        drawText(formatRupiah(row.costTotal, true), colX + col.w - 6, rowY + 6, {
          size: 7.9,
          bold: false,
          color: '#64748B',
          align: 'right',
          maxWidth: col.w - 10,
        });
      } else if (col.key === 'profit') {
        drawText(formatRupiah(row.profit, true), colX + col.w - 6, rowY + 6, {
          size: 7.9,
          bold: true,
          color: row.profit >= 0 ? '#15803D' : '#B91C1C',
          align: 'right',
          maxWidth: col.w - 10,
        });
      } else {
        const textVal = String(row[col.key] ?? '-');
        const textColor =
          col.key === 'categoryName'
            ? row.type === 'expense'
              ? '#B91C1C'
              : '#15803D'
            : '#1E293B';
        drawText(textVal, colX + 6, rowY + 6, {
          size: 7.9,
          bold: col.key === 'receiptNumber' || col.key === 'partyName',
          color: textColor,
          align: 'left',
          maxWidth: col.w - 10,
        });
      }
      colX += col.w;
    });

    drawLine(MARGIN, rowY, RIGHT_EDGE, rowY, '#E2E8F0', 0.45);
    cursorY = rowY;
  });

  // Total summary row at the bottom of the table
  if (rows.length > 0) {
    const totalRowH = 22;
    if (cursorY - totalRowH < minBottomY) {
      startNewPage();
    }
    const totalY = cursorY - totalRowH;
    drawRect(MARGIN, totalY, CONTENT_W, totalRowH, '#FFF7ED', '#FED7AA', 0.7);
    const totalQty = rows.reduce((sum, r) => sum + (Number(r.qty) || 0), 0);
    let colX = MARGIN;
    cols.forEach((col) => {
      if (col.key === 'dateTimeLabel') {
        drawText('TOTAL', colX + 6, totalY + 7, { size: 7.9, bold: true, color: '#9A3412' });
      } else if (col.key === 'receiptNumber') {
        drawText(
          `${formatIntId(rows.length, lang)} ${isId ? 'trx' : 'trx'}`,
          colX + 6,
          totalY + 7,
          { size: 7.9, bold: true, color: '#9A3412' },
        );
      } else if (col.key === 'qty') {
        drawText(formatIntId(totalQty, lang), colX + col.w - 6, totalY + 7, {
          size: 7.9,
          bold: true,
          color: '#9A3412',
          align: 'right',
        });
      } else if (col.key === 'amount') {
        drawText(formatRupiah(summary.incomeTotal, true), colX + col.w - 6, totalY + 7, {
          size: 7.9,
          bold: true,
          color: '#0F172A',
          align: 'right',
          maxWidth: col.w - 10,
        });
      } else if (col.key === 'costTotal') {
        drawText(formatRupiah(summary.expenseTotal, true), colX + col.w - 6, totalY + 7, {
          size: 7.9,
          bold: true,
          color: '#B91C1C',
          align: 'right',
          maxWidth: col.w - 10,
        });
      } else if (col.key === 'profit') {
        drawText(formatRupiah(summary.profitTotal, true), colX + col.w - 6, totalY + 7, {
          size: 7.9,
          bold: true,
          color: summary.profitTotal >= 0 ? '#15803D' : '#B91C1C',
          align: 'right',
          maxWidth: col.w - 10,
        });
      }
      colX += col.w;
    });
    cursorY = totalY;
  }

  if (cmds.length > 0) {
    pages.push(cmds);
  }

  const totalPages = pages.length;
  const encoder = new TextEncoder();
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj('');
  const pagesId = addObj('');
  const fontRegularId = addObj(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  );
  const fontBoldId = addObj(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  );

  const pageIds = [];
  for (let p = 0; p < totalPages; p += 1) {
    cmds = [...pages[p]];
    drawLine(MARGIN, 38, RIGHT_EDGE, 38, '#E2E8F0', 0.6);
    drawText(
      isId ? 'PumpkinutFood \u2022 Data realtime' : 'PumpkinutFood \u2022 Realtime data',
      MARGIN,
      24,
      { size: 8, color: '#64748B' },
    );
    drawText(
      isId ? `Halaman ${p + 1} dari ${totalPages}` : `Page ${p + 1} of ${totalPages}`,
      RIGHT_EDGE,
      24,
      { size: 8, bold: true, color: '#475569', align: 'right' },
    );

    const streamStr = cmds.join('\n');
    const streamLen = encoder.encode(streamStr).length;
    const contentId = addObj(
      `<< /Length ${streamLen} >>\nstream\n${streamStr}\nendstream`,
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const chunks = [encoder.encode('%PDF-1.4\n')];
  const offsets = [0];
  let byteOffset = chunks[0].length;

  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(byteOffset);
    const objBytes = encoder.encode(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
    chunks.push(objBytes);
    byteOffset += objBytes.length;
  }

  const xrefStart = byteOffset;
  const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`];
  for (let i = 1; i <= objects.length; i += 1) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  xrefLines.push(
    `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`,
  );
  chunks.push(encoder.encode(xrefLines.join('')));

  return new Blob(chunks, { type: 'application/pdf' });
}

export async function exportTransactionHistoryReport({
  format = 'pdf', // 'pdf' | 'xlsx' | 'csv'
  outletName = 'PumpkinutFood',
  periodCode = 'all',
  periodLabel = 'Semua',
  categoryType = 'all',
  paymentFilter = 'all',
  transactions = [],
  customerMap = {},
  products = [],
  permissions = null,
  lang = 'ID',
} = {}) {
  const isId = lang === 'ID';
  if (permissions && permissions.export === false) {
    throw new Error(
      isId
        ? 'Anda tidak memiliki izin untuk mengekspor riwayat transaksi.'
        : 'You do not have permission to export transaction history.',
    );
  }

  const dataset = buildTransactionHistoryExportDataset({
    outletName,
    periodLabel,
    categoryType,
    paymentFilter,
    transactions,
    customerMap,
    products,
    lang,
  });

  const periodSlug = sanitizeFilenameSegment(
    periodLabel,
    sanitizeFilenameSegment(periodCode, isId ? 'Semua' : 'All'),
  );
  const categorySlug =
    dataset.categoryType === 'income'
      ? isId
        ? 'Penjualan-Produk'
        : 'Product-Sales'
      : dataset.categoryType === 'expense'
        ? isId
          ? 'Modal-Produk'
          : 'Product-Cost'
        : isId
          ? 'Semua'
          : 'All';
  const paymentSlug =
    dataset.paymentFilter === 'cash'
      ? isId
        ? 'Tunai'
        : 'Cash'
      : dataset.paymentFilter === 'qris'
        ? 'QRIS'
        : dataset.paymentFilter === 'transfer'
          ? 'Transfer'
          : isId
            ? 'Semua'
            : 'All';
  const dateSlug = getTodayWibKey().replace(/-/g, '');
  const brandSlug = sanitizeFilenameSegment(outletName, 'PumpkinutFood');
  const ext = format === 'csv' ? 'csv' : format === 'xlsx' ? 'xlsx' : 'pdf';
  const filename = `Riwayat-Transaksi-${brandSlug}-${periodSlug}-${categorySlug}-${paymentSlug}-${dateSlug}.${ext}`;

  let blob;
  if (format === 'csv') {
    blob = buildTransactionHistoryCsvBlob(dataset, lang);
  } else if (format === 'xlsx') {
    blob = buildXlsxBlob(buildTransactionHistoryExcelSheets(dataset, lang));
  } else {
    blob = buildTransactionHistoryPdfBlob(dataset, lang);
  }

  triggerDownload(blob, filename);
  return {
    filename,
    exportedCount: dataset.rows.length,
    dataset,
  };
}
