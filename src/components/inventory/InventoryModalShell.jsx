import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function InventoryModalShell({
  titleId,
  title,
  titleBadge = null,
  subtitle,
  headerLeading = null,
  maxWidthClass = 'max-w-2xl',
  zIndexClass = 'z-50',
  disableEscapeClose = false,
  footer = null,
  onClose,
  children,
}) {
  useEffect(() => {
    if (disableEscapeClose) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, disableEscapeClose]);

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-3 sm:p-4`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="anim-backdrop-in fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`anim-modal-in relative z-10 flex w-full ${maxWidthClass} max-h-[90vh] flex-col overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-2xl`}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--app-divider)] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {headerLeading && <div className="shrink-0">{headerLeading}</div>}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id={titleId}
                  className="truncate text-base font-extrabold text-[var(--app-text-primary)] sm:text-lg"
                >
                  {title}
                </h3>
                {titleBadge}
              </div>
              {subtitle && (
                <p className="mt-0.5 truncate text-xs text-[var(--app-text-secondary)]">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-4 sm:px-6">
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-[var(--app-divider)] bg-[var(--app-card-bg)] px-5 py-3.5 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
