import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import HelpAssistantAvatar from '../components/help/HelpAssistantAvatar';
import HelpMessageList from '../components/help/HelpMessageList';
import HelpPromptBox from '../components/help/HelpPromptBox';
import HelpWelcomeScreen from '../components/help/HelpWelcomeScreen';
import DashboardLayout from '../components/layout/DashboardLayout';
import { DASHBOARD_COPY, INITIAL_TOP_MENUS } from '../constants/dashboardData';
import { useHelpAssistant } from '../hooks/useHelpAssistant';
import { getOutletSettings } from '../services/outletSettingsService';
import { getRecentTransactions } from '../services/transactionService';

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
    promptPlaceholder,
    registerMainInputRef,
  } = useHelpAssistant();

  const [topbarSearch, setTopbarSearch] = useState('');
  const [outletSettings] = useState(() => getOutletSettings());
  const [posTransactions] = useState(() => getRecentTransactions());

  const promptInputRef = useRef(null);

  const hasActiveConversation = messages.length > 0;

  // Register main prompt input ref so Topbar trigger can focus it when already on /pusat-bantuan.
  useEffect(() => {
    registerMainInputRef(promptInputRef.current);
    return () => registerMainInputRef(null);
  }, [registerMainInputRef, hasActiveConversation]);

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'help-center') {
      return;
    }
    const routeByMenu = {
      dashboard: '/dashboard',
      'pos-entry': '/catat-transaksi',
      transactions: '/riwayat-transaksi',
      customers: '/pelanggan',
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
              {lang === 'EN' ? 'PumpkinutFood Assistant' : 'Asisten PumpkinutFood'}
            </h1>
          </div>

          {hasActiveConversation && (
            <button
              type="button"
              onClick={() => resetChat(promptInputRef)}
              className="btn-press inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text-secondary)] shadow-2xs transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'EN' ? 'Back to FAQ' : 'Kembali ke FAQ'}</span>
            </button>
          )}
        </header>

        {/* Main Chat Body */}
        {!hasActiveConversation ? (
          <HelpWelcomeScreen
            userName={userName}
            userRole={rawRoleId || userRole}
            lang={lang}
            suggestions={quickPrompts}
            topics={quickTopics}
            inputValue={inputValue}
            onChangeInput={setInputValue}
            onSubmitPrompt={() => sendPrompt()}
            onSelectSuggestion={(suggestion) => sendPrompt(suggestion)}
            onSelectTopic={(topicPrompt) => sendPrompt(topicPrompt)}
            onNavigateRoute={(routePath) => navigate(routePath)}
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
