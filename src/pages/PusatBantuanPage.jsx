import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  Compass,
  History,
  LayoutGrid,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import HelpAssistantAvatar from '../components/help/HelpAssistantAvatar';
import HelpMessageList from '../components/help/HelpMessageList';
import HelpPromptBox from '../components/help/HelpPromptBox';
import HelpWelcomeScreen from '../components/help/HelpWelcomeScreen';
import DashboardLayout from '../components/layout/DashboardLayout';
import { DASHBOARD_COPY, INITIAL_TOP_MENUS } from '../constants/dashboardData';
import { useHelpAssistant } from '../hooks/useHelpAssistant';
import { getOutletSettings } from '../services/outletSettingsService';
import { getRecentTransactions } from '../services/transactionService';

const SHORTCUT_ICON_MAP = {
  LayoutGrid,
  Receipt,
  History,
  BarChart3,
  Package,
  Settings,
  ShieldCheck,
};

export default function PusatBantuanPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;

  const {
    userName,
    rawRoleId,
    userRole,
    permissions,
    messages,
    inputValue,
    setInputValue,
    isGenerating,
    sendPrompt,
    stopStreaming,
    resetChat,
    quickPrompts,
    quickTopics,
    menuShortcuts,
    promptPlaceholder,
    registerMainInputRef,
  } = useHelpAssistant();

  const [uiState, setUiState] = useState('ready');
  const [topbarSearch, setTopbarSearch] = useState('');
  const [outletSettings] = useState(() => getOutletSettings());
  const [posTransactions] = useState(() => getRecentTransactions());
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const promptInputRef = useRef(null);
  const shortcutsWrapRef = useRef(null);

  const hasActiveConversation = messages.length > 0;

  // Register main prompt input ref so Topbar trigger can focus it when already on /pusat-bantuan.
  useEffect(() => {
    registerMainInputRef(promptInputRef.current);
    return () => registerMainInputRef(null);
  }, [registerMainInputRef, hasActiveConversation, uiState]);

  // Close "Pintasan Menu" dropdown on outside click or Escape key.
  useEffect(() => {
    if (!shortcutsOpen) return undefined;

    const handleClickOutside = (event) => {
      if (
        shortcutsWrapRef.current &&
        !shortcutsWrapRef.current.contains(event.target)
      ) {
        setShortcutsOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setShortcutsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [shortcutsOpen]);

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'help-center') {
      setUiState('ready');
      return;
    }
    const routeByMenu = {
      dashboard: '/dashboard',
      'pos-entry': '/catat-transaksi',
      transactions: '/riwayat-transaksi',
      inventory: '/menu-inventaris',
      reports: '/laporan-keuangan',
      'outlet-settings': '/pengaturan-gerai',
      'access-control': '/kelola-hak-akses',
    };
    const targetRoute = routeByMenu[menuId];
    if (targetRoute) {
      navigate(targetRoute);
      return;
    }
    navigate('/dashboard', { state: { openSection: menuId } });
  };

  const topbarTransactions = useMemo(
    () =>
      posTransactions.map((trx) => ({
        id: `#${trx.id}`,
        menu: trx.description,
        customer: trx.customerName || trx.paymentLabel,
        cashier: trx.cashierName || outletSettings.owner.name,
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [posTransactions, outletSettings.owner.name],
  );

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="help-center"
      onSelectMenu={handleSidebarNavigation}
      onLogout={() => navigate('/login')}
      searchQuery={topbarSearch}
      setSearchQuery={setTopbarSearch}
      transactions={topbarTransactions}
      menus={INITIAL_TOP_MENUS}
      onInspectTransaction={() => navigate('/riwayat-transaksi')}
      onOpenRecipeModal={() => navigate('/menu-inventaris')}
      uiState={uiState}
      onChangeUiState={setUiState}
      scrollAreaClassName="overflow-y-hidden!"
      disableAutoStagger
    >
      <section
        aria-label="Asisten Pusat Bantuan PumpkinutFood"
        className="-my-6 flex h-[calc(100dvh-71px)] flex-col overflow-hidden sm:-my-7 lg:-my-8"
      >
        {/* Slim Chat Header */}
        <header className="relative z-20 flex shrink-0 items-center justify-between gap-2 border-b border-[var(--app-border-soft)] py-3 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <HelpAssistantAvatar size="sm" />
            <h1 className="truncate text-sm font-bold tracking-tight text-[var(--app-text-primary)] sm:text-[15px]">
              Asisten PumpkinutFood
            </h1>
            <span className="hidden shrink-0 items-center rounded-full border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--app-primary-accent)] sm:inline-flex">
              Panduan Toko
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {hasActiveConversation && (
              <button
                type="button"
                onClick={() => resetChat(promptInputRef)}
                className="btn-press inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text-secondary)] shadow-2xs transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Obrolan Baru</span>
              </button>
            )}

            {/* "Pintasan Menu" RBAC Dropdown */}
            {menuShortcuts.length > 0 && (
              <div ref={shortcutsWrapRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShortcutsOpen((prev) => !prev)}
                  aria-expanded={shortcutsOpen}
                  aria-haspopup="menu"
                  className={`btn-press inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    shortcutsOpen
                      ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                      : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)]'
                  }`}
                >
                  <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Pintasan Menu</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                      shortcutsOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {shortcutsOpen && (
                  <div
                    role="menu"
                    aria-label="Pintasan Menu Aplikasi"
                    className="ai-popover-in absolute right-0 top-[calc(100%+8px)] z-30 w-[264px] rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-[var(--app-shadow-popover)]"
                  >
                    <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
                      Lompat ke Halaman
                    </p>
                    <div className="space-y-0.5">
                      {menuShortcuts.map((item) => {
                        const IconComp =
                          SHORTCUT_ICON_MAP[item.icon] || Compass;
                        return (
                          <button
                            key={item.menuId}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setShortcutsOpen(false);
                              navigate(item.route);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--app-surface-secondary)] text-[var(--app-primary-accent)]">
                              <IconComp className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[var(--app-text-primary)]">
                                {item.label}
                              </p>
                              <p className="truncate text-[10px] text-[var(--app-text-muted)]">
                                {item.desc}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Main Chat Body */}
        {uiState === 'error' ? (
          <div className="flex flex-1 min-h-0 items-center justify-center px-4">
            <div className="max-w-sm rounded-3xl border border-[var(--app-danger-border)] bg-[var(--app-card-bg)] p-6 text-center shadow-xs">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-sm font-bold text-[var(--app-text-primary)]">
                Gagal memuat ruang obrolan
              </h2>
              <p className="mt-1 text-xs text-[var(--app-text-muted)]">
                Silakan muat ulang halaman Pusat Bantuan untuk melanjutkan percakapan.
              </p>
              <button
                type="button"
                onClick={() => setUiState('ready')}
                className="btn-press mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--app-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Coba Lagi</span>
              </button>
            </div>
          </div>
        ) : uiState === 'loading' ? (
          <div className="flex flex-1 min-h-0 items-center justify-center px-4">
            <div className="w-full max-w-xl space-y-4">
              <div className="mx-auto h-5 w-32 animate-pulse rounded-full bg-[var(--app-surface-secondary)]" />
              <div className="mx-auto h-9 w-80 max-w-full animate-pulse rounded-2xl bg-[var(--app-surface-secondary)]" />
              <div className="h-24 w-full animate-pulse rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)]" />
            </div>
          </div>
        ) : !hasActiveConversation || uiState === 'empty' ? (
          <HelpWelcomeScreen
            userName={userName}
            userRole={rawRoleId}
            suggestions={quickPrompts}
            topics={quickTopics}
            inputValue={inputValue}
            onChangeInput={setInputValue}
            onSubmitPrompt={() => sendPrompt()}
            onSelectSuggestion={(suggestion) => sendPrompt(suggestion)}
            onSelectTopic={(topicPrompt) => sendPrompt(topicPrompt)}
            placeholder={promptPlaceholder}
            isGenerating={isGenerating}
            onStop={stopStreaming}
            inputRef={promptInputRef}
          />
        ) : (
          <>
            <HelpMessageList
              messages={messages}
              userRole={userRole}
              permissions={permissions}
              isGenerating={isGenerating}
              onNavigateRoute={(routePath) => navigate(routePath)}
              onSelectFollowUp={(followUp) => sendPrompt(followUp)}
            />

            {/* Sticky / Bottom Dock Prompt Input */}
            <div className="shrink-0 pt-2 pb-3 sm:pb-4">
              <div className="mx-auto w-full max-w-3xl">
                <HelpPromptBox
                  value={inputValue}
                  onChange={setInputValue}
                  onSubmit={() => sendPrompt()}
                  onStop={stopStreaming}
                  topics={quickTopics}
                  onSelectTopic={(topicPrompt) => sendPrompt(topicPrompt)}
                  isGenerating={isGenerating}
                  placeholder={promptPlaceholder}
                  inputRef={promptInputRef}
                />
                <p className="mt-2 text-center text-[11px] text-[var(--app-text-muted)]">
                  Jawaban asisten disesuaikan dengan panduan operasional PumpkinutFood.
                </p>
              </div>
            </div>
          </>
        )}
      </section>
    </DashboardLayout>
  );
}
