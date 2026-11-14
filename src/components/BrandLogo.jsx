import React from 'react';

export default function BrandLogo({ variant = 'light', showBadge = true }) {
  const isWhite = variant === 'white';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`w-8 h-8 rounded-xl flex items-center justify-center shadow-sm ${
          isWhite
            ? 'bg-white/20 backdrop-blur-sm text-white'
            : 'bg-orange-100 text-[#D9531E]'
        }`}
      >
        <span className="text-base leading-none">🎃</span>
      </div>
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