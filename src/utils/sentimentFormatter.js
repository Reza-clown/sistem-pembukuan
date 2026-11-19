import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  REVIEW_PLATFORMS,
  SENTIMENT_TOPICS,
} from '../constants/reviewData';
import { getCurrentIsoNowWib } from './dateFormatter';

export function sanitizeReviewText(input) {
  const stripped = String(input ?? '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/javascript:/gi, '');

  let safe = '';
  for (let i = 0; i < stripped.length; i += 1) {
    const code = stripped.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      safe += stripped[i];
    }
  }
  return safe.replace(/\s+/g, ' ').trim();
}

export function deriveReviewerInitials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function normalizeRating(rawRating, rawScale = 5) {
  const scale = Number(rawScale) > 0 ? Number(rawScale) : 5;
  const original = Number(rawRating);
  if (!Number.isFinite(original) || original <= 0) {
    return { rating: 0, originalRating: 0, originalScale: scale };
  }
  const clampedOriginal = Math.min(scale, Math.max(0, original));
  const normalized = scale === 5 ? clampedOriginal : (clampedOriginal / scale) * 5;
  return {
    rating: Math.round(normalized * 10) / 10,
    originalRating: Math.round(clampedOriginal * 10) / 10,
    originalScale: scale,
  };
}

const ASPECT_PATTERNS = [
  {
    topicId: 'rasa',
    keywords: ['enak', 'lezat', 'gurih', 'manis', 'aroma', 'wangi', 'nikmat', 'sedap', 'hambar', 'pahit', 'asin', 'rasa', 'taste', 'delicious'],
  },
  {
    topicId: 'tekstur',
    keywords: ['lembut', 'renyah', 'crispy', 'lumer', 'empuk', 'kering', 'keras', 'lembek', 'tekstur', 'texture', 'creamy'],
  },
  {
    topicId: 'kemasan',
    keywords: ['kemasan', 'box', 'kotak', 'dus', 'rusak', 'penyok', 'bocor', 'sendok', 'kelengkapan', 'packaging', 'segel', 'rapi'],
  },
  {
    topicId: 'pengiriman',
    keywords: ['pengiriman', 'kirim', 'kurir', 'driver', 'ojol', 'terlambat', 'telat', 'sampai', 'delivery', 'antar'],
  },
  {
    topicId: 'pelayanan',
    keywords: ['kasir', 'barista', 'pelayanan', 'ramah', 'sopan', 'jutek', 'servis', 'service', 'staff', 'pelayan'],
  },
  {
    topicId: 'kecepatan',
    keywords: ['cepat', 'kilat', 'antre', 'antrean', 'lama', 'penyajian', 'siap', 'wait'],
  },
  {
    topicId: 'kebersihan',
    keywords: ['bersih', 'nyaman', 'rapi', 'higienis', 'kotor', 'kebersihan', 'clean'],
  },
  {
    topicId: 'harga',
    keywords: ['harga', 'mahal', 'murah', 'sepadan', 'worth', 'price', 'terjangkau'],
  },
  {
    topicId: 'ketersediaan_menu',
    keywords: ['topping', 'varian', 'stok', 'habis', 'menu', 'tersedia', 'kosong'],
  },
];

const POSITIVE_WORDS = [
  'enak', 'lezat', 'lembut', 'renyah', 'crispy', 'lumer', 'wangi', 'nyaman',
  'bersih', 'bagus', 'aman', 'cepat', 'ramah', 'sepadan', 'favorit', 'mantap',
  'pas', 'segar', 'suka', 'memuaskan', 'rapi', 'good', 'great', 'delicious',
];

const NEGATIVE_WORDS = [
  'rusak', 'penyok', 'bocor', 'hambar', 'pahit', 'keras', 'lembek', 'lama',
  'telat', 'terlambat', 'kurang', 'belum tersedia', 'hilang', 'salah', 'kecewa',
  'dingin', 'mahal', 'kotor', 'jutek', 'bad', 'damaged', 'missing', 'slow',
];

export function classifyDemoHeuristicSentiment(reviewText, rating = null) {
  const clean = sanitizeReviewText(reviewText).toLowerCase();
  const clauses = clean
    .split(/[,.;!?]+|\b(?:tetapi|tapi|namun|hanya saja|but|however)\b/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const matchedTopics = [];
  const foundKeywords = [];

  for (const rule of ASPECT_PATTERNS) {
    const hits = rule.keywords.filter((kw) => clean.includes(kw));
    if (hits.length > 0) {
      foundKeywords.push(...hits);
      const topicMeta = SENTIMENT_TOPICS.find((t) => t.id === rule.topicId);

      // Evaluate polarity strictly within the clause(s) mentioning this aspect.
      const aspectClauses = clauses.filter((clause) =>
        hits.some((h) => clause.includes(h)),
      );
      const clauseText = aspectClauses.join(' ');
      const hasNegContext = NEGATIVE_WORDS.some((nw) => clauseText.includes(nw));
      const hasPosContext = POSITIVE_WORDS.some((pw) => clauseText.includes(pw));

      const polarity = hasNegContext && !hasPosContext
        ? 'negative'
        : hasPosContext && !hasNegContext
          ? 'positive'
          : hasNegContext
            ? 'negative'
            : 'positive';

      matchedTopics.push({
        topicId: rule.topicId,
        labelId: topicMeta?.labelId || rule.topicId,
        labelEn: topicMeta?.labelEn || rule.topicId,
        polarity,
      });
    }
  }

  const posCount = POSITIVE_WORDS.filter((w) => clean.includes(w)).length;
  const negCount = NEGATIVE_WORDS.filter((w) => clean.includes(w)).length;
  const numericRating = Number(rating);

  let label = 'neutral';
  if (negCount > posCount || (Number.isFinite(numericRating) && numericRating > 0 && numericRating <= 2)) {
    label = 'negative';
  } else if (
    negCount > 0 &&
    posCount > 0 &&
    Number.isFinite(numericRating) &&
    numericRating === 3
  ) {
    label = 'neutral';
  } else if (posCount > negCount || (Number.isFinite(numericRating) && numericRating >= 4 && negCount === 0)) {
    label = 'positive';
  } else if (negCount > 0 && posCount > 0) {
    label = 'neutral';
  }

  const positiveAspects = matchedTopics
    .filter((a) => a.polarity === 'positive')
    .map((a) => a.labelId);
  const negativeAspects = matchedTopics
    .filter((a) => a.polarity === 'negative')
    .map((a) => a.labelId);

  let recommendationId =
    'Pertahankan standar kualitas rasa, kebersihan, dan kecepatan pelayanan gerai.';
  let recommendationEn =
    'Maintain current taste quality, hygiene, and service speed standards.';

  if (negativeAspects.includes('Kemasan') || clean.includes('sendok')) {
    recommendationId =
      'Evaluasi perlindungan kemasan, segel dus, dan kelengkapan alat makan sebelum diserahkan ke kurir.';
    recommendationEn =
      'Review packaging protection, box seals, and utensil checklist before courier handover.';
  } else if (negativeAspects.includes('Pengiriman') || negativeAspects.includes('Kecepatan Penyajian')) {
    recommendationId =
      'Percepat waktu persiapan dapur saat jam sibuk dan perjelas estimasi waktu serah terima kurir.';
    recommendationEn =
      'Optimize peak-hour kitchen prep time and courier handover coordination.';
  }

  return {
    label,
    source: 'demo_heuristic',
    modelVersion: null,
    confidence: null,
    aspects: matchedTopics,
    positiveAspects,
    negativeAspects,
    keywords: Array.from(new Set(foundKeywords)).slice(0, 6),
    recommendationId,
    recommendationEn,
    analyzedAt: getCurrentIsoNowWib(),
  };
}

export function getPlatformMeta(platformId) {
  return (
    REVIEW_PLATFORMS.find((p) => p.id === platformId) || {
      id: platformId || 'manual_import',
      label: platformId || 'Manual',
      shortLabel: platformId || 'Manual',
      iconKey: 'file_up',
      badgeTone: 'slate',
      supportsOfficialReplyApi: false,
      expectedEvents: [],
    }
  );
}

export function getSentimentBadgeMeta(sentimentLabel, lang = 'ID') {
  const isId = lang === 'ID';
  if (sentimentLabel === 'positive') {
    return {
      label: isId ? 'Positif' : 'Positive',
      classes:
        'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300',
    };
  }
  if (sentimentLabel === 'negative') {
    return {
      label: isId ? 'Negatif' : 'Negative',
      classes:
        'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300',
    };
  }
  if (sentimentLabel === 'neutral') {
    return {
      label: isId ? 'Netral' : 'Neutral',
      classes:
        'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    };
  }
  return {
    label: isId ? 'Belum Dianalisis' : 'Unanalyzed',
    classes:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
  };
}

export function getResponseStatusMeta(status, lang = 'ID') {
  const isId = lang === 'ID';
  switch (status) {
    case 'replied':
      return {
        label: isId ? 'Sudah Dibalas' : 'Replied',
        classes:
          'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300',
      };
    case 'resolved':
      return {
        label: isId ? 'Ditandai Selesai' : 'Resolved',
        classes:
          'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300',
      };
    case 'draft':
      return {
        label: isId ? 'Draft Respons' : 'Draft Reply',
        classes:
          'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/60 dark:text-indigo-300',
      };
    case 'awaiting_sync':
      return {
        label: isId ? 'Menunggu Sinkronisasi' : 'Awaiting Sync',
        classes:
          'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
      };
    case 'needs_review':
      return {
        label: isId ? 'Perlu Tinjauan' : 'Needs Review',
        classes:
          'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300',
      };
    default:
      return {
        label: isId ? 'Belum Dibalas' : 'Pending Reply',
        classes:
          'border-orange-200 bg-orange-50 text-[#C24615] dark:border-orange-500/40 dark:bg-orange-950/60 dark:text-orange-300',
      };
  }
}

export function getIntegrationStatusMeta(status, lang = 'ID') {
  const isId = lang === 'ID';
  switch (status) {
    case 'connected':
      return {
        label: isId ? 'Terhubung' : 'Connected',
        classes:
          'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300',
        dotClass: 'bg-emerald-500',
      };
    case 'simulated':
      return {
        label: isId ? 'Simulasi Integrasi' : 'Simulated Sync',
        classes:
          'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
        dotClass: 'bg-amber-500',
      };
    case 'manual_import':
      return {
        label: isId ? 'Impor Manual / CSV' : 'Manual / CSV Import',
        classes:
          'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
        dotClass: 'bg-slate-400',
      };
    case 'error':
      return {
        label: isId ? 'Gangguan' : 'Error',
        classes:
          'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300',
        dotClass: 'bg-rose-500',
      };
    case 'pending_setup':
      return {
        label: isId ? 'Belum Dikonfigurasi' : 'Pending Setup',
        classes:
          'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300',
        dotClass: 'bg-sky-500',
      };
    default:
      return {
        label: isId ? 'Tidak Terhubung' : 'Disconnected',
        classes:
          'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
        dotClass: 'bg-slate-400',
      };
  }
}

export function getComplaintCategoryLabel(categoryId, lang = 'ID') {
  const cat = COMPLAINT_CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) return categoryId || '-';
  return lang === 'ID' ? cat.labelId : cat.labelEn;
}

export function getComplaintPriorityMeta(priorityId, lang = 'ID') {
  const isId = lang === 'ID';
  const item = COMPLAINT_PRIORITIES.find((p) => p.id === priorityId);
  const label = item ? (isId ? item.labelId : item.labelEn) : priorityId;
  if (priorityId === 'critical') {
    return {
      label,
      classes:
        'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300',
    };
  }
  if (priorityId === 'high') {
    return {
      label,
      classes:
        'border-orange-200 bg-orange-50 text-[#C24615] dark:border-orange-500/40 dark:bg-orange-950/60 dark:text-orange-300',
    };
  }
  if (priorityId === 'medium') {
    return {
      label,
      classes:
        'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
    };
  }
  return {
    label,
    classes:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  };
}

export function getComplaintStatusMeta(statusId, lang = 'ID') {
  const isId = lang === 'ID';
  const item = COMPLAINT_STATUSES.find((s) => s.id === statusId);
  const label = item ? (isId ? item.labelId : item.labelEn) : statusId;
  if (statusId === 'resolved') {
    return {
      label,
      classes:
        'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300',
    };
  }
  if (statusId === 'awaiting_supervisor') {
    return {
      label,
      classes:
        'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300',
    };
  }
  if (statusId === 'in_progress') {
    return {
      label,
      classes:
        'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300',
    };
  }
  return {
    label,
    classes:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
  };
}
