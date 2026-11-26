import React from 'react';

const ICON_SIZE_MAP = {
  sm: { px: 32, cls: 'h-8 w-8' },
  md: { px: 36, cls: 'h-9 w-9' },
  lg: { px: 44, cls: 'h-11 w-11' },
};

export function BrandLogoMark({
  size = 'md',
  animated = true,
  className = '',
  alt = 'Logo Pumpkinutfood',
}) {
  const { px, cls } = ICON_SIZE_MAP[size] || ICON_SIZE_MAP.md;

  return (
    <img
      src="/logo-pumpkinut.png"
      alt={alt}
      width={px}
      height={px}
      fetchPriority="high"
      className={`aspect-square shrink-0 rounded-[22%] object-contain shadow-[0_4px_12px_-3px_rgba(242,92,13,0.22)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.45)] ${
        animated ? 'app-logo-wobble' : ''
      } ${cls} ${className}`}
    />
  );
}

export default function BrandLogo({
  variant = 'light',
  size = 'md',
  animated = true,
  showBadge = true,
}) {
  const isWhite = variant === 'white';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <BrandLogoMark size={size} animated={animated} />
      <span
        className={`font-bold text-lg tracking-tight ${
          isWhite ? 'text-white' : 'text-[var(--app-text-primary)]'
        }`}
      >
        Pumpkinutfood
      </span>
      {showBadge && (
        <span
          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
            isWhite
              ? 'bg-white/20 text-white dark:border dark:border-[#2C2C35] dark:bg-[#1A1A20] dark:text-[#B6B6C2]'
              : 'border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
          }`}
        >
          FINANCE
        </span>
      )}
    </div>
  );
}
