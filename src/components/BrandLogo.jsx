import React from 'react';

export default function BrandLogo({ variant = 'light', showBadge = true }) {
  const isWhite = variant === 'white';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <img
        src="/logo-pumpkinut.png"
        alt="Logo Pumpkinut"
        width={36}
        height={36}
        className="w-9 h-9 rounded-xl object-contain shrink-0 shadow-2xs"
      />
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