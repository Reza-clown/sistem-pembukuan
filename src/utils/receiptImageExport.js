import { formatRupiah } from './currency.js';

function loadLogoImage(src = '/logo-pumpkinut.png') {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 1500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function wrapText(ctx, text, maxWidth) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const paragraphs = raw.split(/\r?\n/);
  const lines = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawDashedDivider(ctx, x1, x2, y) {
  ctx.save();
  ctx.strokeStyle = '#DDD5CB';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function getBadgePalette(tone) {
  switch (tone) {
    case 'success':
      return { bg: '#ECFDF3', border: '#BCEFD0', text: '#15803D' };
    case 'expense':
      return { bg: '#FFF3EB', border: '#FAD2B8', text: '#C44106' };
    case 'danger':
      return { bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C' };
    default:
      return { bg: '#FFFBEB', border: '#FDE68A', text: '#92400E' };
  }
}

/**
 * Renders the unified receipt model to an offscreen 2x canvas and returns `{ blob, fileName }`.
 * Mirrors the printed receipt layout and Pengaturan Toko settings.
 */
export async function renderReceiptPngBlob(model) {
  if (!model || typeof document === 'undefined') {
    throw new Error('Receipt data not ready.');
  }

  const width = model.isNarrow58 ? 340 : 420;
  const padX = model.isNarrow58 ? 20 : 28;
  const contentWidth = width - padX * 2;
  const scale = 2;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  const fontSans = "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const fontMono = "'JetBrains Mono', 'SFMono-Regular', Consolas, monospace";

  const logoImg =
    model.showLogo !== false ? await loadLogoImage('/logo-pumpkinut.png') : null;

  // Pre-calculate wrapped text blocks to compute exact height
  mCtx.font = `500 11.5px ${fontSans}`;
  const addressLines = model.storeAddress
    ? wrapText(mCtx, model.storeAddress, contentWidth - 16)
    : [];
  const headerNoteLines = model.headerNote
    ? wrapText(mCtx, model.headerNote, contentWidth - 16)
    : [];

  const infoRows = [
    { label: model.isId ? 'No. Nota' : 'Receipt No.', value: model.docNumber, bold: true },
    { label: model.isId ? 'Tanggal' : 'Date', value: model.formattedDate },
    { label: model.partyRoleLabel, value: model.partyName, bold: true },
    { label: model.isId ? 'Pembayaran' : 'Payment', value: model.paymentDisplay },
  ];
  if (model.showCashierName !== false) {
    infoRows.push({
      label: model.isId ? 'Kasir' : 'Cashier',
      value: model.cashierName,
    });
  }
  if (model.isExpense && model.expenseDescription) {
    infoRows.push({
      label: model.isId ? 'Keterangan' : 'Description',
      value: model.expenseDescription,
      multiline: true,
    });
  }
  if (model.isExpense && model.notesText) {
    infoRows.push({
      label: model.isId ? 'Catatan' : 'Notes',
      value: model.notesText,
      multiline: true,
    });
  }

  mCtx.font = `600 12px ${fontSans}`;
  const preparedInfoRows = infoRows.map((row) => {
    const valLines = row.multiline
      ? wrapText(mCtx, row.value, contentWidth * 0.62)
      : [String(row.value || '-')];
    return { ...row, valLines };
  });

  mCtx.font = `700 12.5px ${fontSans}`;
  const preparedItems = model.itemizedLines.map((line) => {
    const nameLines = wrapText(mCtx, line.productName, contentWidth - 95);
    mCtx.font = `400 11px ${fontSans}`;
    const noteLines = line.itemNote
      ? wrapText(mCtx, `${model.isId ? 'Catatan' : 'Note'}: ${line.itemNote}`, contentWidth - 8)
      : [];
    mCtx.font = `700 12.5px ${fontSans}`;
    return { ...line, nameLines, noteLines };
  });

  mCtx.font = `500 11.5px ${fontSans}`;
  const fallbackDescLines = model.fallbackIncomeDescription
    ? wrapText(mCtx, model.fallbackIncomeDescription, contentWidth)
    : [];
  const incomeNotesLines =
    !model.isExpense && model.notesText
      ? wrapText(mCtx, `${model.isId ? 'Catatan' : 'Note'}: ${model.notesText}`, contentWidth - 16)
      : [];
  const footerLines = model.footerPrimary
    ? wrapText(mCtx, model.footerPrimary, contentWidth - 16)
    : [];

  const showTopBadge = model.badgeTone !== 'success';

  // Calculate total vertical height dynamically
  let totalH = 26;
  if (showTopBadge) totalH += 30 + 16; // Top status badge
  if (logoImg) totalH += 44 + 8;
  totalH += 22; // Store name
  totalH += addressLines.length * 15;
  if (model.storePhone) totalH += 16;
  if (headerNoteLines.length > 0) totalH += headerNoteLines.length * 15 + 4;
  totalH += 14 + 14; // Header divider + spacing

  for (const row of preparedInfoRows) {
    totalH += Math.max(1, row.valLines.length) * 18 + 4;
  }
  totalH += 10 + 14; // Info divider + spacing

  if (!model.isExpense) {
    if (preparedItems.length > 0) {
      totalH += 20; // "Rincian Item"
      for (const item of preparedItems) {
        totalH += item.nameLines.length * 17 + 16 + item.noteLines.length * 14 + 8;
      }
    } else if (fallbackDescLines.length > 0) {
      totalH += 18 + fallbackDescLines.length * 16 + 6;
    }
    if (incomeNotesLines.length > 0) {
      totalH += incomeNotesLines.length * 15 + 16;
    }
    totalH += 10 + 14; // Items divider
  }

  if (model.showSubtotalBreakdown) {
    totalH += 20; // Subtotal
    if (model.hasDiscount) totalH += 20;
    if (model.hasTax) totalH += 20;
    totalH += 12 + 12; // Breakdown divider
  }

  totalH += 30; // TOTAL row

  if (model.showCashTendered) {
    totalH += 12 + 12 + 38; // Cash paid + change
  }

  totalH += 14 + 14; // Footer divider
  totalH += footerLines.length * 15;
  if (model.footerInstagram) totalH += 18;
  totalH += 24; // Bottom padding

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = totalH * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  ctx.scale(scale, scale);

  // Outer crisp paper card
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, totalH);

  ctx.strokeStyle = '#E8E1D8';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 8, 8, width - 16, totalH - 16, 16);
  ctx.stroke();

  let y = 26;

  // Badge (hidden for normal paid/LUNAS receipts)
  if (showTopBadge) {
    const badgePalette = getBadgePalette(model.badgeTone);
    ctx.fillStyle = badgePalette.bg;
    ctx.strokeStyle = badgePalette.border;
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, padX, y, contentWidth, 28, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = badgePalette.text;
    ctx.font = `800 11px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(model.badgeText, width / 2, y + 14.5);
    y += 44;
  }

  // Store logo + info
  ctx.textBaseline = 'top';
  if (logoImg) {
    const logoSize = 40;
    ctx.save();
    drawRoundedRect(ctx, (width - logoSize) / 2, y, logoSize, logoSize, 10);
    ctx.clip();
    ctx.drawImage(logoImg, (width - logoSize) / 2, y, logoSize, logoSize);
    ctx.restore();
    y += logoSize + 10;
  }

  ctx.fillStyle = '#1A1816';
  ctx.font = `800 15px ${fontSans}`;
  ctx.textAlign = 'center';
  ctx.fillText(model.storeDisplayName, width / 2, y);
  y += 21;

  if (addressLines.length > 0) {
    ctx.fillStyle = '#5A554E';
    ctx.font = `500 11px ${fontSans}`;
    for (const line of addressLines) {
      ctx.fillText(line, width / 2, y);
      y += 15;
    }
  }
  if (model.storePhone) {
    ctx.fillStyle = '#5A554E';
    ctx.font = `500 11px ${fontSans}`;
    ctx.fillText(`Telp/WA: ${model.storePhone}`, width / 2, y);
    y += 16;
  }
  if (headerNoteLines.length > 0) {
    ctx.fillStyle = '#5A554E';
    ctx.font = `italic 500 11px ${fontSans}`;
    y += 2;
    for (const hLine of headerNoteLines) {
      ctx.fillText(hLine, width / 2, y);
      y += 15;
    }
    y += 2;
  }

  y += 10;
  drawDashedDivider(ctx, padX, width - padX, y);
  y += 14;

  // Core Info Rows
  for (const row of preparedInfoRows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5A554E';
    ctx.font = `500 12px ${fontSans}`;
    ctx.fillText(row.label, padX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#1A1816';
    ctx.font = `${row.bold ? '700' : '600'} 12px ${fontSans}`;
    row.valLines.forEach((line, idx) => {
      ctx.fillText(line, width - padX, y + idx * 17);
    });
    y += Math.max(1, row.valLines.length) * 18 + 4;
  }

  y += 8;
  drawDashedDivider(ctx, padX, width - padX, y);
  y += 14;

  // Items (Income only)
  if (!model.isExpense) {
    if (preparedItems.length > 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#5A554E';
      ctx.font = `700 11px ${fontSans}`;
      ctx.fillText(model.isId ? 'Rincian Item' : 'Order Items', padX, y);
      y += 20;

      for (const item of preparedItems) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#1A1816';
        ctx.font = `700 12.5px ${fontMono}`;
        ctx.fillText(formatRupiah(item.lineSubtotal, false), width - padX, y);

        ctx.textAlign = 'left';
        ctx.font = `700 12.5px ${fontSans}`;
        item.nameLines.forEach((nLine, idx) => {
          ctx.fillText(nLine, padX, y + idx * 17);
        });
        y += item.nameLines.length * 17;

        ctx.fillStyle = '#5A554E';
        ctx.font = `500 11.5px ${fontMono}`;
        ctx.fillText(
          `${item.quantity} × ${formatRupiah(item.unitPrice, false)}`,
          padX,
          y,
        );
        y += 16;

        if (item.noteLines.length > 0) {
          ctx.fillStyle = '#706A62';
          ctx.font = `italic 10.5px ${fontSans}`;
          for (const nLine of item.noteLines) {
            ctx.fillText(nLine, padX, y);
            y += 14;
          }
        }
        y += 8;
      }
    } else if (fallbackDescLines.length > 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#5A554E';
      ctx.font = `600 11px ${fontSans}`;
      ctx.fillText(model.isId ? 'Keterangan' : 'Description', padX, y);
      y += 18;
      ctx.fillStyle = '#1A1816';
      ctx.font = `600 12px ${fontSans}`;
      for (const line of fallbackDescLines) {
        ctx.fillText(line, padX, y);
        y += 16;
      }
      y += 6;
    }

    if (incomeNotesLines.length > 0) {
      ctx.fillStyle = '#FAF8F5';
      ctx.strokeStyle = '#E8E1D8';
      ctx.lineWidth = 1;
      const boxH = incomeNotesLines.length * 15 + 12;
      drawRoundedRect(ctx, padX, y, contentWidth, boxH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#5A554E';
      ctx.font = `500 11px ${fontSans}`;
      incomeNotesLines.forEach((nLine, idx) => {
        ctx.fillText(nLine, padX + 8, y + 6 + idx * 15);
      });
      y += boxH + 6;
    }

    y += 6;
    drawDashedDivider(ctx, padX, width - padX, y);
    y += 14;
  }

  // Subtotal / Discount / Tax breakdown
  if (model.showSubtotalBreakdown) {
    ctx.font = `600 12px ${fontMono}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5A554E';
    ctx.fillText('Subtotal', padX, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1A1816';
    ctx.fillText(formatRupiah(model.subtotalAmt, false), width - padX, y);
    y += 20;

    if (model.hasDiscount) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#C44106';
      ctx.fillText(model.discountLabel, padX, y);
      ctx.textAlign = 'right';
      ctx.font = `700 12px ${fontMono}`;
      ctx.fillText(`-${formatRupiah(model.discountAmt, false)}`, width - padX, y);
      y += 20;
    }

    if (model.hasTax) {
      ctx.font = `600 12px ${fontMono}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#5A554E';
      ctx.fillText(
        model.taxRateVal > 0 ? `PPN (${model.taxRateVal}%)` : 'PPN',
        padX,
        y,
      );
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1A1816';
      ctx.fillText(formatRupiah(model.taxAmt, false), width - padX, y);
      y += 20;
    }

    y += 6;
    drawDashedDivider(ctx, padX, width - padX, y);
    y += 14;
  }

  // TOTAL (clean without minus sign)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1A1816';
  ctx.font = `800 13px ${fontSans}`;
  ctx.fillText('TOTAL', padX, y + 3);

  ctx.textAlign = 'right';
  ctx.font = `800 19px ${fontMono}`;
  ctx.fillText(formatRupiah(model.finalAmt, false), width - padX, y);
  y += 30;

  if (model.showCashTendered) {
    y += 8;
    drawDashedDivider(ctx, padX, width - padX, y);
    y += 12;

    ctx.font = `600 11.5px ${fontMono}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5A554E';
    ctx.fillText(model.isId ? 'Dibayar' : 'Paid', padX, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1A1816';
    ctx.fillText(formatRupiah(model.amountPaidVal, false), width - padX, y);
    y += 18;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#5A554E';
    ctx.fillText(model.isId ? 'Kembalian' : 'Change', padX, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1A1816';
    ctx.fillText(formatRupiah(model.changeAmountVal, false), width - padX, y);
    y += 20;
  }

  y += 8;
  drawDashedDivider(ctx, padX, width - padX, y);
  y += 14;

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5A554E';
  ctx.font = `500 11px ${fontSans}`;
  for (const fLine of footerLines) {
    ctx.fillText(fLine, width / 2, y);
    y += 15;
  }
  if (model.footerInstagram) {
    ctx.fillStyle = '#1A1816';
    ctx.font = `700 11px ${fontSans}`;
    ctx.fillText(model.footerInstagram, width / 2, y + 2);
  }

  const safeDoc = String(model.docNumber || 'nota')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '');
  const fileName = `Nota-${safeDoc || 'Transaksi'}.png`;

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((nextBlob) => {
      if (!nextBlob) {
        reject(new Error('Gagal membuat file gambar nota.'));
        return;
      }
      resolve(nextBlob);
    }, 'image/png');
  });

  return { blob, fileName };
}

function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Renders the unified receipt model to an offscreen 2x canvas and downloads a PNG.
 */
export async function exportReceiptAsPng(model) {
  const { blob, fileName } = await renderReceiptPngBlob(model);
  triggerBlobDownload(blob, fileName);
  return fileName;
}

/**
 * Generates the receipt PNG image and sends it via WhatsApp:
 * - On mobile / Web Share API with file support (no fixed target phone): shares PNG file directly.
 * - Otherwise: copies PNG image to clipboard (or downloads fallback) and opens WhatsApp chat so
 *   the cashier can paste (Ctrl+V) the receipt image immediately.
 */
export async function shareReceiptImageToWhatsApp(model, normalizedPhone = '') {
  const { blob, fileName } = await renderReceiptPngBlob(model);

  if (
    !normalizedPhone &&
    typeof File !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function'
  ) {
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: fileName,
        });
        return { mode: 'shared', fileName };
      } catch (err) {
        if (err?.name === 'AbortError') {
          return { mode: 'cancelled', fileName };
        }
      }
    }
  }

  let copied = false;
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === 'function' &&
    typeof ClipboardItem !== 'undefined'
  ) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    triggerBlobDownload(blob, fileName);
  }

  const waUrl = normalizedPhone
    ? `https://wa.me/${normalizedPhone}`
    : 'https://wa.me/';
  window.open(waUrl, '_blank', 'noopener,noreferrer');

  return { mode: copied ? 'clipboard' : 'download', fileName };
}
