import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, MoreHorizontal } from 'lucide-react';
import { ProductThumbnail } from './CulinaryIcons';

export default function TopSellingMenu({
  lang,
  copy,
  menus,
  onOpenRecipeModal,
}) {
  const [sortMode, setSortMode] = useState('default');
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const sortedMenus = useMemo(() => {
    const list = [...menus];
    if (sortMode === 'sold') {
      return list.sort((a, b) => b.soldCount - a.soldCount);
    }
    if (sortMode === 'margin') {
      return list.sort((a, b) => b.price - b.hpp - (a.price - a.hpp));
    }
    return list.sort((a, b) => a.rank - b.rank);
  }, [menus, sortMode]);

  return (
    <section
      aria-labelledby="top-selling-heading"
      className="flex h-full flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors sm:p-6"
    >
      <div>
        {/* Card Header */}
        <div className="mb-5 flex items-center justify-between gap-2">
          <h2
            id="top-selling-heading"
            className="text-base font-bold text-[var(--app-text-primary)] sm:text-lg"
          >
            {copy.topSellingTitle}
          </h2>

          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label={
                lang === 'ID' ? 'Opsi urutan menu' : 'Menu sorting options'
              }
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-[calc(100%+4px)] z-30 w-48 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
              >
                {[
                  {
                    id: 'default',
                    label:
                      lang === 'ID' ? 'Urutan Bawaan (#1-#3)' : 'Default Rank',
                  },
                  { id: 'sold', label: copy.sortByPopular },
                  { id: 'margin', label: copy.sortByMargin },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSortMode(opt.id);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full min-h-[36px] items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      sortMode === opt.id
                        ? 'bg-[var(--app-primary-light)] font-semibold text-[var(--app-primary-accent)]'
                        : 'text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {sortMode === opt.id && (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Product List */}
        <ul className="space-y-3">
          {sortedMenus.map((item) => {
            const unitLabel = lang === 'ID' ? item.unitId : item.unitEn;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onOpenRecipeModal(item)}
                  className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--app-divider)] bg-[var(--app-surface-secondary)]/60 p-2.5 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative">
                      <ProductThumbnail
                        iconKey={item.iconKey}
                        product={item.catalogProduct || item}
                        size="md"
                      />
                      <span
                        aria-label={`Rank ${item.rank}`}
                        className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--app-card-bg)] bg-[var(--app-primary)] text-[10px] font-bold text-white shadow-2xs"
                      >
                        {item.rank}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--app-text-primary)] transition-colors group-hover:text-[var(--app-primary-accent)]">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-[var(--app-text-muted)]">
                        ID: {item.sku}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`shrink-0 rounded-xl px-3 py-1.5 text-right tabular-nums ${
                      item.highlightOrange
                        ? 'bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                        : 'bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)]'
                    }`}
                  >
                    <p className="text-xs font-extrabold leading-tight">
                      {item.soldDisplay}
                    </p>
                    <p className="text-[11px] font-semibold opacity-85">
                      {unitLabel}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Footer */}
      <div className="mt-5 flex items-center justify-between border-t border-[var(--app-divider)] pt-4">
        <span className="text-xs font-medium text-[var(--app-text-secondary)]">
          {copy.topSellingTotalLabel}
        </span>

        <button
          type="button"
          onClick={() => onOpenRecipeModal(sortedMenus[0] || null)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-light)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <span>{copy.manageRecipesBtn}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
