import React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useCountUp } from '../../hooks/useCountUp';

const ICON_TONE_CLASSES = {
  muted: 'text-[var(--app-text-muted)]',
  primary: 'text-[var(--app-primary-accent)]',
  positive: 'text-[var(--app-success-text)]',
  warning: 'text-[var(--app-warning-text)]',
  negative: 'text-[var(--app-danger-text)]',
};

const VALUE_TONE_CLASSES = {
  default: 'text-[var(--app-text-primary)]',
  positive: 'text-[var(--app-success-text)]',
  negative: 'text-[var(--app-danger-text)]',
  accent: 'text-[var(--app-primary-accent)]',
};

const BADGE_TONE_CLASSES = {
  positive:
    'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  neutral:
    'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]',
  warning:
    'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
  negative:
    'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
};

const FOOTER_TEXT_TONE_CLASSES = {
  neutral: 'text-[var(--app-text-secondary)]',
  positive: 'text-[var(--app-success-text)]',
  warning: 'text-[var(--app-warning-text)]',
  negative: 'text-[var(--app-danger-text)]',
};

/**
 * Standardized KPI Card used across Dashboard, Transaction History,
 * Financial Reports, and Menu & Inventory pages.
 *
 * Anatomy:
 *  - Header: muted small label (left) + 1 subtle w-4 h-4 icon (right)
 *  - Value: bold tabular-nums primary figure (optional prefix/suffix)
 *  - Footer: single-line concise metadata, semantic badge, or compact toggle button
 */
export default function KpiCard({
  label,
  icon: Icon,
  iconTone = 'muted',
  tooltip,
  value,
  numericValue,
  formatNumericValue,
  countTriggerKey,
  valuePrefix,
  valuePrefixTone = 'default',
  valueSuffix,
  valueTone = 'default',
  badgeText,
  badgeTone = 'neutral',
  badgeTrend = null, // 'up' | 'down' | null
  footerText,
  footerTone = 'neutral',
  footerAction = null, // { label, onClick, tone?, expanded?, showChevron?, showDot?, disabled? }
  isLoading = false,
  className = '',
}) {
  const shouldAnimate =
    typeof numericValue === 'number' && typeof formatNumericValue === 'function';

  const animatedNumber = useCountUp(shouldAnimate ? numericValue : 0, {
    duration: 900,
    triggerKey: countTriggerKey,
    enabled: shouldAnimate && !isLoading,
  });

  const displayValue = shouldAnimate
    ? formatNumericValue(animatedNumber)
    : value;

  if (isLoading) {
    return (
      <article
        aria-busy="true"
        className={`surface-card flex min-h-[136px] flex-col justify-between rounded-2xl p-5 ${className}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="h-3.5 w-24 animate-pulse rounded-md bg-[var(--app-surface-secondary)]" />
          <div className="h-4 w-4 animate-pulse rounded bg-[var(--app-surface-secondary)]" />
        </div>
        <div className="mt-3">
          <div className="h-8 w-36 animate-pulse rounded-lg bg-[var(--app-surface-secondary)]" />
        </div>
        <div className="mt-2.5">
          <div className="h-4 w-28 animate-pulse rounded-md bg-[var(--app-surface-secondary)]" />
        </div>
      </article>
    );
  }

  const resolvedIconTone = ICON_TONE_CLASSES[iconTone] || ICON_TONE_CLASSES.muted;
  const resolvedValueTone =
    VALUE_TONE_CLASSES[valueTone] || VALUE_TONE_CLASSES.default;
  const resolvedPrefixTone =
    VALUE_TONE_CLASSES[valuePrefixTone] || resolvedValueTone;
  const resolvedBadgeTone =
    BADGE_TONE_CLASSES[badgeTone] || BADGE_TONE_CLASSES.neutral;
  const resolvedFooterTone =
    FOOTER_TEXT_TONE_CLASSES[footerTone] || FOOTER_TEXT_TONE_CLASSES.neutral;

  return (
    <article
      title={tooltip || undefined}
      className={`surface-card-interactive flex min-h-[136px] flex-col justify-between rounded-2xl p-5 ${className}`}
    >
      {/* Header: muted label on left + 1 subtle icon on right */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="truncate text-xs font-semibold text-[var(--app-text-secondary)]">
          {label}
        </h2>
        {Icon && (
          <Icon
            className={`h-4 w-4 shrink-0 ${resolvedIconTone}`}
            aria-hidden="true"
          />
        )}
      </div>

      {/* Main Value: uniform bold tabular-nums across all pages */}
      <div className="mt-3 flex items-baseline gap-1.5">
        <p
          className={`truncate text-2xl font-extrabold tracking-tight tabular-nums ${resolvedValueTone}`}
        >
          {valuePrefix && (
            <span className={resolvedPrefixTone}>{valuePrefix}</span>
          )}
          {displayValue}
        </p>
        {valueSuffix && (
          <span className="shrink-0 text-xs font-semibold text-[var(--app-text-secondary)]">
            {valueSuffix}
          </span>
        )}
      </div>

      {/* Footer: max 1 concise line */}
      <div className="mt-2.5 flex min-h-[22px] items-center gap-2 overflow-hidden text-xs">
        {footerAction ? (
          <button
            type="button"
            onClick={footerAction.onClick}
            disabled={footerAction.disabled}
            aria-expanded={
              footerAction.expanded !== undefined
                ? Boolean(footerAction.expanded)
                : undefined
            }
            className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60 ${
              BADGE_TONE_CLASSES[footerAction.tone || 'neutral'] ||
              BADGE_TONE_CLASSES.neutral
            }`}
          >
            {footerAction.showDot && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-current"
              />
            )}
            <span className="truncate">{footerAction.label}</span>
            {footerAction.showChevron &&
              (footerAction.expanded ? (
                <ChevronUp className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3 w-3 shrink-0" aria-hidden="true" />
              ))}
          </button>
        ) : (
          <>
            {badgeText && (
              <span
                className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums ${resolvedBadgeTone}`}
              >
                {badgeTrend === 'up' && (
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                {badgeTrend === 'down' && (
                  <ArrowDownRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{badgeText}</span>
              </span>
            )}
            {footerText && (
              <span
                className={`truncate text-xs font-medium tabular-nums ${resolvedFooterTone}`}
              >
                {footerText}
              </span>
            )}
          </>
        )}
      </div>
    </article>
  );
}
