import React from 'react';
import { ShieldCheck } from 'lucide-react';

export function SopSecurityCard({ onOpenPermissions, lang, copy }) {
  const isId = lang === 'ID';
  return (
    <section
      aria-labelledby="sop-access-heading"
      className="rounded-2xl border border-[#FDE2CE] bg-[#FFF8F2] p-5 shadow-xs transition-colors dark:border-orange-500/30 dark:bg-[#1C1815]"
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFE7D6] text-[#C24615] dark:bg-orange-950/80 dark:text-orange-300"
        >
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2
            id="sop-access-heading"
            className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            {copy.sopTitle}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {copy.sopDesc}
          </p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenPermissions}
              className="inline-flex min-h-[44px] items-center rounded-lg px-1.5 text-xs font-extrabold text-[#C24615] transition-colors hover:text-[#D9531E] hover:underline focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-orange-300"
            >
              <span>{copy.sopButton}</span>
            </button>
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
              {isId ? 'v2.4 SOP' : 'SOP v2.4'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
