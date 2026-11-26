import React from 'react';
import {
  BookOpen,
  HelpCircle,
  Search,
  Ticket,
  X,
} from 'lucide-react';
import { QUICK_SEARCH_SUGGESTIONS } from '../../constants/helpCenterData';

export default function HelpSearchPanel({
  lang = 'ID',
  copy,
  searchQuery,
  setSearchQuery,
  searchInputRef,
  matchedGuides = [],
  matchedFaqs = [],
  matchedTickets = [],
  onOpenGuide,
  onOpenFaq,
  onOpenTicket,
  onCreateTicketFromQuery,
}) {
  const isId = lang === 'ID';
  const suggestions = QUICK_SEARCH_SUGGESTIONS[lang] || QUICK_SEARCH_SUGGESTIONS.ID;
  const trimmed = searchQuery.trim();
  const totalMatches =
    matchedGuides.length + matchedFaqs.length + matchedTickets.length;

  return (
    <section
      aria-label={copy.searchLabel}
      className="surface-card mb-5 rounded-2xl p-4"
    >
      <div className="relative">
        <label htmlFor="help-center-search-input" className="sr-only">
          {copy.searchLabel}
        </label>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-primary-accent)]"
        />
        <input
          ref={searchInputRef}
          id="help-center-search-input"
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder={copy.searchPlaceholder}
          className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-10 pr-12 text-sm font-semibold text-[var(--app-text-primary)] placeholder:font-normal placeholder:text-[var(--app-text-muted)] transition-colors focus:border-[var(--app-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary)]/15"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label={copy.clearSearchBtn}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--app-text-muted)] sm:inline-block"
          >
            /
          </kbd>
        )}
      </div>

      {/* Quick topic chips */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold text-[var(--app-text-muted)]">
          {copy.quickTopicsLabel}
        </span>
        {suggestions.map((topic) => {
          const isSelected =
            trimmed.toLowerCase() === topic.toLowerCase();
          return (
            <button
              key={topic}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSearchQuery(isSelected ? '' : topic)}
              className={`btn-press min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] ${
                isSelected
                  ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                  : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]'
              }`}
            >
              {topic}
            </button>
          );
        })}
      </div>

      {/* Instant grouped search results */}
      {trimmed.length > 0 && (
        <div
          role="region"
          aria-live="polite"
          aria-label={copy.searchResultsTitle}
          className="mt-3.5 border-t border-[var(--app-divider)] pt-3.5"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold text-[var(--app-text-primary)]">
              {copy.searchResultsTitle}
            </h2>
            <span className="text-xs font-semibold text-[var(--app-text-muted)] tabular-nums">
              {totalMatches} {copy.searchMatchesUnit}
            </span>
          </div>

          {totalMatches === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 text-center">
              <p className="text-xs font-bold text-[var(--app-text-primary)]">
                {copy.searchNoMatchTitle}
              </p>
              <p className="mt-1 text-xs text-[var(--app-text-muted)]">
                {copy.searchNoMatchDesc}
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onCreateTicketFromQuery(trimmed)}
                  className="btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
                >
                  <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.createTicketFromSearchBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[38px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                >
                  {copy.clearSearchBtn}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
              {matchedGuides.slice(0, 3).map((guide) => (
                <button
                  key={guide.id}
                  type="button"
                  onClick={() => onOpenGuide(guide)}
                  className="flex min-h-[48px] flex-col items-start justify-between gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--app-primary-accent)]">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? 'Panduan' : 'Guide'}</span>
                  </span>
                  <span className="text-xs font-bold text-[var(--app-text-primary)] line-clamp-2">
                    {isId ? guide.titleId : guide.titleEn}
                  </span>
                </button>
              ))}

              {matchedFaqs.slice(0, 3).map((faq) => (
                <button
                  key={faq.id}
                  type="button"
                  onClick={() => onOpenFaq(faq.id)}
                  className="flex min-h-[48px] flex-col items-start justify-between gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--app-info-text)]">
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>FAQ</span>
                  </span>
                  <span className="text-xs font-bold text-[var(--app-text-primary)] line-clamp-2">
                    {isId ? faq.questionId : faq.questionEn}
                  </span>
                </button>
              ))}

              {matchedTickets.slice(0, 3).map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onOpenTicket(ticket)}
                  className="flex min-h-[48px] flex-col items-start justify-between gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--app-success-text)] tabular-nums">
                    <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{ticket.id}</span>
                  </span>
                  <span className="text-xs font-bold text-[var(--app-text-primary)] line-clamp-2">
                    {ticket.subject}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
