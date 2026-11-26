import React from 'react';
import { ShieldCheck } from 'lucide-react';

export function SopSecurityCard({ onOpenPermissions, copy }) {
  return (
    <section
      aria-labelledby="sop-access-heading"
      className="surface-card rounded-2xl p-5 transition-colors"
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
        >
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2
            id="sop-access-heading"
            className="text-sm font-bold text-[var(--app-text-primary)]"
          >
            {copy.sopTitle}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--app-text-secondary)]">
            {copy.sopDesc}
          </p>
          <button
            type="button"
            onClick={onOpenPermissions}
            className="mt-2.5 inline-flex min-h-[36px] items-center rounded-lg text-xs font-bold text-[var(--app-primary-accent)] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <span>{copy.sopButton}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
