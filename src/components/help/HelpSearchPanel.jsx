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
      className="mb-6 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28] sm:p-5"
    >
      <div className="relative">
        <label htmlFor="help-center-search-input" className="sr-only">
          {copy.searchLabel}
        </label>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        />
        <input
          ref={searchInputRef}
          id="help-center-search-input"
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder={copy.searchPlaceholder}
          className="h-12 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-11 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#C24615] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-orange-400 dark:focus:bg-slate-900"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label={copy.clearSearchBtn}
            className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Quick topic filter chips */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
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
              className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] ${
                isSelected
                  ? 'border-[#C24615] bg-orange-50 text-[#C24615] dark:border-orange-400 dark:bg-orange-950/50 dark:text-orange-300'
                  : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-200 dark:hover:bg-slate-800'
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
          className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold tracking-wide text-slate-800 dark:text-slate-100">
              {copy.searchResultsTitle}
            </h2>
            <span className="text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
              {totalMatches} {copy.searchMatchesUnit}
            </span>
          </div>

          {totalMatches === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-4 text-center dark:border-slate-700 dark:bg-[#0F1420]">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {copy.searchNoMatchTitle}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {copy.searchNoMatchDesc}
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onCreateTicketFromQuery(trimmed)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615]"
                >
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.createTicketFromSearchBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
                  className="flex min-h-[48px] flex-col items-start justify-between gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-left transition-colors hover:border-[#C24615]/60 hover:bg-orange-50/40 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-[#0F1420] dark:hover:border-orange-500/60 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#C24615] dark:text-orange-300">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? 'Panduan' : 'Guide'}</span>
                  </span>
                  <span className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                    {isId ? guide.titleId : guide.titleEn}
                  </span>
                </button>
              ))}

              {matchedFaqs.slice(0, 3).map((faq) => (
                <button
                  key={faq.id}
                  type="button"
                  onClick={() => onOpenFaq(faq.id)}
                  className="flex min-h-[48px] flex-col items-start justify-between gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-left transition-colors hover:border-[#C24615]/60 hover:bg-orange-50/40 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-[#0F1420] dark:hover:border-orange-500/60 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-700 dark:text-sky-300">
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>FAQ</span>
                  </span>
                  <span className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                    {isId ? faq.questionId : faq.questionEn}
                  </span>
                </button>
              ))}

              {matchedTickets.slice(0, 3).map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onOpenTicket(ticket)}
                  className="flex min-h-[48px] flex-col items-start justify-between gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-left transition-colors hover:border-[#C24615]/60 hover:bg-orange-50/40 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-[#0F1420] dark:hover:border-orange-500/60 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{ticket.id}</span>
                  </span>
                  <span className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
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
