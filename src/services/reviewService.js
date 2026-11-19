import {
  INITIAL_REVIEWS,
  REVIEW_API_ENDPOINTS,
} from '../constants/reviewData';
import { formatWibDate, formatWibTime, getCurrentIsoNowWib, getTodayWibKey } from '../utils/dateFormatter';
import { buildXlsxBlob, triggerDownload } from './exportService';
import { addSharedNotification } from './transactionService';
import {
  classifyDemoHeuristicSentiment,
  deriveReviewerInitials,
  getPlatformMeta,
  getResponseStatusMeta,
  getSentimentBadgeMeta,
  normalizeRating,
  sanitizeReviewText,
} from '../utils/sentimentFormatter';

const REVIEWS_STORAGE_KEY = 'pumpkinut_reviews_v1';
const REVIEWS_SEED_VERSION_KEY = 'pumpkinut_reviews_seed_v1';

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browser sessions.
  }
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function getReviews() {
  const stored = readJsonStorage(REVIEWS_STORAGE_KEY, null);
  let seedVer = null;
  try {
    seedVer = window.localStorage.getItem(REVIEWS_SEED_VERSION_KEY);
  } catch {
    seedVer = null;
  }

  if (!Array.isArray(stored) || stored.length === 0 || seedVer !== 'v1') {
    writeJsonStorage(REVIEWS_STORAGE_KEY, INITIAL_REVIEWS);
    try {
      window.localStorage.setItem(REVIEWS_SEED_VERSION_KEY, 'v1');
    } catch {
      // Ignore storage error.
    }
    return INITIAL_REVIEWS;
  }

  return stored;
}

export function saveReviewsList(nextList) {
  writeJsonStorage(REVIEWS_STORAGE_KEY, nextList);
  return nextList;
}

export function isDuplicateExternalReview(list, platform, externalReviewId) {
  const cleanExtId = String(externalReviewId ?? '').trim().toLowerCase();
  if (!cleanExtId) return false;
  return list.some(
    (item) =>
      item.platform === platform &&
      String(item.externalReviewId ?? '').trim().toLowerCase() === cleanExtId,
  );
}

function generateNextReviewId(existingList) {
  let maxNum = 68;
  for (const item of existingList) {
    const match = /^REV-(\d+)$/i.exec(String(item.id || ''));
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  return `REV-${String(maxNum + 1).padStart(3, '0')}`;
}

export async function fetchReviews(filters = {}) {
  await new Promise((resolve) => setTimeout(resolve, 140));
  const reviews = getReviews();
  return {
    sourceMode: 'demo',
    endpoint: REVIEW_API_ENDPOINTS.LIST,
    filters,
    reviews,
    lastSyncedAt: getCurrentIsoNowWib(),
  };
}

export async function createManualReview(
  payload,
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const current = getReviews();

  const reviewerName = sanitizeReviewText(payload.reviewerName);
  const reviewText = sanitizeReviewText(payload.reviewText);
  const platform = payload.platform || 'manual_import';
  const externalReviewId =
    String(payload.externalReviewId ?? '').trim() ||
    `MAN-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;

  if (!reviewerName || reviewerName.length < 2) {
    throw new Error('Nama pengulas minimal 2 karakter.');
  }
  if (!reviewText || reviewText.length < 4) {
    throw new Error('Isi ulasan wajib diisi minimal 4 karakter.');
  }
  if (isDuplicateExternalReview(current, platform, externalReviewId)) {
    throw new Error(
      `Ulasan dengan ID eksternal "${externalReviewId}" pada kanal ini sudah tercatat.`,
    );
  }

  const { rating, originalRating, originalScale } = normalizeRating(
    payload.rating,
    payload.ratingScale || 5,
  );
  if (rating < 1 || rating > 5) {
    throw new Error('Rating ulasan harus berada pada rentang 1 hingga 5.');
  }

  const nowIso = getCurrentIsoNowWib();
  const sentiment = payload.runDemoSentiment
    ? classifyDemoHeuristicSentiment(reviewText, rating)
    : {
        label: 'unanalyzed',
        source: 'none',
        modelVersion: null,
        confidence: null,
        aspects: [],
        positiveAspects: [],
        negativeAspects: [],
        keywords: [],
        recommendationId: null,
        recommendationEn: null,
        analyzedAt: null,
      };

  const created = {
    id: generateNextReviewId(current),
    outletId: payload.outletId || 'OUTLET-001',
    platform,
    externalReviewId,
    reviewerName,
    reviewerInitials: deriveReviewerInitials(reviewerName),
    reviewerType: payload.reviewerType || 'Manual',
    rating,
    ratingScale: 5,
    originalRating,
    originalScale,
    productId: payload.productId || null,
    productName: sanitizeReviewText(payload.productName) || 'Menu Gerai Khas Cepu',
    transactionId: payload.transactionId || null,
    receiptNumber: payload.receiptNumber || null,
    reviewText,
    validationStatus: 'verified',
    flaggedForInspection: rating < 4,
    isArchived: false,
    isDemoSeed: false,
    sentiment,
    response: {
      status: 'pending',
      content: null,
      respondedAt: null,
      respondedBy: null,
      platformSyncStatus: 'not_sent',
    },
    sourceCreatedAt: payload.sourceCreatedAt || nowIso,
    createdAt: nowIso,
    auditLog: [
      {
        id: `AUD-REV-${Date.now()}`,
        at: nowIso,
        actor: actorName,
        noteId: `Ulasan dicatat secara manual (${getPlatformMeta(platform).label}).`,
        noteEn: `Review manually entered (${getPlatformMeta(platform).label}).`,
      },
    ],
  };

  const nextList = [created, ...current];
  saveReviewsList(nextList);

  addSharedNotification({
    id: `notif-rev-${created.id}`,
    titleId: `Ulasan Manual Baru: ${created.reviewerName} (${created.rating.toFixed(1)})`,
    titleEn: `New Manual Review: ${created.reviewerName} (${created.rating.toFixed(1)})`,
    descId: `${created.productName}: "${created.reviewText.slice(0, 72)}"`,
    descEn: `${created.productName}: "${created.reviewText.slice(0, 72)}"`,
    timeId: `Baru saja (${formatWibTime(nowIso)})`,
    timeEn: `Just now (${formatWibTime(nowIso)})`,
    unread: true,
    type: rating < 4 ? 'warning' : 'info',
  });

  return {
    review: created,
    reviews: nextList,
    endpoint: REVIEW_API_ENDPOINTS.IMPORT,
  };
}

function parseCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export async function importReviewsFromCsv(
  csvText,
  defaultPlatform = 'manual_import',
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 220));
  const lines = String(csvText ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error(
      'File CSV harus memiliki baris header dan minimal 1 baris data ulasan.',
    );
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idxOf = (names) =>
    headers.findIndex((h) => names.some((n) => h.includes(n)));

  const nameIdx = idxOf(['nama', 'reviewer', 'pengulas']);
  const ratingIdx = idxOf(['rating', 'bintang', 'skor']);
  const textIdx = idxOf(['ulasan', 'review', 'komentar', 'isi']);
  const platformIdx = idxOf(['platform', 'kanal', 'channel']);
  const productIdx = idxOf(['produk', 'menu', 'product']);
  const extIdIdx = idxOf(['external', 'id_eksternal', 'id']);
  const dateIdx = idxOf(['tanggal', 'date', 'waktu']);

  if (nameIdx === -1 || ratingIdx === -1 || textIdx === -1) {
    throw new Error(
      'Header CSV wajib memuat kolom Pengulas/Reviewer, Rating, dan Isi Ulasan.',
    );
  }

  const current = getReviews();
  let workingList = [...current];
  let importedCount = 0;
  let duplicateCount = 0;
  const errors = [];
  const nowIso = getCurrentIsoNowWib();

  for (let rowIdx = 1; rowIdx < lines.length; rowIdx += 1) {
    const cols = parseCsvLine(lines[rowIdx]);
    const reviewerName = sanitizeReviewText(cols[nameIdx]);
    const reviewText = sanitizeReviewText(cols[textIdx]);
    const rawRating = Number.parseFloat(String(cols[ratingIdx] ?? '').replace(',', '.'));
    const rawPlatform = platformIdx >= 0 ? String(cols[platformIdx] || '').toLowerCase() : '';
    const platform =
      ['google_maps', 'gofood', 'grabfood', 'shopeefood', 'manual_import'].includes(
        rawPlatform,
      )
        ? rawPlatform
        : defaultPlatform;
    const extId =
      (extIdIdx >= 0 && cols[extIdIdx]) ||
      `CSV-${platform.toUpperCase()}-${rowIdx}-${reviewerName.slice(0, 6).replace(/\s+/g, '')}`;

    if (!reviewerName || !reviewText || !Number.isFinite(rawRating) || rawRating < 1 || rawRating > 5) {
      errors.push(`Baris ${rowIdx + 1}: format nama, rating (1-5), atau teks ulasan tidak valid.`);
      continue;
    }

    if (isDuplicateExternalReview(workingList, platform, extId)) {
      duplicateCount += 1;
      continue;
    }

    const sentiment = classifyDemoHeuristicSentiment(reviewText, rawRating);
    const createdAt =
      dateIdx >= 0 && cols[dateIdx] && !Number.isNaN(new Date(cols[dateIdx]).getTime())
        ? new Date(cols[dateIdx]).toISOString()
        : nowIso;

    const newItem = {
      id: generateNextReviewId(workingList),
      outletId: 'OUTLET-001',
      platform,
      externalReviewId: extId,
      reviewerName,
      reviewerType: 'Impor CSV',
      rating: Math.round(rawRating * 10) / 10,
      ratingScale: 5,
      originalRating: Math.round(rawRating * 10) / 10,
      originalScale: 5,
      productId: null,
      productName:
        (productIdx >= 0 && sanitizeReviewText(cols[productIdx])) || 'Menu Gerai Khas Cepu',
      transactionId: null,
      receiptNumber: null,
      reviewText,
      validationStatus: 'verified',
      flaggedForInspection: rawRating < 4,
      isArchived: false,
      isDemoSeed: false,
      sentiment,
      response: {
        status: 'pending',
        content: null,
        respondedAt: null,
        respondedBy: null,
        platformSyncStatus: 'not_sent',
      },
      sourceCreatedAt: createdAt,
      createdAt: nowIso,
      auditLog: [
        {
          id: `AUD-CSV-${Date.now()}-${rowIdx}`,
          at: nowIso,
          actor: actorName,
          noteId: 'Diimpor dari berkas CSV rekap resmi.',
          noteEn: 'Imported from CSV review batch.',
        },
      ],
    };

    workingList = [newItem, ...workingList];
    importedCount += 1;
  }

  if (importedCount > 0) {
    saveReviewsList(workingList);
  }

  return {
    importedCount,
    duplicateCount,
    errorCount: errors.length,
    errors,
    reviews: workingList,
    endpoint: REVIEW_API_ENDPOINTS.IMPORT,
  };
}

export async function saveReviewResponse(
  reviewId,
  { content, mode = 'draft', actorName = 'Arif Yuridul Firdaus', integrations = [] },
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const cleanContent = sanitizeReviewText(content);
  if (!cleanContent || cleanContent.length < 5) {
    throw new Error('Isi respons minimal 5 karakter sebelum disimpan.');
  }

  const current = getReviews();
  const target = current.find((r) => r.id === reviewId);
  if (!target) {
    throw new Error('Ulasan tidak ditemukan.');
  }

  const platformMeta = getPlatformMeta(target.platform);
  const matchingIntegration = integrations.find((i) => i.platform === target.platform);
  const hasOfficialApiAccess =
    Boolean(platformMeta.supportsOfficialReplyApi) &&
    matchingIntegration?.status === 'connected';

  if (mode === 'send_api' && !hasOfficialApiAccess) {
    throw new Error(
      `API respons resmi ${platformMeta.label} belum terhubung. Simpan sebagai Draft atau tandai Sudah Diposting Manual setelah membalas di portal mitra.`,
    );
  }

  const nowIso = getCurrentIsoNowWib();
  const nextResponseStatus =
    mode === 'draft'
      ? 'draft'
      : mode === 'send_api'
        ? 'replied'
        : 'replied';
  const nextSyncStatus =
    mode === 'draft'
      ? 'not_sent'
      : mode === 'send_api'
        ? 'api_confirmed'
        : 'manual_posted';

  const auditNoteId =
    mode === 'draft'
      ? 'Draft balasan ulasan disimpan.'
      : mode === 'send_api'
        ? `Respons dikirim & dikonfirmasi via API resmi ${platformMeta.label}.`
        : `Respons ditandai sudah diposting manual pada portal ${platformMeta.label}.`;
  const auditNoteEn =
    mode === 'draft'
      ? 'Reply draft saved.'
      : mode === 'send_api'
        ? `Reply sent and confirmed via ${platformMeta.label} official API.`
        : `Reply marked as manually posted on ${platformMeta.label} merchant portal.`;

  const updated = {
    ...target,
    response: {
      status: nextResponseStatus,
      content: cleanContent,
      respondedAt: nowIso,
      respondedBy: actorName,
      platformSyncStatus: nextSyncStatus,
    },
    auditLog: [
      {
        id: `AUD-RESP-${Date.now()}`,
        at: nowIso,
        actor: actorName,
        noteId: auditNoteId,
        noteEn: auditNoteEn,
      },
      ...(target.auditLog || []),
    ],
  };

  const nextList = current.map((r) => (r.id === reviewId ? updated : r));
  saveReviewsList(nextList);

  return {
    review: updated,
    reviews: nextList,
    endpoint: REVIEW_API_ENDPOINTS.CREATE_RESPONSE,
  };
}

export async function updateReviewAction(
  reviewId,
  actionType,
  payload = {},
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 140));
  const current = getReviews();
  const target = current.find((r) => r.id === reviewId);
  if (!target) {
    throw new Error('Data ulasan tidak ditemukan.');
  }

  const nowIso = getCurrentIsoNowWib();
  let patch = {};
  let noteId = 'Status ulasan diperbarui.';
  let noteEn = 'Review updated.';

  if (actionType === 'resolve') {
    patch = {
      flaggedForInspection: false,
      response: {
        ...(target.response || {}),
        status: 'resolved',
        respondedAt: target.response?.respondedAt || nowIso,
        respondedBy: target.response?.respondedBy || actorName,
      },
    };
    noteId = 'Ulasan ditandai selesai ditindaklanjuti.';
    noteEn = 'Review marked as resolved.';
  } else if (actionType === 'flag_inspection') {
    const nextFlag = !target.flaggedForInspection;
    patch = {
      flaggedForInspection: nextFlag,
      response: {
        ...(target.response || {}),
        status: nextFlag ? 'needs_review' : target.response?.content ? 'replied' : 'pending',
      },
    };
    noteId = nextFlag
      ? 'Ulasan ditandai untuk pemeriksaan internal gerai.'
      : 'Tanda pemeriksaan internal dilepas.';
    noteEn = nextFlag
      ? 'Review flagged for internal outlet inspection.'
      : 'Inspection flag cleared.';
  } else if (actionType === 'link_transaction') {
    patch = {
      transactionId: payload.transactionId || null,
      receiptNumber: payload.receiptNumber || null,
    };
    noteId = payload.transactionId
      ? `Dihubungkan ke transaksi ${payload.transactionId} (${payload.receiptNumber || 'Tanpa Nota'}).`
      : 'Tautan transaksi dilepas.';
    noteEn = payload.transactionId
      ? `Linked to transaction ${payload.transactionId}.`
      : 'Transaction link removed.';
  } else if (actionType === 'archive') {
    patch = { isArchived: true };
    noteId = 'Ulasan diarsipkan dari daftar utama.';
    noteEn = 'Review archived from active list.';
  } else if (actionType === 'unarchive') {
    patch = { isArchived: false };
    noteId = 'Ulasan dipulihkan dari arsip.';
    noteEn = 'Review restored from archive.';
  } else if (actionType === 'verify_spam') {
    patch = { validationStatus: 'verified', flaggedForInspection: false };
    noteId = 'Ulasan diverifikasi valid dan dimasukkan ke metrik KPI.';
    noteEn = 'Review verified as valid and included in KPI metrics.';
  }

  const updated = {
    ...target,
    ...patch,
    auditLog: [
      {
        id: `AUD-ACT-${Date.now()}`,
        at: nowIso,
        actor: actorName,
        noteId,
        noteEn,
      },
      ...(target.auditLog || []),
    ],
  };

  const nextList = current.map((r) => (r.id === reviewId ? updated : r));
  saveReviewsList(nextList);

  return {
    review: updated,
    reviews: nextList,
    endpoint: REVIEW_API_ENDPOINTS.UPDATE,
  };
}

export async function exportReviewsReport({
  reviews = [],
  kpis = null,
  productHighlights = [],
  format = 'xlsx',
  periodLabel = 'Semua Periode',
  outletName = 'Gerai Produksi Khas Cepu',
  permissions = { export: true },
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  if (permissions && permissions.export === false) {
    throw new Error(
      isId
        ? 'Akses ekspor ditolak: peran Anda tidak memiliki izin ekspor rekap ulasan.'
        : 'Export denied: your role lacks review export permission.',
    );
  }

  if (!Array.isArray(reviews) || reviews.length === 0) {
    throw new Error(
      isId
        ? 'Tidak ada ulasan yang sesuai kriteria untuk diekspor.'
        : 'No reviews matched the selected export filters.',
    );
  }

  await new Promise((resolve) => setTimeout(resolve, 200));

  const generatedAt = `${formatWibDate(new Date(), lang)} ${formatWibTime(getCurrentIsoNowWib())}`;
  const reviewHeaders = isId
    ? [
        'ID Ulasan',
        'Platform',
        'Nama Pengulas',
        'Tanggal',
        'Rating',
        'Produk/Menu',
        'Isi Ulasan',
        'Sentimen',
        'Status Respons',
        'Outlet',
        'Referensi Transaksi',
        'Isi Respons',
      ]
    : [
        'Review ID',
        'Platform',
        'Reviewer Name',
        'Date',
        'Rating',
        'Product/Menu',
        'Review Text',
        'Sentiment',
        'Response Status',
        'Outlet',
        'Transaction Ref',
        'Reply Content',
      ];

  const reviewRows = [
    [isId ? 'REKAP ULASAN & KEPUASAN PELANGGAN PUMPKINITUFOOD' : 'PUMPKINITUFOOD CUSTOMER REVIEWS RECAP'],
    [isId ? 'Outlet' : 'Outlet', outletName],
    [isId ? 'Periode Filter' : 'Filter Period', periodLabel],
    [isId ? 'Tanggal Ekspor' : 'Exported At', generatedAt],
    reviewHeaders,
    ...reviews.map((rev) => [
      rev.id,
      getPlatformMeta(rev.platform).label,
      rev.reviewerName,
      `${formatWibDate(rev.sourceCreatedAt || rev.createdAt, lang)} ${formatWibTime(rev.sourceCreatedAt || rev.createdAt)}`,
      Number(rev.rating),
      rev.productName || '-',
      rev.reviewText,
      getSentimentBadgeMeta(rev.sentiment?.label, lang).label,
      getResponseStatusMeta(rev.response?.status, lang).label,
      outletName,
      rev.receiptNumber ? `${rev.transactionId} (${rev.receiptNumber})` : rev.transactionId || '-',
      rev.response?.content || '-',
    ]),
  ];

  const todayKey = getTodayWibKey();
  const baseName = `PumpkinItuFood_Rekap_Ulasan_${todayKey}`;

  if (format === 'xlsx') {
    const sheets = [{ name: 'Rekap Ulasan', rows: reviewRows }];

    if (kpis) {
      sheets.push({
        name: 'Ringkasan KPI',
        rows: [
          ['RINGKASAN KPI ULASAN & KEPUASAN'],
          ['Outlet', outletName],
          ['Periode', periodLabel],
          ['Dibuat Pada', generatedAt],
          ['Metrik', 'Nilai', 'Keterangan'],
          ['Total Ulasan Terverifikasi', kpis.totalVerified, `${kpis.satisfiedCount} Puas / ${kpis.needsResponseCount} Perlu Respons`],
          ['Rating Rata-Rata Tertimbang', kpis.weightedAvgRating, 'Skala 5.0 (Total Nilai Rating / Jumlah Ulasan Valid)'],
          ['Sentimen Positif (%)', kpis.positivePct, `${kpis.positiveCount} Positif dari ${kpis.analyzedCount} Teranalisis (${kpis.unanalyzedCount} Belum Dianalisis)`],
          ['Ulasan Terindikasi Spam (Dikecualikan)', kpis.spamQuarantinedCount, 'Tidak dihitung dalam KPI terverifikasi'],
        ],
      });
    }

    if (Array.isArray(productHighlights) && productHighlights.length > 0) {
      sheets.push({
        name: 'Sorotan Produk',
        rows: [
          ['ANALISIS KEPUASAN PER PRODUK'],
          ['Outlet', outletName],
          ['Periode', periodLabel],
          ['Dibuat Pada', generatedAt],
          ['Produk/Menu', 'Total Ulasan', 'Rating Rata-Rata', 'Ulasan Positif', 'Sentimen Positif (%)', 'Ulasan Negatif'],
          ...productHighlights.map((p) => [
            p.productName,
            p.totalReviews,
            p.avgRating,
            p.positiveCount,
            p.positivePct,
            p.negativeCount,
          ]),
        ],
      });
    }

    const blob = buildXlsxBlob(sheets);
    const filename = `${baseName}.xlsx`;
    triggerDownload(blob, filename);
    return {
      filename,
      format: 'xlsx',
      exportedCount: reviews.length,
      sheetCount: sheets.length,
      endpoint: REVIEW_API_ENDPOINTS.EXPORT,
    };
  }

  const csvContent = reviewRows
    .map((r) => r.map(escapeCsvCell).join(','))
    .join('\r\n');
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const filename = `${baseName}.csv`;
  triggerDownload(blob, filename);

  return {
    filename,
    format: 'csv',
    exportedCount: reviews.length,
    sheetCount: 1,
    endpoint: REVIEW_API_ENDPOINTS.EXPORT,
  };
}
