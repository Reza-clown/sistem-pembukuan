import React from 'react';
import { Sparkles } from 'lucide-react';

/**
 * Brand-aligned assistant mark using PumpkinutFood warm orange accent.
 * Animates gently only while actively thinking/typing, returning to idle (0 CPU) once done.
 */
export default function HelpAssistantAvatar({ size = 'md', isThinking = false }) {
  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 rounded-xl'
      : size === 'lg'
        ? 'h-10 w-10 rounded-2xl'
        : 'h-8 w-8 rounded-xl';

  const iconClass =
    size === 'sm'
      ? 'h-3.5 w-3.5'
      : size === 'lg'
        ? 'h-5 w-5'
        : 'h-4 w-4';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary)] shadow-2xs ${sizeClass} ${
        isThinking ? 'ai-avatar-thinking' : ''
      }`}
    >
      <Sparkles className={iconClass} strokeWidth={2.1} />
    </span>
  );
}
