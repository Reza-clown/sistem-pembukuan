import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import HelpPromptBox from './HelpPromptBox';

function getWelcomeHeading(userRole) {
  const normalized = String(userRole || '').trim().toLowerCase();
  if (normalized === 'owner') {
    return 'Mau cek laporan atau atur toko?';
  }
  if (normalized === 'cashier' || normalized === 'kasir') {
    return 'Ada kendala saat catat transaksi?';
  }
  return 'Butuh bantuan soal apa?';
}

/**
 * Centered welcome / empty state tailored by user name & role.
 */
export default function HelpWelcomeScreen({
  userName,
  userRole = '',
  suggestions = [],
  topics = [],
  inputValue,
  onChangeInput,
  onSubmitPrompt,
  onSelectSuggestion,
  onSelectTopic,
  placeholder,
  isGenerating = false,
  onStop,
  inputRef,
}) {
  const firstName = String(userName || 'Pengguna').trim() || 'Pengguna';
  const headingText = getWelcomeHeading(userRole);

  return (
    <div className="flex flex-1 min-h-0 items-center justify-center overflow-y-auto px-2 py-6 sm:px-4">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center">
        <div className="ai-welcome-fade-up mb-7 w-full text-center sm:mb-8">
          <p className="mb-2 text-base font-semibold tracking-tight text-[var(--app-primary-accent)] sm:text-lg">
            Halo, {firstName}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--app-text-primary)] sm:text-4xl">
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
            aria-label="Saran pertanyaan cepat"
            className="mt-4 grid w-full grid-cols-1 gap-2 sm:mt-5 sm:grid-cols-2"
          >
            {suggestions.slice(0, 4).map((suggestion, index) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onSelectSuggestion(suggestion)}
                style={{ animationDelay: `${80 + index * 40}ms` }}
                className="ai-welcome-fade-up group flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-3 text-left text-xs font-medium text-[var(--app-text-secondary)] shadow-2xs transition-[transform,border-color,background-color,color] duration-[180ms] ease-out hover:-translate-y-0.5 hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-text-primary)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] sm:text-[13px]"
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
      </div>
    </div>
  );
}
