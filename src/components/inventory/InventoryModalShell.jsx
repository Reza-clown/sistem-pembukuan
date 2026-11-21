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
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${maxWidthClass} max-h-[92vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#151B28] sm:p-6`}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h3
              id={titleId}
              className="text-base font-extrabold text-slate-900 dark:text-white sm:text-lg"
            >
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
