import { addDaysToDateKey } from './dateFormatter';
import { getWibDateKey, getWibDateParts } from './transactionValidation';
import { getPlatformMeta } from './sentimentFormatter';

export function getReviewPeriodOptions(lang = 'ID', referenceDate = new Date()) {
  const isId = lang === 'ID';
  const parts = getWibDateParts(referenceDate);
  const monthNamesId = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const monthNamesEn = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const currentMonthIdx = Math.max(0, Math.min(11, Number.parseInt(parts.month, 10) - 1));
  const currentMonthName = isId ? monthNamesId[currentMonthIdx] : monthNamesEn[currentMonthIdx];

  return [
    {
      id: 'month',
      label: isId ? `Bulan Ini (${currentMonthName} ${parts.year})` : `This Month (${currentMonthName} ${parts.year})`,
      shortLabel: isId ? 'BULAN INI' : 'THIS MONTH',
      comparisonLabel: isId ? 'dibanding bulan lalu' : 'vs last month',
    },
    {
      id: 'last_month',
      label: isId ? 'Bulan Lalu' : 'Last Month',
      shortLabel: isId ? 'BULAN LALU' : 'LAST MONTH',
      comparisonLabel: isId ? 'dibanding 2 bln lalu' : 'vs 2 mos ago',
    },
    {
      id: '7d',
      label: isId ? '7 Hari Terakhir' : 'Last 7 Days',
      shortLabel: isId ? '7 HARI' : '7 DAYS',
      comparisonLabel: isId ? 'dibanding 7 hari lalu' : 'vs prior 7d',
    },
    {
      id: '30d',
      label: isId ? '30 Hari Terakhir' : 'Last 30 Days',
      shortLabel: isId ? '30 HARI' : '30 DAYS',
      comparisonLabel: isId ? 'dibanding 30 hari lalu' : 'vs prior 30d',
    },
    {
      id: 'all',
      label: isId ? 'Semua Periode' : 'All Time',
      shortLabel: isId ? 'SEMUA WAKTU' : 'ALL TIME',
      comparisonLabel: isId ? 'seluruh histori' : 'all recorded',
    },
    {
      id: 'custom',
      label: isId ? 'Rentang Tanggal Kustom' : 'Custom Date Range',
      shortLabel: isId ? 'KUSTOM' : 'CUSTOM',
      comparisonLabel: isId ? 'periode pilihan' : 'selected range',
    },
  ];
}

export function resolvePeriodDateBounds(
  period,
  customStartDate = '',
  customEndDate = '',
  referenceDate = new Date(),
) {
  const todayKey = getWibDateKey(referenceDate);
  const parts = getWibDateParts(referenceDate);
  const yearNum = Number.parseInt(parts.year, 10);
  const monthNum = Number.parseInt(parts.month, 10);

  if (period === 'all') {
    return { startKey: null, endKey: null, priorStartKey: null, priorEndKey: null };
  }

  if (period === 'today') {
    const prevKey = addDaysToDateKey(todayKey, -1);
    return { startKey: todayKey, endKey: todayKey, priorStartKey: prevKey, priorEndKey: prevKey };
  }

  if (period === '7d') {
    const startKey = addDaysToDateKey(todayKey, -6);
    const priorEndKey = addDaysToDateKey(startKey, -1);
    const priorStartKey = addDaysToDateKey(priorEndKey, -6);
    return { startKey, endKey: todayKey, priorStartKey, priorEndKey };
  }

  if (period === '30d') {
    const startKey = addDaysToDateKey(todayKey, -29);
    const priorEndKey = addDaysToDateKey(startKey, -1);
    const priorStartKey = addDaysToDateKey(priorEndKey, -29);
    return { startKey, endKey: todayKey, priorStartKey, priorEndKey };
  }

  if (period === 'last_month') {
    const prevDate = new Date(yearNum, monthNum - 2, 1);
    const prevY = prevDate.getFullYear();
    const prevM = String(prevDate.getMonth() + 1).padStart(2, '0');
    const lastDayPrev = String(new Date(prevY, prevDate.getMonth() + 1, 0).getDate()).padStart(2, '0');

    const twoAgo = new Date(yearNum, monthNum - 3, 1);
    const twoY = twoAgo.getFullYear();
    const twoM = String(twoAgo.getMonth() + 1).padStart(2, '0');
    const lastDayTwo = String(new Date(twoY, twoAgo.getMonth() + 1, 0).getDate()).padStart(2, '0');

    return {
      startKey: `${prevY}-${prevM}-01`,
      endKey: `${prevY}-${prevM}-${lastDayPrev}`,
      priorStartKey: `${twoY}-${twoM}-01`,
      priorEndKey: `${twoY}-${twoM}-${lastDayTwo}`,
    };
  }

  if (period === 'custom') {
    const s = customStartDate || todayKey;
    const e = customEndDate || todayKey;
    const startKey = s <= e ? s : e;
    const endKey = s <= e ? e : s;
    return { startKey, endKey, priorStartKey: null, priorEndKey: null };
  }

  // Default: 'month'
  const lastDayCurr = String(new Date(yearNum, monthNum, 0).getDate()).padStart(2, '0');
  const prevDate = new Date(yearNum, monthNum - 2, 1);
  const prevY = prevDate.getFullYear();
  const prevM = String(prevDate.getMonth() + 1).padStart(2, '0');
  const lastDayPrev = String(new Date(prevY, prevDate.getMonth() + 1, 0).getDate()).padStart(2, '0');

  return {
    startKey: `${parts.year}-${parts.month}-01`,
    endKey: `${parts.year}-${parts.month}-${lastDayCurr}`,
    priorStartKey: `${prevY}-${prevM}-01`,
    priorEndKey: `${prevY}-${prevM}-${lastDayPrev}`,
  };
}

export function isReviewInDateBounds(review, startKey, endKey) {
  if (!startKey && !endKey) return true;
  const dateKey = getWibDateKey(review.sourceCreatedAt || review.createdAt);
  if (startKey && dateKey < startKey) return false;
  if (endKey && dateKey > endKey) return false;
  return true;
}

export function deduplicateReviews(reviews = []) {
  const seen = new Set();
  const result = [];
  for (const rev of reviews) {
    const key = rev.externalReviewId
      ? `${rev.platform}::${String(rev.externalReviewId).toLowerCase()}`
      : rev.id;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(rev);
  }
  return result;
}

export function filterReviews(
  reviews = [],
  filters = {},
  outletsMap = {},
  referenceDate = new Date(),
) {
  const {
    activeTab = 'all',
    channelFilter = 'all',
    ratingFilter = 'all',
    sentimentFilter = 'all',
    responseStatusFilter = 'all',
    period = 'all',
    customStartDate = '',
    customEndDate = '',
    searchQuery = '',
    includeSpam = true,
    includeArchived = false,
  } = filters;

  const { startKey, endKey } = resolvePeriodDateBounds(
    period,
    customStartDate,
    customEndDate,
    referenceDate,
  );
  const q = String(searchQuery ?? '').trim().toLowerCase();

  return reviews.filter((rev) => {
    if (!includeArchived && rev.isArchived) return false;
    if (!includeSpam && rev.validationStatus === 'flagged_spam') return false;
    if (!isReviewInDateBounds(rev, startKey, endKey)) return false;

    if (activeTab !== 'all' && rev.platform !== activeTab) return false;
    if (channelFilter !== 'all' && rev.platform !== channelFilter) return false;

    const ratingVal = Math.round(Number(rev.rating) || 0);
    if (ratingFilter === 'high') {
      if (ratingVal < 4) return false;
    } else if (ratingFilter === 'low') {
      if (ratingVal > 3) return false;
    } else if (ratingFilter !== 'all') {
      if (ratingVal !== Number(ratingFilter)) return false;
    }

    const sentimentLabel = rev.sentiment?.label || 'unanalyzed';
    if (sentimentFilter !== 'all' && sentimentLabel !== sentimentFilter) {
      return false;
    }

    const respStatus = rev.response?.status || 'pending';
    if (responseStatusFilter !== 'all') {
      if (responseStatusFilter === 'awaiting_response') {
        if (respStatus !== 'pending' && respStatus !== 'draft' && respStatus !== 'needs_review') {
          return false;
        }
      } else if (respStatus !== responseStatusFilter) {
        return false;
      }
    }

    if (q) {
      const platformMeta = getPlatformMeta(rev.platform);
      const outletName = outletsMap[rev.outletId]?.name || 'Khas Cepu';
      const haystack = [
        rev.reviewerName,
        rev.reviewText,
        rev.productName,
        rev.id,
        rev.transactionId,
        rev.receiptNumber,
        rev.platform,
        platformMeta.label,
        outletName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function sortReviews(reviews = [], sortBy = 'newest') {
  const list = [...reviews];
  const needsResponseWeight = (status) => {
    if (status === 'needs_review') return 0;
    if (status === 'pending') return 1;
    if (status === 'draft') return 2;
    if (status === 'awaiting_sync') return 3;
    if (status === 'replied') return 4;
    return 5;
  };

  list.sort((a, b) => {
    const timeA = new Date(a.sourceCreatedAt || a.createdAt || 0).getTime();
    const timeB = new Date(b.sourceCreatedAt || b.createdAt || 0).getTime();
    if (sortBy === 'oldest') {
      if (timeA !== timeB) return timeA - timeB;
      return String(a.id).localeCompare(String(b.id));
    }
    if (sortBy === 'rating_desc') {
      if ((b.rating || 0) !== (a.rating || 0)) return (b.rating || 0) - (a.rating || 0);
      return timeB - timeA;
    }
    if (sortBy === 'rating_asc') {
      if ((a.rating || 0) !== (b.rating || 0)) return (a.rating || 0) - (b.rating || 0);
      return timeB - timeA;
    }
    if (sortBy === 'needs_response_first') {
      const wa = needsResponseWeight(a.response?.status);
      const wb = needsResponseWeight(b.response?.status);
      if (wa !== wb) return wa - wb;
      return timeB - timeA;
    }
    // Default newest
    if (timeB !== timeA) return timeB - timeA;
    return String(b.id).localeCompare(String(a.id));
  });

  return list;
}

export function calculateReviewKpis(
  allReviews = [],
  period = 'month',
  customStartDate = '',
  customEndDate = '',
  integrations = [],
  referenceDate = new Date(),
) {
  const uniqueReviews = deduplicateReviews(allReviews).filter((r) => !r.isArchived);
  const verifiedAll = uniqueReviews.filter((r) => r.validationStatus === 'verified');
  const spamQuarantinedCount = uniqueReviews.filter((r) => r.validationStatus === 'flagged_spam').length;

  const { startKey, endKey, priorStartKey, priorEndKey } = resolvePeriodDateBounds(
    period,
    customStartDate,
    customEndDate,
    referenceDate,
  );

  const periodVerified = verifiedAll.filter((r) =>
    isReviewInDateBounds(r, startKey, endKey),
  );
  const priorVerified =
    priorStartKey && priorEndKey
      ? verifiedAll.filter((r) => isReviewInDateBounds(r, priorStartKey, priorEndKey))
      : [];

  const totalVerified = periodVerified.length;
  const satisfiedCount = periodVerified.filter(
    (r) => Number(r.rating) >= 4 || r.sentiment?.label === 'positive',
  ).length;
  const needsResponseCount = periodVerified.filter((r) => {
    const st = r.response?.status || 'pending';
    return st === 'pending' || st === 'draft' || st === 'needs_review';
  }).length;

  // Weighted average = sum(ratings) / verifiedCount across all valid reviews.
  const ratingSum = periodVerified.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  const weightedAvgRating = totalVerified > 0 ? Math.round((ratingSum / totalVerified) * 10) / 10 : 0;

  const priorTotal = priorVerified.length;
  const priorRatingSum = priorVerified.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  const priorWeightedAvg = priorTotal > 0 ? Math.round((priorRatingSum / priorTotal) * 10) / 10 : null;

  const totalDeltaPct =
    priorTotal > 0
      ? Math.round(((totalVerified - priorTotal) / priorTotal) * 1000) / 10
      : null;
  const ratingDelta =
    priorWeightedAvg !== null && totalVerified > 0
      ? Math.round((weightedAvgRating - priorWeightedAvg) * 10) / 10
      : null;

  // Per-channel weighted rating breakdown
  const channelMap = {};
  for (const rev of periodVerified) {
    if (!channelMap[rev.platform]) {
      channelMap[rev.platform] = { sum: 0, count: 0 };
    }
    channelMap[rev.platform].sum += Number(rev.rating) || 0;
    channelMap[rev.platform].count += 1;
  }
  const channelRatings = Object.entries(channelMap).map(([platformId, stats]) => ({
    platformId,
    label: getPlatformMeta(platformId).label,
    count: stats.count,
    avgRating: stats.count > 0 ? Math.round((stats.sum / stats.count) * 10) / 10 : 0,
  }));

  // Sentiment calculation strictly excludes unanalyzed reviews from denominator.
  const analyzedReviews = periodVerified.filter(
    (r) => r.sentiment?.label && r.sentiment.label !== 'unanalyzed',
  );
  const unanalyzedCount = periodVerified.length - analyzedReviews.length;
  const positiveCount = analyzedReviews.filter((r) => r.sentiment.label === 'positive').length;
  const neutralCount = analyzedReviews.filter((r) => r.sentiment.label === 'neutral').length;
  const negativeCount = analyzedReviews.filter((r) => r.sentiment.label === 'negative').length;
  const positivePct =
    analyzedReviews.length > 0
      ? Math.round((positiveCount / analyzedReviews.length) * 1000) / 10
      : 0;

  const priorAnalyzed = priorVerified.filter(
    (r) => r.sentiment?.label && r.sentiment.label !== 'unanalyzed',
  );
  const priorPositive = priorAnalyzed.filter((r) => r.sentiment.label === 'positive').length;
  const priorPositivePct =
    priorAnalyzed.length > 0
      ? Math.round((priorPositive / priorAnalyzed.length) * 1000) / 10
      : null;
  const sentimentDeltaPct =
    priorPositivePct !== null && analyzedReviews.length > 0
      ? Math.round((positivePct - priorPositivePct) * 10) / 10
      : null;

  // Webhook & integration counts derived from real status objects
  const connectedCount = integrations.filter((i) => i.status === 'connected').length;
  const simulatedCount = integrations.filter((i) => i.status === 'simulated').length;
  const manualCount = integrations.filter((i) => i.status === 'manual_import').length;
  const errorCount = integrations.filter((i) => i.status === 'error').length;
  const pendingSetupCount = integrations.filter((i) => i.status === 'pending_setup').length;
  const disconnectedCount = integrations.filter((i) => i.status === 'disconnected').length;
  const isDemoMode = connectedCount === 0;

  const latestSyncTs = integrations
    .map((i) => (i.lastSyncedAt ? new Date(i.lastSyncedAt).getTime() : 0))
    .reduce((max, t) => (t > max ? t : max), 0);

  return {
    totalVerified,
    satisfiedCount,
    needsResponseCount,
    spamQuarantinedCount,
    totalDeltaPct,
    weightedAvgRating,
    ratingDelta,
    channelRatings,
    analyzedCount: analyzedReviews.length,
    unanalyzedCount,
    positiveCount,
    neutralCount,
    negativeCount,
    positivePct,
    sentimentDeltaPct,
    satisfactionTargetPct: 92,
    integrationStats: {
      total: integrations.length,
      connectedCount,
      simulatedCount,
      manualCount,
      errorCount,
      pendingSetupCount,
      disconnectedCount,
      isDemoMode,
      activeReadyCount: connectedCount + simulatedCount,
      latestSyncedAt: latestSyncTs ? new Date(latestSyncTs).toISOString() : null,
    },
  };
}

export function calculateProductSatisfactionHighlights(
  verifiedReviews = [],
  products = [],
) {
  const valid = verifiedReviews.filter(
    (r) =>
      r.validationStatus === 'verified' &&
      !r.isArchived &&
      (r.productId || (r.productName && r.productName !== 'Dine-in Toko' && r.productName !== 'Tidak Teridentifikasi')),
  );

  const productMap = Object.fromEntries(products.map((p) => [p.id, p]));
  const groups = {};

  for (const rev of valid) {
    const key = rev.productId || rev.productName;
    if (!groups[key]) {
      const catProd = rev.productId ? productMap[rev.productId] : null;
      groups[key] = {
        key,
        productId: rev.productId || null,
        product: catProd || null,
        productName:
          rev.productId === 'PRD-001'
            ? 'Pie Labu Keju Melt'
            : rev.productId === 'PRD-002'
              ? 'Pumpkin Spice Latte'
              : catProd?.name || rev.productName,
        categoryLabelId:
          rev.productId === 'PRD-001'
            ? 'Varian Oleh-oleh Terlaris'
            : rev.productId === 'PRD-002'
              ? 'Minuman Signature Barista'
              : 'Menu Gerai Khas Cepu',
        categoryLabelEn:
          rev.productId === 'PRD-001'
            ? 'Best-Selling Souvenir Variant'
            : rev.productId === 'PRD-002'
              ? 'Barista Signature Beverage'
              : 'Khas Cepu Menu Item',
        reviews: [],
      };
    }
    groups[key].reviews.push(rev);
  }

  const summaries = Object.values(groups).map((g) => {
    const sorted = [...g.reviews].sort(
      (a, b) =>
        new Date(b.sourceCreatedAt || b.createdAt || 0).getTime() -
        new Date(a.sourceCreatedAt || a.createdAt || 0).getTime(),
    );
    const totalReviews = sorted.length;
    const ratingSum = sorted.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    const avgRating = totalReviews > 0 ? Math.round((ratingSum / totalReviews) * 10) / 10 : 0;

    const analyzed = sorted.filter(
      (r) => r.sentiment?.label && r.sentiment.label !== 'unanalyzed',
    );
    const positiveCount = analyzed.filter((r) => r.sentiment.label === 'positive').length;
    const negativeCount = analyzed.filter((r) => r.sentiment.label === 'negative').length;
    const neutralCount = analyzed.filter((r) => r.sentiment.label === 'neutral').length;
    const positivePct =
      analyzed.length > 0 ? Math.round((positiveCount / analyzed.length) * 1000) / 10 : 0;

    // Trend comparing recent half vs older half
    let trendDelta = null;
    if (sorted.length >= 2) {
      const mid = Math.ceil(sorted.length / 2);
      const recentSlice = sorted.slice(0, mid);
      const olderSlice = sorted.slice(mid);
      const recentAvg =
        recentSlice.reduce((s, r) => s + (Number(r.rating) || 0), 0) / recentSlice.length;
      const olderAvg =
        olderSlice.reduce((s, r) => s + (Number(r.rating) || 0), 0) / olderSlice.length;
      trendDelta = Math.round((recentAvg - olderAvg) * 10) / 10;
    }

    const topicMap = {};
    const complaints = [];
    for (const r of sorted) {
      for (const asp of r.sentiment?.aspects || []) {
        if (!topicMap[asp.labelId]) {
          topicMap[asp.labelId] = { label: asp.labelId, positive: 0, negative: 0, total: 0 };
        }
        topicMap[asp.labelId].total += 1;
        if (asp.polarity === 'negative') {
          topicMap[asp.labelId].negative += 1;
        } else {
          topicMap[asp.labelId].positive += 1;
        }
      }
      if (Number(r.rating) <= 3 || r.sentiment?.label === 'negative') {
        complaints.push({
          id: r.id,
          rating: r.rating,
          text: r.reviewText,
          platform: r.platform,
        });
      }
    }

    const topicInsights = Object.values(topicMap)
      .sort((a, b) => b.total - a.total)
      .slice(0, 4)
      .map((t) => ({
        ...t,
        verdictId:
          t.negative > 0
            ? 'Perlu Evaluasi'
            : t.positive >= 3
              ? 'Sangat Disukai'
              : 'Positif',
        verdictEn:
          t.negative > 0
            ? 'Needs Review'
            : t.positive >= 3
              ? 'Highly Liked'
              : 'Positive',
      }));

    return {
      ...g,
      totalReviews,
      avgRating,
      positiveCount,
      neutralCount,
      negativeCount,
      unanalyzedCount: totalReviews - analyzed.length,
      positivePct,
      trendDelta,
      topicInsights,
      complaints,
    };
  });

  summaries.sort((a, b) => {
    if (b.positiveCount !== a.positiveCount) return b.positiveCount - a.positiveCount;
    if (b.totalReviews !== a.totalReviews) return b.totalReviews - a.totalReviews;
    return b.avgRating - a.avgRating;
  });

  return summaries;
}
