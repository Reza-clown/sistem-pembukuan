import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function InventoryModalShell({
  titleId,
  title,
  subtitle,
  maxWidthClass = 'max-w-2xl',
  zIndexClass = 'z-50',
  disableEscapeClose = false,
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
        className={`anim-modal-in relative z-10 w-full ${maxWidthClass} max-h-[92vh] overflow-y-auto rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6`}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--app-divider)] pb-3.5">
          <div className="min-w-0">
            <h3
              id={titleId}
              className="text-base font-extrabold text-[var(--app-text-primary)] sm:text-lg"
            >
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                {subtitle}
              </p>
            )}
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

        {children}
      </div>
    </div>
  );
}
