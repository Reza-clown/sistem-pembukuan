import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { normalizeRoleKey } from '../../constants/permissions';
import {
  getVisibleFaqCategories,
  getVisibleFaqItems,
} from '../../data/helpFaq';

/**
 * Compact role-aware FAQ accordion displayed below the Assistant prompt & quick topics.
 */
export default function HelpFaqSection({
  userRole = 'cashier',
  lang = 'ID',
  onNavigateRoute,
}) {
  const isEn = lang === 'EN';
  const isOwner = normalizeRoleKey(userRole) === 'owner';

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [openFaqId, setOpenFaqId] = useState(null);

  const visibleCategories = useMemo(
    () => getVisibleFaqCategories(userRole),
    [userRole],
  );

  const activeCategory = useMemo(() => {
    if (!isOwner) return 'pos';
    const exists = visibleCategories.some((cat) => cat.id === selectedCategory);
    return exists ? selectedCategory : 'all';
  }, [isOwner, selectedCategory, visibleCategories]);

  const faqItems = useMemo(
    () => getVisibleFaqItems(userRole, activeCategory),
    [userRole, activeCategory],
  );

  const handleToggleItem = (itemId) => {
    setOpenFaqId((prev) => (prev === itemId ? null : itemId));
  };

  const handleSelectCategory = (categoryId) => {
    setSelectedCategory(categoryId);
    setOpenFaqId((prev) => {
      const nextItems = getVisibleFaqItems(userRole, categoryId);
      return nextItems.some((item) => item.id === prev) ? prev : null;
    });
  };

  if (faqItems.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={isEn ? 'Frequently Asked Questions' : 'Pertanyaan Umum (FAQ)'}
      className="ai-welcome-fade-up mt-6 w-full border-t border-[var(--app-border-soft)] pt-5 sm:mt-7 sm:pt-6"
      style={{ animationDelay: '160ms' }}
    >
      {/* Header + Category Filter Pills */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-sm font-bold tracking-tight text-[var(--app-text-primary)] sm:text-[15px]">
          {isEn ? 'Frequently Asked Questions (FAQ)' : 'Pertanyaan Umum (FAQ)'}
        </h2>

        {isOwner && visibleCategories.length > 0 ? (
          <div
            role="tablist"
            aria-label={isEn ? 'Filter FAQ category' : 'Filter kategori FAQ'}
            className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-1 pb-0.5"
          >
            {visibleCategories.map((category) => {
              const isSelected = activeCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectCategory(category.id)}
                  className={`btn-press shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    isSelected
                      ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                      : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:border-[var(--app-primary-border)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  {isEn ? category.labelEn : category.labelId}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-[var(--app-border-soft)] bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--app-text-secondary)]">
            {isEn ? 'POS & Receipt' : 'Kasir & Struk'}
          </span>
        )}
      </div>

      {/* Accordion Items */}
      <div className="mt-3.5 space-y-2">
        {faqItems.map((item) => {
          const isOpen = openFaqId === item.id;
          const question = isEn ? item.questionEn : item.questionId;
          const steps = isEn ? item.stepsEn : item.stepsId;
          const ctaLabel = isEn ? item.ctaLabelEn : item.ctaLabelId;
          const panelId = `${item.id}-panel`;
          const buttonId = `${item.id}-button`;

          return (
            <div
              key={item.id}
              className={`overflow-hidden rounded-2xl border transition-colors duration-150 ${
                isOpen
                  ? 'border-[var(--app-primary-border)] bg-[var(--app-card-bg)] shadow-2xs'
                  : 'border-[var(--app-border)] bg-[var(--app-card-bg)] hover:border-[var(--app-primary-border)]'
              }`}
            >
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => handleToggleItem(item.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--app-primary-subtle)]/50 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <span className="text-xs font-semibold leading-snug text-[var(--app-text-primary)] sm:text-[13px]">
                  {question}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                    isOpen
                      ? 'rotate-180 text-[var(--app-primary-accent)]'
                      : 'text-[var(--app-text-muted)]'
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className="border-t border-[var(--app-border-soft)] bg-[var(--app-surface-secondary)]/45 px-4 pt-3 pb-3.5"
                >
                  <ol className="space-y-1.5 pl-4 text-xs leading-relaxed text-[var(--app-text-secondary)] list-decimal marker:font-semibold marker:text-[var(--app-primary-accent)]">
                    {steps.map((step, index) => (
                      <li key={index}>{step}</li>
                    ))}
                  </ol>

                  {item.route && onNavigateRoute && (
                    <div className="mt-3 flex justify-start">
                      <button
                        type="button"
                        onClick={() => onNavigateRoute(item.route)}
                        className="inline-flex items-center gap-1 rounded-lg px-1 py-0.5 text-xs font-semibold text-[var(--app-primary-accent)] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                      >
                        <span>{ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Quiet Footer Prompt */}
      <p className="mt-4 text-center text-[11px] leading-relaxed text-[var(--app-text-muted)] sm:text-xs">
        {isEn
          ? "Didn't find your answer? Type your question in the Assistant box above."
          : 'Belum menemukan jawaban? Ketik pertanyaan Anda pada kolom Asisten di atas.'}
      </p>
    </section>
  );
}
