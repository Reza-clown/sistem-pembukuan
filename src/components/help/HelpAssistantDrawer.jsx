import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Maximize2, Plus, X } from 'lucide-react';
import { getDrawerContextualSuggestions } from '../../constants/helpQuickActions';
import { useAuth } from '../../context/authStore';
import { useHelpAssistant } from '../../hooks/useHelpAssistant';
import HelpAssistantAvatar from './HelpAssistantAvatar';
import HelpMessageList from './HelpMessageList';
import HelpPromptBox from './HelpPromptBox';

/**
 * Global slide-over Help Assistant drawer accessible from the Topbar
 * without disturbing form state or filters on the active page.
 */
export default function HelpAssistantDrawer() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const {
    userName,
    userRole,
    permissions,
    messages,
    inputValue,
    setInputValue,
    isGenerating,
    isDrawerOpen,
    closeDrawer,
    sendPrompt,
    stopStreaming,
    resetChat,
    quickTopics,
    promptPlaceholder,
  } = useHelpAssistant();

  const rootRef = useRef(null);
  const lastTriggerRef = useRef(null);
  const drawerInputRef = useRef(null);
  const panelRef = useRef(null);

  const contextualSuggestions = useMemo(
    () => getDrawerContextualSuggestions(location.pathname, userRole),
    [location.pathname, userRole],
  );

  const releaseFocusAndClose = useCallback(() => {
    if (
      typeof document !== 'undefined' &&
      rootRef.current &&
      document.activeElement instanceof HTMLElement &&
      rootRef.current.contains(document.activeElement)
    ) {
      document.activeElement.blur();
    }
    const trigger = lastTriggerRef.current;
    closeDrawer();
    if (
      trigger &&
      typeof trigger.focus === 'function' &&
      typeof document !== 'undefined' &&
      document.contains(trigger)
    ) {
      window.requestAnimationFrame(() => trigger.focus());
    }
  }, [closeDrawer]);

  // Move focus outside drawer before aria-hidden/inert takes effect when closing.
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    const activeEl = document.activeElement;
    if (isDrawerOpen) {
      if (activeEl instanceof HTMLElement && !rootRef.current?.contains(activeEl)) {
        lastTriggerRef.current = activeEl;
      }
      return;
    }
    if (
      rootRef.current &&
      activeEl instanceof HTMLElement &&
      rootRef.current.contains(activeEl)
    ) {
      activeEl.blur();
      const trigger = lastTriggerRef.current;
      if (trigger && typeof trigger.focus === 'function' && document.contains(trigger)) {
        trigger.focus();
      }
    }
  }, [isDrawerOpen]);

  // Close drawer on Escape key.
  useEffect(() => {
    if (!isDrawerOpen) return undefined;

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        releaseFocusAndClose();
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isDrawerOpen, releaseFocusAndClose]);

  // Focus drawer input shortly after opening.
  useEffect(() => {
    if (!isDrawerOpen) return undefined;
    const timer = window.setTimeout(() => {
      drawerInputRef.current?.focus();
    }, 160);
    return () => window.clearTimeout(timer);
  }, [isDrawerOpen]);

  // Apply will-change: transform strictly during drawer slide transition.
  const handlePanelTransitionStart = (event) => {
    if (event.target === panelRef.current && event.propertyName === 'transform') {
      panelRef.current.style.willChange = 'transform';
    }
  };

  const handlePanelTransitionEnd = (event) => {
    if (event.target === panelRef.current && event.propertyName === 'transform') {
      panelRef.current.style.willChange = 'auto';
    }
  };

  if (!isAuthenticated) {
    return null;
  }

  const firstName = String(userName || 'Pengguna').trim() || 'Pengguna';
  const hasMessages = messages.length > 0;

  const handleOpenFullPage = () => {
    releaseFocusAndClose();
    navigate('/pusat-bantuan');
  };

  const handleNavigateSuggestedRoute = (routePath) => {
    releaseFocusAndClose();
    navigate(routePath);
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal={isDrawerOpen ? 'true' : undefined}
      aria-hidden={!isDrawerOpen ? true : undefined}
      aria-label="Asisten PumpkinutFood"
      inert={!isDrawerOpen}
      className={`ai-drawer-root fixed inset-0 z-50 flex justify-end ${
        isDrawerOpen ? 'is-open' : ''
      }`}
    >
      {/* Pure-opacity Backdrop Overlay */}
      <div
        aria-hidden="true"
        onClick={releaseFocusAndClose}
        className="ai-drawer-backdrop fixed inset-0 bg-[var(--app-overlay-bg)]"
      />

      {/* Slide-Over Panel */}
      <aside
        ref={panelRef}
        onTransitionStart={handlePanelTransitionStart}
        onTransitionEnd={handlePanelTransitionEnd}
        className="ai-drawer-panel relative z-10 flex h-full w-full flex-col border-l border-[var(--app-border)] bg-[var(--app-page-bg)] shadow-2xl sm:w-[420px]"
      >
        {/* Drawer Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--app-border)] bg-[var(--app-topbar-bg)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <HelpAssistantAvatar size="sm" />
            <div className="flex min-w-0 flex-col">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-sm font-bold tracking-tight text-[var(--app-text-primary)]">
                  Asisten PumpkinutFood
                </h2>
              </div>
              <span className="mt-0.5 inline-flex w-fit items-center rounded-full border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-2 py-0.5 text-[10px] font-semibold leading-none text-[var(--app-primary-accent)]">
                Panduan Toko
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {hasMessages && (
              <button
                type="button"
                onClick={() => resetChat(drawerInputRef)}
                title="Obrolan Baru"
                aria-label="Obrolan Baru"
                className="btn-press inline-flex h-8 items-center gap-1 rounded-full border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 text-[11px] font-semibold text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Baru</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenFullPage}
              title="Buka Layar Penuh"
              aria-label="Buka Layar Penuh"
              className="btn-press flex h-8 w-8 items-center justify-center rounded-xl text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={releaseFocusAndClose}
              title="Tutup"
              aria-label="Tutup Asisten PumpkinutFood"
              className="btn-press flex h-8 w-8 items-center justify-center rounded-xl text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Drawer Chat Area */}
        {!hasMessages ? (
          <div className="flex flex-1 min-h-0 flex-col justify-center overflow-y-auto px-4 py-6">
            <div className="mb-5">
              <p className="text-xs font-semibold text-[var(--app-primary-accent)]">
                Halo, {firstName}
              </p>
              <h3 className="mt-1 text-lg font-bold tracking-tight text-[var(--app-text-primary)]">
                Ada yang ingin ditanyakan?
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--app-text-muted)]">
                Pilih panduan cepat yang sesuai dengan halaman yang sedang Anda buka atau ketik pertanyaan langsung di bawah.
              </p>
            </div>

            <div className="space-y-2" aria-label="Saran cepat sesuai halaman">
              {contextualSuggestions.slice(0, 3).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => sendPrompt(suggestion)}
                  className="group flex w-full items-center justify-between gap-2.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2.5 text-left text-xs font-medium text-[var(--app-text-secondary)] shadow-2xs transition-[transform,border-color,background-color,color] duration-[180ms] ease-out hover:-translate-y-0.5 hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-text-primary)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  <span className="leading-snug">{suggestion}</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)] transition-[transform,color] duration-[180ms] ease-out group-hover:translate-x-[2px] group-hover:-translate-y-[2px] group-hover:text-[var(--app-primary-accent)]"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <HelpMessageList
            messages={messages}
            userRole={userRole}
            permissions={permissions}
            isGenerating={isGenerating}
            compact
            onNavigateRoute={handleNavigateSuggestedRoute}
            onSelectFollowUp={(followUp) => sendPrompt(followUp)}
          />
        )}

        {/* Drawer Bottom Dock Input */}
        <div className="shrink-0 border-t border-[var(--app-border-soft)] bg-[var(--app-page-bg)] px-3.5 pt-2.5 pb-3">
          <HelpPromptBox
            value={inputValue}
            onChange={setInputValue}
            onSubmit={() => sendPrompt()}
            onStop={stopStreaming}
            topics={quickTopics}
            onSelectTopic={(topicPrompt) => sendPrompt(topicPrompt)}
            isGenerating={isGenerating}
            placeholder={promptPlaceholder}
            compact
            inputRef={drawerInputRef}
          />
        </div>
      </aside>
    </div>
  );
}
