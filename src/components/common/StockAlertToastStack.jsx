import React from 'react';
import {
  AlertTriangle,
  BellRing,
  ChevronRight,
  PackagePlus,
  PackageX,
  X,
} from 'lucide-react';

/**
 * Floating realtime toast stack mounted once at root level.
 * Position: top-center on mobile, bottom-right on desktop.
 * Supports smooth enter/exit animations and timer pause on hover/focus.
 */
export default function StockAlertToastStack({
  toasts = [],
  lang = 'ID',
  onDismiss,
  onPauseTimer,
  onResumeTimer,
  onRestock,
  onOpenNotification,
}) {
  if (!Array.isArray(toasts) || toasts.length === 0) return null;
  const isId = lang !== 'EN';

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="no-print pointer-events-none fixed left-1/2 top-3 z-[60] flex w-[calc(100vw-24px)] max-w-sm -translate-x-1/2 flex-col gap-2.5 sm:bottom-5 sm:left-auto sm:right-5 sm:top-auto sm:w-[365px] sm:translate-x-0"
    >
      {toasts.map((toast) => {
        const animClass = toast.isClosing
          ? 'app-stock-toast-exit pointer-events-none'
          : 'app-stock-toast-enter pointer-events-auto';

        if (toast.kind === 'stock') {
          const isEmpty = toast.severity === 'empty';
          return (
            <div
              key={toast.id}
              role="status"
              onMouseEnter={() => onPauseTimer?.(toast.id)}
              onMouseLeave={() => onResumeTimer?.(toast.id)}
              onFocus={() => onPauseTimer?.(toast.id)}
              onBlur={() => onResumeTimer?.(toast.id)}
              className={`${animClass} overflow-hidden rounded-2xl border bg-[var(--app-surface-elevated)] p-3.5 shadow-xl transition-colors ${
                isEmpty
                  ? 'border-[var(--app-danger-border)]'
                  : 'border-[var(--app-primary-border)]'
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                    isEmpty
                      ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                      : 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                  }`}
                >
                  {isEmpty ? (
                    <PackageX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                        isEmpty
                          ? 'bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                          : 'bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                      }`}
                    >
                      {toast.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDismiss?.(toast.id)}
                      aria-label={isId ? 'Tutup peringatan stok' : 'Dismiss stock alert'}
                      className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <p className="mt-1.5 text-xs leading-snug text-[var(--app-text-primary)]">
                    <span className="font-extrabold">{toast.productName}</span>
                    {toast.detailText ? (
                      <span className="font-medium text-[var(--app-text-secondary)]">
                        {' '}
                        • {toast.detailText}
                      </span>
                    ) : null}
                  </p>

                  <div className="mt-2.5 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => onRestock?.(toast)}
                      className={`btn-press inline-flex min-h-[32px] items-center gap-1.5 rounded-xl px-3 py-1 text-[11px] font-bold text-white shadow-2xs transition-colors ${
                        isEmpty
                          ? 'bg-[var(--app-danger-solid)] hover:bg-[var(--app-danger-solid-hover)]'
                          : 'bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)]'
                      }`}
                    >
                      <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Restok' : 'Restock'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // Standard store notification toast
        return (
          <div
            key={toast.id}
            onMouseEnter={() => onPauseTimer?.(toast.id)}
            onMouseLeave={() => onResumeTimer?.(toast.id)}
            onFocus={() => onPauseTimer?.(toast.id)}
            onBlur={() => onResumeTimer?.(toast.id)}
            className={`${animClass} overflow-hidden rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-surface-elevated)] p-3.5 shadow-xl`}
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
                <BellRing className="h-4 w-4" aria-hidden="true" />
              </span>

              <button
                type="button"
                onClick={() => onOpenNotification?.(toast)}
                className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                  {toast.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                  {toast.message}
                </p>
                <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[var(--app-primary-accent)]">
                  <span>
                    {toast.targetRoute
                      ? isId
                        ? 'Buka halaman terkait'
                        : 'Open page'
                      : isId
                        ? 'Tandai dibaca'
                        : 'Mark as read'}
                  </span>
                  <ChevronRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => onDismiss?.(toast.id)}
                aria-label={isId ? 'Tutup notifikasi' : 'Dismiss notification'}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
