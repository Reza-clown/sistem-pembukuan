import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import HelpFaqSection from './HelpFaqSection';
import HelpPromptBox from './HelpPromptBox';

function getWelcomeHeading(userRole, lang = 'ID') {
  const isEn = lang === 'EN';
  const normalized = String(userRole || '').trim().toLowerCase();
  if (normalized === 'owner') {
    return isEn
      ? 'Need to check reports or store settings?'
      : 'Mau cek laporan atau atur toko?';
  }
  if (normalized === 'cashier' || normalized === 'kasir') {
    return isEn
      ? 'Need help recording a sale?'
      : 'Ada kendala saat catat transaksi?';
  }
  return isEn ? 'How can I help today?' : 'Butuh bantuan soal apa?';
}

/**
 * Compact welcome state with Assistant prompt, quick topics, and FAQ accordion.
 */
export default function HelpWelcomeScreen({
  userName,
  userRole = '',
  lang = 'ID',
  suggestions = [],
  topics = [],
  inputValue,
  onChangeInput,
  onSubmitPrompt,
  onSelectSuggestion,
  onSelectTopic,
  onNavigateRoute,
  placeholder,
  isGenerating = false,
  onStop,
  inputRef,
}) {
  const isEn = lang === 'EN';
  const firstName =
    String(userName || (isEn ? 'User' : 'Pengguna')).trim() ||
    (isEn ? 'User' : 'Pengguna');
  const headingText = getWelcomeHeading(userRole, lang);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2 pt-4 pb-8 sm:px-4 sm:pt-6 sm:pb-10">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center">
        <div className="ai-welcome-fade-up mb-4 w-full text-center sm:mb-5">
          <p className="mb-1 text-sm font-semibold tracking-tight text-[var(--app-primary-accent)] sm:text-base">
            {isEn ? 'Hello' : 'Halo'}, {firstName}
          </p>
          <h1 className="text-xl font-bold tracking-tight text-[var(--app-text-primary)] sm:text-3xl">
            {headingText}
          </h1>
        </div>

        <div
          className="ai-welcome-fade-up w-full"
          style={{ animationDelay: '40ms' }}
        >
          <HelpPromptBox
            value={inputValue}
            onChange={onChangeInput}
            onSubmit={onSubmitPrompt}
            onStop={onStop}
            topics={topics}
            onSelectTopic={onSelectTopic}
            isGenerating={isGenerating}
            placeholder={placeholder}
            autoFocus
            inputRef={inputRef}
          />
        </div>

        {suggestions.length > 0 && (
          <div
            aria-label={isEn ? 'Quick question suggestions' : 'Saran pertanyaan cepat'}
            className="mt-3.5 grid w-full grid-cols-1 gap-2 sm:mt-4 sm:grid-cols-2"
          >
            {suggestions.slice(0, 4).map((suggestion, index) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onSelectSuggestion(suggestion)}
                style={{ animationDelay: `${80 + index * 40}ms` }}
                className="ai-welcome-fade-up group flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2.5 text-left text-xs font-medium text-[var(--app-text-secondary)] shadow-2xs transition-[transform,border-color,background-color,color] duration-[180ms] ease-out hover:-translate-y-0.5 hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-text-primary)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] sm:py-3 sm:text-[13px]"
              >
                <span className="leading-snug">{suggestion}</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)] transition-[transform,color] duration-[180ms] ease-out group-hover:translate-x-[2px] group-hover:-translate-y-[2px] group-hover:text-[var(--app-primary-accent)]"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        )}

        <HelpFaqSection
          userRole={userRole}
          lang={lang}
          onNavigateRoute={onNavigateRoute}
        />
      </div>
    </div>
  );
}
