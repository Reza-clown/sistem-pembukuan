import React from 'react';
import { ShieldCheck } from 'lucide-react';

export function SopSecurityCard({ onOpenPermissions, lang, copy }) {
  const isId = lang === 'ID';
  return (
    <section
      aria-labelledby="sop-access-heading"
      className="rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-primary-subtle)] p-5 shadow-xs transition-colors dark:border-[var(--app-border)] dark:bg-[var(--app-surface-secondary)]"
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
            className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
          >
            {copy.sopTitle}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[var(--app-text-secondary)]">
            {copy.sopDesc}
          </p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenPermissions}
              className="inline-flex min-h-[44px] items-center rounded-lg px-1.5 text-xs font-extrabold text-[var(--app-primary-accent)] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <span>{copy.sopButton}</span>
            </button>
            <span className="text-[11px] font-medium text-[var(--app-text-muted)]">
              {isId ? 'v2.4 SOP' : 'SOP v2.4'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
