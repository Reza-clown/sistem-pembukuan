import React from 'react';
import {
  Bike,
  FileUp,
  MapPin,
  ShoppingBag,
  Star,
  Utensils,
  Webhook,
} from 'lucide-react';
import {
  getPlatformMeta,
  getResponseStatusMeta,
  getSentimentBadgeMeta,
} from '../../utils/sentimentFormatter';

const PLATFORM_ICON_MAP = {
  map_pin: MapPin,
  utensils: Utensils,
  bike: Bike,
  shopping_bag: ShoppingBag,
  file_up: FileUp,
  webhook: Webhook,
};

const PLATFORM_TONE_CLASSES = {
  sky: 'text-sky-700 bg-sky-50 border-sky-200 dark:text-sky-300 dark:bg-sky-950/60 dark:border-sky-800/60',
  rose: 'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-950/60 dark:border-rose-800/60',
  emerald: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/60 dark:border-emerald-800/60',
  orange: 'text-[#C24615] bg-orange-50 border-orange-200 dark:text-orange-300 dark:bg-orange-950/60 dark:border-orange-500/40',
  indigo: 'text-indigo-700 bg-indigo-50 border-indigo-200 dark:text-indigo-300 dark:bg-indigo-950/60 dark:border-indigo-800/60',
  slate: 'text-slate-700 bg-slate-100 border-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:border-slate-700',
};

export function PlatformChip({ platformId, compact = false }) {
  const meta = getPlatformMeta(platformId);
  const IconComp = PLATFORM_ICON_MAP[meta.iconKey] || FileUp;
  const toneCls = PLATFORM_TONE_CLASSES[meta.badgeTone] || PLATFORM_TONE_CLASSES.slate;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${toneCls}`}
    >
      <IconComp className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}

export function SentimentBadge({ sentiment, lang = 'ID', showSource = false }) {
  const label = sentiment?.label || 'unanalyzed';
  const meta = getSentimentBadgeMeta(label, lang);
  const isId = lang === 'ID';
  const isHeuristic = sentiment?.source === 'demo_heuristic';

  return (
    <div className="inline-flex flex-col items-start gap-0.5">
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.classes}`}
      >
        {meta.label}
      </span>
      {showSource && label !== 'unanalyzed' && isHeuristic && (
        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
          {isId ? 'Analisis Demo' : 'Demo Heuristic'}
        </span>
      )}
    </div>
  );
}

export function ResponseStatusBadge({ status, lang = 'ID' }) {
  const meta = getResponseStatusMeta(status, lang);
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.classes}`}
    >
      {meta.label}
    </span>
  );
}

export function RatingStars({ rating, showNumeric = true, size = 'sm' }) {
  const numeric = Number(rating) || 0;
  const rounded = Math.round(numeric);
  const starSize = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <div
      className="inline-flex items-center gap-1"
      aria-label={`Rating ${numeric.toFixed(1)} dari 5.0`}
    >
      <div className="flex items-center gap-0.5" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, idx) => {
          const filled = idx < rounded;
          return (
            <Star
              key={idx}
              className={`${starSize} ${
                filled
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-slate-300 dark:text-slate-600'
              }`}
            />
          );
        })}
      </div>
      {showNumeric && (
        <span className="ml-0.5 text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
          {numeric.toFixed(1)}
        </span>
      )}
    </div>
  );
}
