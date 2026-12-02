import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight, Square, Zap } from 'lucide-react';

const MAX_TEXTAREA_HEIGHT_PX = 128; // ~5 lines

/**
 * Capsule prompt input with auto-resizing textarea (max 5 rows),
 * "Topik Cepat" popover (via button or "/" on empty input), and Send / Stop toggle.
 */
export default function HelpPromptBox({
  value,
  onChange,
  onSubmit,
  onStop,
  topics = [],
  onSelectTopic = null,
  isGenerating = false,
  placeholder = 'Tanya soal transaksi, stok, laporan, atau pengaturan toko...',
  compact = false,
  autoFocus = false,
  inputRef: externalRef = null,
}) {
  const internalRef = useRef(null);
  const textareaRef = externalRef || internalRef;
  const containerRef = useRef(null);

  const [topicsOpen, setTopicsOpen] = useState(false);
  const openedBySlashRef = useRef(false);

  const syncTextareaHeight = (el) => {
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT_PX);
    el.style.height = `${Math.max(nextHeight, 26)}px`;
    el.style.overflowY =
      el.scrollHeight > MAX_TEXTAREA_HEIGHT_PX ? 'auto' : 'hidden';
  };

  useEffect(() => {
    syncTextareaHeight(textareaRef.current);
  }, [value, textareaRef]);

  useEffect(() => {
    if (autoFocus) {
      textareaRef.current?.focus();
    }
  }, [autoFocus, textareaRef]);

  // Close "Topik Cepat" popover on outside click or Escape key.
  useEffect(() => {
    if (!topicsOpen) return undefined;

    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        openedBySlashRef.current = false;
        setTopicsOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        openedBySlashRef.current = false;
        setTopicsOpen(false);
        textareaRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape, true);
    };
  }, [topicsOpen, textareaRef]);

  const hasText = String(value || '').trim().length > 0;
  const hasTopics = Array.isArray(topics) && topics.length > 0;

  const handleTextareaChange = (event) => {
    const nextVal = event.target.value;
    const prevVal = String(value || '');

    if (hasTopics && prevVal === '' && nextVal === '/') {
      openedBySlashRef.current = true;
      setTopicsOpen(true);
    } else if (
      topicsOpen &&
      openedBySlashRef.current &&
      nextVal !== '/' &&
      !nextVal.startsWith('/')
    ) {
      openedBySlashRef.current = false;
      setTopicsOpen(false);
    } else if (topicsOpen && openedBySlashRef.current && nextVal === '') {
      openedBySlashRef.current = false;
      setTopicsOpen(false);
    }

    onChange(nextVal);
  };

  const handlePickTopic = (topic) => {
    openedBySlashRef.current = false;
    setTopicsOpen(false);
    onChange('');
    if (onSelectTopic) {
      onSelectTopic(topic.prompt);
    } else {
      onSubmit?.(topic.prompt);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!isGenerating && hasText) {
        openedBySlashRef.current = false;
        setTopicsOpen(false);
        onSubmit();
      }
    }
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    if (isGenerating) {
      onStop?.();
      return;
    }
    if (hasText) {
      openedBySlashRef.current = false;
      setTopicsOpen(false);
      onSubmit();
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {/* "Topik Cepat" Popover above input */}
      {topicsOpen && hasTopics && (
        <div
          role="dialog"
          aria-label="Topik Cepat"
          className="ai-popover-in absolute bottom-[calc(100%+10px)] left-0 z-40 w-full max-w-[440px] rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-2 shadow-[var(--app-shadow-popover)]"
        >
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-primary-accent)]">
              Topik Cepat
            </span>
            <span className="text-[10px] font-medium text-[var(--app-text-muted)]">
              Pilih untuk langsung tanya
            </span>
          </div>

          <div className="mt-0.5 space-y-1">
            {topics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => handlePickTopic(topic)}
                className="btn-press group flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--app-text-primary)] group-hover:text-[var(--app-primary-accent)]">
                    {topic.title}
                  </p>
                  <p className="truncate text-[11px] text-[var(--app-text-muted)]">
                    {topic.subtitle}
                  </p>
                </div>
                <ArrowUpRight
                  className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--app-primary-accent)]"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        onSubmit={handleFormSubmit}
        className={`w-full rounded-3xl border border-stone-200 bg-white shadow-[0_4px_20px_-4px_rgba(24,20,16,0.06)] transition-colors duration-200 focus-within:border-[#F25C10]/60 focus-within:ring-2 focus-within:ring-[#F25C10]/15 dark:border-[var(--app-border)] dark:bg-[var(--app-card-bg)] dark:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.45)] dark:focus-within:border-[#FB8C44]/60 dark:focus-within:ring-[#FB8C44]/20 ${
          compact ? 'px-3.5 pt-3 pb-2' : 'px-4 pt-3.5 pb-2.5'
        }`}
      >
        <label
          htmlFor={compact ? 'help-ai-drawer-input' : 'help-ai-prompt-input'}
          className="sr-only"
        >
          {placeholder}
        </label>

        <textarea
          ref={textareaRef}
          id={compact ? 'help-ai-drawer-input' : 'help-ai-prompt-input'}
          rows={1}
          value={value}
          onChange={handleTextareaChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`block w-full resize-none bg-transparent leading-6 text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none ${
            compact ? 'text-sm' : 'text-sm sm:text-[15px]'
          }`}
        />

        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {hasTopics && (
              <button
                type="button"
                onClick={() => {
                  openedBySlashRef.current = false;
                  setTopicsOpen((prev) => !prev);
                }}
                aria-expanded={topicsOpen}
                aria-haspopup="dialog"
                title="Buka Topik Cepat (atau ketik /)"
                className={`btn-press inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                  topicsOpen
                    ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                    : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70 text-[var(--app-text-secondary)] hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)]'
                }`}
              >
                <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{compact ? 'Topik' : 'Topik Cepat'}</span>
              </button>
            )}

            <span
              className={`select-none truncate text-[11px] font-medium text-[var(--app-text-muted)] ${
                compact ? 'hidden sm:inline' : 'hidden sm:inline'
              }`}
            >
              Enter untuk kirim
            </span>
          </div>

          {isGenerating ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Hentikan jawaban"
              title="Hentikan"
              className="btn-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--app-primary)] text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!hasText}
              aria-label="Kirim pertanyaan"
              title="Kirim"
              className={`btn-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] ${
                hasText
                  ? 'bg-[var(--app-primary)] text-white shadow-xs hover:bg-[var(--app-primary-hover)]'
                  : 'bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)] opacity-70'
              }`}
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
