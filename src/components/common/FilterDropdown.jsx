import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function FilterDropdown({
  value,
  onChange,
  options = [],
  icon: Icon = null,
  ariaLabel = '',
  buttonId,
  lang = 'ID',
  align = 'left',
  className = '',
  compact = false,
}) {
  const isId = lang === 'ID';
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const activeOpt =
    options.find((opt) => opt.id === value) || options[0] || { label: '' };
  const activeLabel =
    activeOpt.label || (isId ? activeOpt.labelId : activeOpt.labelEn) || '';

  const alignClass =
    align === 'right' ? 'left-0 sm:left-auto sm:right-0' : 'left-0';
  const heightClass = compact ? 'h-10 min-h-[40px]' : 'h-11 min-h-[44px]';

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        id={buttonId}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || activeLabel}
        className={`btn-press inline-flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3.5 text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${heightClass}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {Icon && (
            <Icon
              className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
              aria-hidden="true"
            />
          )}
          <span className="truncate">{activeLabel}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel || activeLabel}
          className={`anim-pop-in absolute top-[calc(100%+6px)] z-40 max-h-56 min-w-[164px] w-full overflow-y-auto rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1 shadow-xl ${alignClass}`}
        >
          {options.map((opt) => {
            const label = opt.label || (isId ? opt.labelId : opt.labelEn);
            const isSelected = opt.id === value;
            return (
              <li key={opt.id} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                  className={`flex min-h-[32px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                      : 'text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]'
                  }`}
                >
                  <span className="truncate">{label}</span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
