import React from 'react';

export function PumpkinBrandIcon({ className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M16 7.5C16 5.8 17.2 4.5 18.8 4.2"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M16 9C11.2 9 7 12.6 7 18C7 22.8 10.6 26.5 16 26.5C21.4 26.5 25 22.8 25 18C25 12.6 20.8 9 16 9Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="2"
      />
      <ellipse
        cx="16"
        cy="18"
        rx="4.2"
        ry="8.3"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function extractInitials(label = '') {
  const words = String(label || '')
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'PF';
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

const BADGE_TONES = {
  menu: 'bg-[var(--app-primary-light)] border-[var(--app-primary-border)] text-[var(--app-primary-accent)]',
  income:
    'bg-[var(--app-success-bg)] border-[var(--app-success-border)] text-[var(--app-success-text)]',
  expense:
    'bg-[var(--app-danger-bg)] border-[var(--app-danger-border)] text-[var(--app-danger-text)]',
  raw_material:
    'bg-[var(--app-warning-bg)] border-[var(--app-warning-border)] text-[var(--app-warning-text)]',
  packaging:
    'bg-[var(--app-info-bg)] border-[var(--app-info-border)] text-[var(--app-info-text)]',
};

const BADGE_SIZES = {
  xs: 'w-7 h-7 rounded-lg text-[10px]',
  sm: 'w-9 h-9 rounded-xl text-xs',
  md: 'w-11 h-11 rounded-xl text-sm',
  lg: 'w-14 h-14 rounded-2xl text-base',
};

export function ItemInitialBadge({
  name = '',
  tone = 'menu',
  size = 'sm',
  className = '',
}) {
  const initials = extractInitials(name);
  const toneClass = BADGE_TONES[tone] || BADGE_TONES.menu;
  const sizeClass = BADGE_SIZES[size] || BADGE_SIZES.sm;

  return (
    <div
      className={`${sizeClass} ${toneClass} border flex items-center justify-center shrink-0 font-extrabold tracking-tight select-none ${className}`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

export function ProductThumbnail({
  name,
  product,
  tone = 'menu',
  size = 'md',
  className = '',
}) {
  const displayName = name || product?.name || 'Produk';
  return (
    <ItemInitialBadge
      name={displayName}
      tone={tone}
      size={size}
      className={className}
    />
  );
}
