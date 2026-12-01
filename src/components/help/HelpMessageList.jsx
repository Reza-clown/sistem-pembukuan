import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { canAccessRoute } from '../../constants/permissions';
import HelpAssistantAvatar from './HelpAssistantAvatar';

function renderInlineBold(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong
          key={idx}
          className="font-semibold text-[var(--app-text-primary)]"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Renders structured assistant text: paragraphs, **bold**, ordered steps, and bullet lists.
 */
function FormattedAssistantText({ text, compact = false }) {
  const lines = String(text || '').split('\n');
  const blocks = [];
  let currentList = null;

  const flushList = () => {
    if (currentList) {
      blocks.push(currentList);
      currentList = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    const orderedMatch = line.match(/^(\d+)\.\s+(.*)$/);
    if (orderedMatch) {
      if (!currentList || currentList.type !== 'ol') {
        flushList();
        currentList = { type: 'ol', items: [] };
      }
      currentList.items.push({
        num: orderedMatch[1],
        content: orderedMatch[2],
      });
      continue;
    }

    const bulletMatch = line.match(/^[-•]\s+(.*)$/);
    if (bulletMatch) {
      if (!currentList || currentList.type !== 'ul') {
        flushList();
        currentList = { type: 'ul', items: [] };
      }
      currentList.items.push(bulletMatch[1]);
      continue;
    }

    flushList();
    blocks.push({ type: 'p', content: line });
  }
  flushList();

  return (
    <div
      className={`space-y-2.5 leading-relaxed text-[var(--app-text-secondary)] ${
        compact ? 'text-[13px]' : 'text-sm sm:text-[15px]'
      }`}
    >
      {blocks.map((block, index) => {
        if (block.type === 'ol') {
          return (
            <ol key={index} className="space-y-1.5 pl-0.5">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--app-primary-light)] text-[11px] font-bold text-[var(--app-primary-accent)] tabular-nums">
                    {item.num}
                  </span>
                  <span className="flex-1 text-[var(--app-text-primary)]/90">
                    {renderInlineBold(item.content)}
                  </span>
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul key={index} className="space-y-1.5 pl-1">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--app-primary)]"
                  />
                  <span className="flex-1 text-[var(--app-text-primary)]/90">
                    {renderInlineBold(item)}
                  </span>
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={index} className="text-[var(--app-text-primary)]/90">
            {renderInlineBold(block.content)}
          </p>
        );
      })}
    </div>
  );
}

function ProcessingIndicator() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2.5 py-1 text-xs font-medium text-[var(--app-text-muted)] sm:text-sm"
    >
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="ai-typing-dot h-1.5 w-1.5 rounded-full bg-[var(--app-primary)]" />
        <span className="ai-typing-dot ai-typing-dot-2 h-1.5 w-1.5 rounded-full bg-[var(--app-primary)]" />
        <span className="ai-typing-dot ai-typing-dot-3 h-1.5 w-1.5 rounded-full bg-[var(--app-primary)]" />
      </span>
      <span>Sedang menyiapkan jawaban...</span>
    </div>
  );
}

function stripMarkdownBold(text) {
  return String(text || '').replace(/\*\*([^*]+)\*\*/g, '$1');
}

export default function HelpMessageList({
  messages = [],
  userRole = 'cashier',
  permissions = null,
  isGenerating = false,
  compact = false,
  onNavigateRoute,
  onSelectFollowUp,
}) {
  const scrollContainerRef = useRef(null);
  const bottomAnchorRef = useRef(null);
  const copyTimerRef = useRef(null);
  const [copiedMessageId, setCopiedMessageId] = useState(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    });
  }, [messages, isGenerating]);

  const handleCopyMessage = async (msg) => {
    const plainText = stripMarkdownBold(msg.text);
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(plainText);
      }
      setCopiedMessageId(msg.id);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedMessageId(null);
      }, 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const lastMessageId = messages[messages.length - 1]?.id;

  return (
    <div
      ref={scrollContainerRef}
      className={`flex-1 min-h-0 overflow-y-auto ${
        compact ? 'px-4 py-4' : 'px-2 py-4 sm:px-4 sm:py-6'
      }`}
    >
      <div
        className={`mx-auto flex w-full flex-col pb-3 ${
          compact ? 'gap-5' : 'max-w-3xl gap-6 pb-4'
        }`}
      >
        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="ai-chat-msg-in flex justify-end">
                <div
                  className={`rounded-2xl rounded-tr-sm border border-[#FAD2B8]/70 bg-[#FFF3EB] px-4 py-2.5 leading-relaxed text-[#1A1816] shadow-2xs dark:border-[#6E381B]/70 dark:bg-[#2B1B13] dark:text-[#F4F4F6] ${
                    compact
                      ? 'max-w-[88%] text-[13px]'
                      : 'max-w-[85%] text-sm sm:max-w-[75%] sm:text-[15px]'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                </div>
              </div>
            );
          }

          const isPending = Boolean(msg.isPending);
          const isStreaming = Boolean(msg.isStreaming);
          const isDone = !isPending && !isStreaming && Boolean(msg.text);
          const canNavigateSuggested =
            isDone &&
            msg.suggestedRoute?.path &&
            canAccessRoute(msg.suggestedRoute.path, userRole, permissions);
          const isLatestAssistant = msg.id === lastMessageId && isDone && !isGenerating;
          const followUps =
            isLatestAssistant && Array.isArray(msg.followUps)
              ? msg.followUps.slice(0, 3)
              : [];
          const isCopied = copiedMessageId === msg.id;

          return (
            <div key={msg.id} className="ai-chat-msg-in flex items-start gap-3 sm:gap-3.5">
              <div className="mt-0.5 shrink-0">
                <HelpAssistantAvatar size="sm" isThinking={isPending || isStreaming} />
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                {isPending ? (
                  <ProcessingIndicator />
                ) : (
                  <div className="space-y-1">
                    <FormattedAssistantText text={msg.text} compact={compact} />
                    {isStreaming && (
                      <span
                        aria-hidden="true"
                        className="inline-block h-4 w-1.5 animate-pulse rounded-xs bg-[var(--app-primary)] align-middle"
                      />
                    )}
                  </div>
                )}

                {isDone && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(msg)}
                      className="btn-press inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      {isCopied ? (
                        <>
                          <Check
                            className="h-3.5 w-3.5 text-[var(--app-success)]"
                            aria-hidden="true"
                          />
                          <span className="text-[var(--app-success-text)]">
                            Tersalin
                          </span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>

                    {canNavigateSuggested && (
                      <button
                        type="button"
                        onClick={() => onNavigateRoute(msg.suggestedRoute.path)}
                        className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-1.5 text-xs font-semibold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-light-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                      >
                        <span>{msg.suggestedRoute.label}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}

                {followUps.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {followUps.map((followUpText) => (
                      <button
                        key={followUpText}
                        type="button"
                        onClick={() => onSelectFollowUp(followUpText)}
                        className="btn-press rounded-full border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-1.5 text-xs font-medium text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                      >
                        {followUpText}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomAnchorRef} className="h-1" />
      </div>
    </div>
  );
}
