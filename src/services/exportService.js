import { FINANCIAL_API_ENDPOINTS } from '../constants/financialData';
import { formatRupiah } from '../utils/currency';
import { formatWibDate, getCurrentMonthPeriodKey } from '../utils/dateFormatter';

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
    lv.setUint16(8, 0, true); // Method 0 = STORED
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

function buildWorksheetXml(rows) {
  const rowXml = rows
    .map((row, rIdx) => {
      const cellsXml = row
        .map((cell, cIdx) => {
          const ref = `${columnLetters(cIdx)}${rIdx + 1}`;
          if (typeof cell === 'number' && Number.isFinite(cell)) {
            return `<c r="${ref}" s="0"><v>${cell}</v></c>`;
          }
          const styleId = rIdx === 0 || rIdx === 4 ? '1' : '0';
          return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t>${escapeXml(cell ?? '')}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowXml}</sheetData>
</worksheet>`;
}

export function buildXlsxBlob(sheets) {
  const safeSheets = sheets.map((s, idx) => ({
    name: String(s.name || `Sheet${idx + 1}`).slice(0, 31).replace(/[\\/?*[\]:]/g, '-'),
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
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="10"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/>
  </cellXfs>
</styleSheet>`,
    },
    ...safeSheets.map((s, idx) => ({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      data: buildWorksheetXml(s.rows),
    })),
  ];

  return buildStoredZipBlob(entries);
}

function sanitizePdfAscii(text) {
  return String(text ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildPdfBlob({ title, subtitle, metaLines = [], rows = [] }) {
  const encoder = new TextEncoder();
  const pageLines = [];
  const linesPerPage = 44;

  const formattedRows = [
    { bold: true, size: 14, text: title },
    { bold: false, size: 9, text: subtitle },
    ...metaLines.map((m) => ({ bold: false, size: 8.5, text: m })),
    { bold: false, size: 8, text: '----------------------------------------------------------------------------------------------' },
    ...rows.map((r) => {
      if (typeof r === 'string') return { bold: false, size: 9, text: r };
      return {
        bold: Boolean(r.bold),
        size: r.size || 9,
        text: r.text || '',
      };
    }),
  ];

  for (let i = 0; i < formattedRows.length; i += linesPerPage) {
    pageLines.push(formattedRows.slice(i, i + linesPerPage));
  }

  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj('');
  const pagesId = addObj('');
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds = [];
  for (let p = 0; p < pageLines.length; p += 1) {
    const chunk = pageLines[p];
    const commands = ['BT'];
    let y = 800;
    for (const line of chunk) {
      const fontRef = line.bold ? '/F2' : '/F1';
      commands.push(`${fontRef} ${line.size} Tf`);
      commands.push(`1 0 0 1 42 ${y} Tm`);
      commands.push(`(${sanitizePdfAscii(line.text)}) Tj`);
      y -= line.size >= 13 ? 19 : 15;
    }
    commands.push(`1 0 0 1 42 32 Tm /F1 8 Tf (PumpkinItuFood Finance - Page ${p + 1} of ${pageLines.length}) Tj`);
    commands.push('ET');
    const streamStr = commands.join('\n');
    const streamLen = encoder.encode(streamStr).length;
    const contentId = addObj(`<< /Length ${streamLen} >>\nstream\n${streamStr}\nendstream`);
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

function buildSectionRows({
  reportType,
  outletName,
  periodLabel,
  generatedAtLabel,
  accounts,
  summary,
  cashFlowStatement,
  cogsBreakdown,
  taxSummary,
  cashRegisterSummary,
  canExportCashReconciliation,
  lang,
}) {
  const isId = lang === 'ID';
  const metaHeader = [
    [isId ? 'LAPORAN KEUANGAN PUMPKINITUFOOD FINANCE' : 'PUMPKINITUFOOD FINANCE FINANCIAL REPORT'],
    [isId ? 'Nama Gerai' : 'Outlet Name', outletName],
    [isId ? 'Periode Laporan' : 'Report Period', periodLabel],
    [isId ? 'Tanggal Dibuat' : 'Generated At', generatedAtLabel],
    [],
  ];

  const buildProfitLossRows = () => [
    ...metaHeader,
    [isId ? 'KOMPONEN LABA RUGI' : 'PROFIT & LOSS LINE ITEM', isId ? 'NILAI (IDR)' : 'AMOUNT (IDR)', isId ? 'RASIO / CATATAN' : 'RATIO / NOTES'],
    [isId ? '1. Total Pendapatan Kotor' : '1. Gross Revenue', summary.grossRevenue, formatRupiah(summary.grossRevenue, true)],
    [isId ? '2. Diskon & Retur / Pembatalan' : '2. Discounts & Voided Sales', -summary.discountsAndReturns, `${summary.voidedTransactionsCount} ${isId ? 'void' : 'voids'}`],
    [isId ? '3. Pendapatan Bersih (Net Sales)' : '3. Net Revenue', summary.netRevenue, `${summary.completedOrdersCount} ${isId ? 'pesanan selesai' : 'completed orders'}`],
    [isId ? '4. Harga Pokok Penjualan (HPP)' : '4. Cost of Goods Sold (COGS)', -summary.totalCogs, `${(100 - summary.grossMarginPct).toFixed(1)}%`],
    [isId ? '5. Laba Kotor (Gross Profit)' : '5. Gross Profit', summary.grossProfit, `Gross Margin ${summary.grossMarginPct}%`],
    [isId ? '6. Beban Operasional (OPEX)' : '6. Operating Expenses (OPEX)', -summary.totalOpex, `${((summary.totalOpex / (summary.netRevenue || 1)) * 100).toFixed(1)}%`],
    [isId ? '7. Laba Operasional Sebelum Pajak' : '7. Operating Profit Before Tax', summary.operatingProfitBeforeTax, `Operating Margin ${summary.operatingMarginPct}%`],
    [isId ? `8. Estimasi Pajak (${taxSummary?.config?.shortCode || 'PB1'} ${summary.taxRatePct}%)` : `8. Estimated Tax (${summary.taxRatePct}%)`, -summary.estimatedTaxAmount, `DPP ${formatRupiah(summary.taxBaseAmount, true)}`],
    [isId ? '9. Laba Bersih Setelah Pajak' : '9. Net Profit After Tax', summary.netProfitAfterTax, `Net Margin ${summary.netProfitMarginPct}%`],
    [],
    [isId ? 'ALOKASI SHU (TERPISAH DARI BEBAN)' : 'SHU APPROPRIATION (POST-TAX)', summary.shuAllocationsTotal, isId ? '30% Cadangan / 70% Bagi Hasil' : '30% Reserve / 70% Distribution'],
  ];

  const buildCashFlowRows = () => [
    ...metaHeader,
    [isId ? 'POS ARUS KAS' : 'CASH FLOW ITEM', isId ? 'NILAI (IDR)' : 'AMOUNT (IDR)', isId ? 'KATEGORI' : 'CATEGORY'],
    [isId ? 'Saldo Kas Awal Periode' : 'Opening Cash Balance', cashFlowStatement.openingCashBalance, isId ? 'Saldo Awal' : 'Opening'],
    [isId ? 'Penerimaan Penjualan (Kas & Settlement)' : 'Sales Cash Received', cashFlowStatement.operating.salesCashReceived, isId ? 'Operasional' : 'Operating'],
    [isId ? 'Pembayaran Pembelian Bahan Baku & Kemasan' : 'Raw Material & Packaging Purchases', -cashFlowStatement.operating.rawMaterialPayments, isId ? 'Operasional' : 'Operating'],
    [isId ? 'Pembayaran Gaji & Insentif Tim' : 'Payroll & Incentive Payouts', -cashFlowStatement.operating.payrollPayments, isId ? 'Operasional' : 'Operating'],
    [isId ? 'Pembayaran Beban Operasional Toko' : 'Operating Expense Payments', -cashFlowStatement.operating.opexPayments, isId ? 'Operasional' : 'Operating'],
    [isId ? 'Setoran Pajak Daerah (PB1)' : 'Tax Remittance Outflow', -cashFlowStatement.operating.taxPaymentsOutflow, isId ? 'Operasional' : 'Operating'],
    [isId ? 'Arus Kas Bersih Operasional' : 'Net Operating Cash Flow', cashFlowStatement.operating.netOperatingCashFlow, 'Subtotal'],
    [isId ? 'Pembelian Peralatan Dapur' : 'Kitchen Equipment CapEx', -cashFlowStatement.investing.equipmentPurchases, isId ? 'Investasi' : 'Investing'],
    [isId ? 'Renovasi & Perawatan Ruko' : 'Outlet Renovation', -cashFlowStatement.investing.outletRenovation, isId ? 'Investasi' : 'Investing'],
    [isId ? 'Arus Kas Bersih Investasi' : 'Net Investing Cash Flow', cashFlowStatement.investing.netInvestingCashFlow, 'Subtotal'],
    [isId ? 'Tambahan Modal Owner' : 'Owner Capital Injection', cashFlowStatement.financing.ownerCapitalInjection, isId ? 'Pendanaan' : 'Financing'],
    [isId ? 'Angsuran Pinjaman Modal' : 'Loan Repayment', -cashFlowStatement.financing.loanRepayment, isId ? 'Pendanaan' : 'Financing'],
    [isId ? 'Penarikan Prive Owner' : 'Owner Drawings', -cashFlowStatement.financing.ownerDrawings, isId ? 'Pendanaan' : 'Financing'],
    [isId ? 'Arus Kas Bersih Pendanaan' : 'Net Financing Cash Flow', cashFlowStatement.financing.netFinancingCashFlow, 'Subtotal'],
    [isId ? 'Total Kas Masuk' : 'Total Cash Inflow', cashFlowStatement.totalCashInflow, 'Summary'],
    [isId ? 'Total Kas Keluar' : 'Total Cash Outflow', -cashFlowStatement.totalCashOutflow, 'Summary'],
    [isId ? 'Saldo Kas Akhir Periode' : 'Closing Cash Balance', cashFlowStatement.closingCashBalance, 'Summary'],
    [],
    [isId ? 'PEMISAHAN SALDO KANAL PEMBAYARAN' : 'PAYMENT CHANNEL BALANCES', isId ? 'SALDO (IDR)' : 'BALANCE (IDR)', isId ? 'JENIS KANAL' : 'CHANNEL'],
    [isId ? 'Kas Fisik Laci Kasir' : 'Physical Cashier Drawer', cashFlowStatement.channels.physicalDrawerCash, 'Tunai Fisik'],
    ['Rekening Bank BCA', cashFlowStatement.channels.bankBca, 'Bank Transfer'],
    ['Rekening Bank Mandiri', cashFlowStatement.channels.bankMandiri, 'Bank Transfer'],
    ['Settlement QRIS Dinamis', cashFlowStatement.channels.qrisSettlement, 'QRIS'],
  ];

  const buildCogsRows = () => [
    ...metaHeader,
    [isId ? 'Nama Produk' : 'Product Name', 'SKU', isId ? 'Resep' : 'Recipe', isId ? 'Bahan Baku Utama' : 'Key Ingredients', isId ? 'Kuantitas Pemakaian' : 'Usage Qty', isId ? 'Biaya per Satuan' : 'Unit Cost', isId ? 'Jumlah Terjual' : 'Units Sold', isId ? 'Total HPP' : 'Total COGS'],
    ...cogsBreakdown.map((item) => [
      item.productName,
      item.sku,
      item.recipeName,
      item.ingredientsSummary,
      item.usageQuantityLabel,
      item.unitCost,
      item.unitsSold,
      item.totalCogs,
    ]),
    [],
    [isId ? 'Total HPP Terpakai dalam Produksi' : 'Total Production COGS Consumed', '', '', '', '', '', '', summary.totalCogs],
    [isId ? 'Total Pembelian Bahan Baku (Termasuk Stok Gudang)' : 'Total Material Purchases (Incl. Remaining Inventory)', '', '', '', '', '', '', summary.inventoryPurchasesTotal],
    [isId ? 'Nilai Persediaan Tambahan Tersimpan di Gudang' : 'Unused Purchased Stock Retained in Inventory', '', '', '', '', '', '', summary.unusedStockValue],
  ];

  const buildOpexRows = () => [
    ...metaHeader,
    [isId ? 'Kode Akun' : 'Account Code', isId ? 'Nama Pos Biaya' : 'Expense Account', isId ? 'Sub-Kategori' : 'Sub-Category', isId ? 'Frekuensi' : 'Frequency', isId ? 'Rasio Omzet' : 'Rev Ratio', isId ? 'Nominal (IDR)' : 'Amount (IDR)', 'Status'],
    ...accounts
      .filter((a) => a.categoryGroup === 'opex')
      .map((a) => [
        a.displayCode,
        isId ? a.nameId : a.nameEn,
        isId ? a.subCategoryLabelId : a.subCategoryLabelEn,
        isId ? a.frequencyLabelId : a.frequencyLabelEn,
        isId ? a.ratioSuffixId : a.ratioSuffixEn,
        a.amount,
        a.status,
      ]),
    [],
    ['', isId ? 'Total Beban Operasional' : 'Total Operating Expenses', '', '', '', summary.totalOpex, ''],
  ];

  const buildTaxRows = () => [
    ...metaHeader,
    [isId ? 'Periode' : 'Period', isId ? 'Jenis Pajak' : 'Tax Type', isId ? 'Dasar Pengenaan (DPP)' : 'Tax Base', isId ? 'Tarif' : 'Rate', isId ? 'Estimasi Kewajiban' : 'Estimated Tax', isId ? 'Sudah Dibayar' : 'Paid', isId ? 'Sisa Kewajiban' : 'Remaining', 'Status', isId ? 'Bukti Bayar' : 'Receipt Ref'],
    [
      taxSummary.periodKey,
      isId ? taxSummary.config.taxNameId : taxSummary.config.taxNameEn,
      taxSummary.taxableBase,
      `${taxSummary.ratePct}%`,
      taxSummary.estimatedTax,
      taxSummary.paidAmount,
      taxSummary.remainingObligation,
      taxSummary.complianceStatus === 'compliant' ? (isId ? 'Taat / Lunas' : 'Compliant / Paid') : (isId ? 'Menunggu Setor' : 'Pending'),
      taxSummary.latestReceiptRef,
    ],
    [],
    [isId ? 'RIWAYAT SETORAN PAJAK' : 'TAX PAYMENT HISTORY', isId ? 'Tanggal' : 'Date', isId ? 'Metode' : 'Method', isId ? 'Nominal' : 'Amount', isId ? 'No. Referensi' : 'Reference', 'SPTPD'],
    ...(taxSummary.payments || []).map((p) => [
      p.period,
      formatWibDate(p.paymentDate, lang),
      isId ? p.paymentMethodId : p.paymentMethodEn,
      p.amountPaid,
      p.referenceNumber,
      p.reportingRef,
    ]),
  ];

  const buildAccountsLedgerRows = () => [
    ...metaHeader,
    [isId ? 'Kode' : 'Code', isId ? 'Nama Pos Keuangan' : 'Account Name', isId ? 'Kategori' : 'Category', isId ? 'Tipe' : 'Type', isId ? 'Frekuensi' : 'Frequency', isId ? 'Rasio' : 'Ratio', isId ? 'Nilai Nominal' : 'Amount', 'Status'],
    ...accounts.map((a) => [
      `${a.displayCode} (${a.code})`,
      isId ? a.nameId : a.nameEn,
      isId ? a.categoryLabelId : a.categoryLabelEn,
      a.accountType,
      isId ? a.frequencyLabelId : a.frequencyLabelEn,
      isId ? a.ratioSuffixId : a.ratioSuffixEn,
      a.signedAmount,
      a.status,
    ]),
  ];

  const buildReconciliationRows = () => [
    ...metaHeader,
    [isId ? 'REKONSILIASI KAS LACI' : 'CASH DRAWER RECONCILIATION', isId ? 'NILAI' : 'VALUE'],
    [isId ? 'Laci Kasir' : 'Cash Drawer', cashRegisterSummary?.drawerCode || 'Laci #01'],
    [isId ? 'Kasir Bertugas' : 'Active Cashier', cashRegisterSummary?.cashierName || 'Siti Aminah'],
    [isId ? 'Saldo Awal Laci' : 'Opening Balance', cashRegisterSummary?.openingCashBalance || 0],
    [isId ? 'Kas Masuk Tunai' : 'Cash Inflow', cashRegisterSummary?.cashIncomeTotal || 0],
    [isId ? 'Pengeluaran Tunai' : 'Cash Outflow', -(cashRegisterSummary?.cashExpenseTotal || 0)],
    [isId ? 'Saldo Sistem' : 'System Cash Balance', cashRegisterSummary?.physicalCashBalance || 0],
    [isId ? 'Penjualan Non-Tunai (QRIS & Transfer)' : 'Non-Cash Sales (Separate)', cashRegisterSummary?.nonCashIncomeTotal || 0],
    [isId ? 'Selisih Terakhir' : 'Latest Variance', cashRegisterSummary?.latestOpname?.difference || 0],
  ];

  if (reportType === 'profit_loss') return [{ name: 'Laba Rugi', rows: buildProfitLossRows() }];
  if (reportType === 'cash_flow') return [{ name: 'Arus Kas', rows: buildCashFlowRows() }];
  if (reportType === 'cogs') return [{ name: 'Laporan HPP', rows: buildCogsRows() }];
  if (reportType === 'opex') return [{ name: 'Beban Operasional', rows: buildOpexRows() }];
  if (reportType === 'tax') return [{ name: 'Laporan Pajak', rows: buildTaxRows() }];

  // Full Recap combines all sections cleanly into dedicated Excel worksheets!
  const sheets = [
    { name: 'Ringkasan Laba Rugi', rows: buildProfitLossRows() },
    { name: 'Rincian 18 Akun', rows: buildAccountsLedgerRows() },
    { name: 'Laporan HPP', rows: buildCogsRows() },
    { name: 'Beban Operasional', rows: buildOpexRows() },
    { name: 'Arus Kas', rows: buildCashFlowRows() },
    { name: 'Kewajiban Pajak', rows: buildTaxRows() },
  ];
  if (canExportCashReconciliation && cashRegisterSummary) {
    sheets.push({ name: 'Rekonsiliasi Kas', rows: buildReconciliationRows() });
  }
  return sheets;
}

export async function exportFinancialReport({
  reportType = 'full_recap', // 'profit_loss' | 'cash_flow' | 'cogs' | 'opex' | 'tax' | 'full_recap'
  format = 'xlsx', // 'xlsx' | 'csv' | 'pdf'
  outletName = 'PumpkinItuFood Khas Cepu',
  periodCode = getCurrentMonthPeriodKey(),
  periodLabel = 'Bulan Ini',
  accounts = [],
  summary,
  cashFlowStatement,
  cogsBreakdown = [],
  taxSummary,
  cashRegisterSummary = null,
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

  if (!accounts || accounts.length === 0 || !summary || summary.netRevenue === 0 && accounts.length === 0) {
    throw new Error(
      isId
        ? 'Tidak ada data keuangan pada periode atau filter aktif untuk diekspor.'
        : 'There is no financial data matching the active period or filter to export.',
    );
  }

  await new Promise((resolve) => setTimeout(resolve, 260));

  const generatedAtLabel = `${formatWibDate(new Date(), lang)} (WIB)`;
  const canExportCashReconciliation = Boolean(permissions?.financial_access ?? true);

  const sheets = buildSectionRows({
    reportType,
    outletName,
    periodLabel,
    generatedAtLabel,
    accounts,
    summary,
    cashFlowStatement,
    cogsBreakdown,
    taxSummary,
    cashRegisterSummary,
    canExportCashReconciliation,
    lang,
  });

  const typeSuffixMap = {
    full_recap: 'Laporan_Keuangan',
    profit_loss: 'Laporan_Laba_Rugi',
    cash_flow: 'Laporan_Arus_Kas',
    cogs: 'Laporan_HPP',
    opex: 'Laporan_Beban_Operasional',
    tax: 'Laporan_Pajak',
  };
  const safePeriod = String(periodCode || getCurrentMonthPeriodKey()).replace(/[^A-Za-z0-9_-]/g, '-');
  const baseFilename = `PumpkinItuFood_${typeSuffixMap[reportType] || 'Laporan_Keuangan'}_${safePeriod}`;

  if (format === 'xlsx') {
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
    const pdfRows = [];
    for (const sheet of sheets) {
      pdfRows.push({ bold: true, size: 11, text: `[ ${sheet.name.toUpperCase()} ]` });
      for (const row of sheet.rows.slice(4)) {
        if (row.length === 0) continue;
        const formatted = row
          .map((cell) => {
            if (typeof cell === 'number') {
              return `${cell < 0 ? '-' : ''}${formatRupiah(Math.abs(cell), false)}`;
            }
            return String(cell ?? '');
          })
          .join('  |  ');
        pdfRows.push({ bold: false, size: 8.5, text: formatted.slice(0, 96) });
      }
      pdfRows.push({ bold: false, size: 8, text: ' ' });
    }

    const blob = buildPdfBlob({
      title: 'PumpkinItuFood Finance - Laporan Keuangan',
      subtitle: `${outletName} (${periodLabel})`,
      metaLines: [`Tanggal Pembuatan: ${generatedAtLabel}`, `Jenis Laporan: ${typeSuffixMap[reportType] || reportType}`],
      rows: pdfRows,
    });
    const filename = `${baseFilename}.pdf`;
    triggerDownload(blob, filename);
    return {
      filename,
      format: 'pdf',
      sheetCount: sheets.length,
      endpoint: FINANCIAL_API_ENDPOINTS.EXPORT,
    };
  }

  // CSV format with UTF-8 BOM
  const csvBlocks = [];
  for (const sheet of sheets) {
    if (sheets.length > 1) {
      csvBlocks.push(escapeCsvCell(`=== ${sheet.name} ===`));
    }
    for (const row of sheet.rows) {
      csvBlocks.push(row.map(escapeCsvCell).join(','));
    }
    csvBlocks.push('');
  }
  const csvContent = csvBlocks.join('\r\n');
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const filename = `${baseFilename}.csv`;
  triggerDownload(blob, filename);

  return {
    filename,
    format: 'csv',
    sheetCount: sheets.length,
    endpoint: FINANCIAL_API_ENDPOINTS.EXPORT,
  };
}

export function exportAccountDetailCsv(account, sourceData, periodLabel, lang = 'ID') {
  const isId = lang === 'ID';
  const rows = [
    [isId ? 'DETAIL POS KEUANGAN PUMPKINITUFOOD' : 'PUMPKINITUFOOD ACCOUNT DETAIL'],
    [isId ? 'Kode & Nama Akun' : 'Account', `${account.displayCode} (${account.code}) - ${isId ? account.nameId : account.nameEn}`],
    [isId ? 'Kategori' : 'Category', isId ? account.categoryLabelId : account.categoryLabelEn],
    [isId ? 'Periode' : 'Period', periodLabel],
    [isId ? 'Nilai Akhir' : 'Ending Value', formatRupiah(account.amount, true)],
    [],
    [isId ? 'Sumber / Referensi' : 'Source / Reference', isId ? 'Tanggal' : 'Date', isId ? 'Deskripsi' : 'Description', isId ? 'Kasir / Pelaksana' : 'Actor', isId ? 'Nominal' : 'Amount', 'Status'],
    ...(sourceData?.transactions || []).map((t) => [
      t.id,
      formatWibDate(t.transactionDate || t.createdAt, lang),
      t.description,
      t.cashierName || '-',
      formatRupiah(t.amount, true),
      t.status,
    ]),
    ...(sourceData?.adjustments || []).map((j) => [
      j.id,
      formatWibDate(j.createdAt, lang),
      `Jurnal Penyesuaian: ${j.reason}`,
      j.createdBy,
      formatRupiah(j.amount, true),
      j.direction,
    ]),
  ];

  const csvContent = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const filename = `PumpkinItuFood_${account.displayCode}_${account.code}.csv`;
  triggerDownload(blob, filename);
  return { filename };
}
