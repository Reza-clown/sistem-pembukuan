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
  sky: 'text-[var(--app-info-text)] bg-[var(--app-info-bg)] border-[var(--app-info-border)]',
  rose: 'text-[var(--app-danger-text)] bg-[var(--app-danger-bg)] border-[var(--app-danger-border)]',
  emerald: 'text-[var(--app-success-text)] bg-[var(--app-success-bg)] border-[var(--app-success-border)]',
  orange: 'text-[var(--app-primary-accent)] bg-[var(--app-primary-light)] border-[var(--app-primary-border)]',
  indigo: 'text-[var(--app-info-text)] bg-[var(--app-info-bg)] border-[var(--app-info-border)]',
  slate: 'text-[var(--app-text-secondary)] bg-[var(--app-surface-secondary)] border-[var(--app-border)]',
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
        <span className="text-[10px] font-medium text-[var(--app-text-muted)]">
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
                  ? 'fill-[var(--app-warning)] text-[var(--app-warning)]'
                  : 'text-[var(--app-border)]'
              }`}
            />
          );
        })}
      </div>
      {showNumeric && (
        <span className="ml-0.5 text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
          {numeric.toFixed(1)}
        </span>
      )}
    </div>
  );
}
