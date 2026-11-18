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
        className="w-9 h-9 rounded-xl object-contain shrink-0 shadow-sm"
      />
      <span
        className={`font-bold text-lg tracking-tight ${
          isWhite ? 'text-white' : 'text-[#D9531E]'
        }`}
      >
        Pumpkinutfood
      </span>
      {showBadge && (
        <span
          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
            isWhite ? 'bg-white/20 text-white' : 'bg-[#D9531E] text-white'
          }`}
        >
          FINANCE
        </span>
      )}
    </div>
  );
}