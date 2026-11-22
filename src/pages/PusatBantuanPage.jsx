import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  FolderOpen,
  HelpCircle,
  RefreshCw,
  Ticket,
  X,
} from 'lucide-react';
import HelpDiagnosticsSection from '../components/help/HelpDiagnosticsSection';
import HelpFaqSection from '../components/help/HelpFaqSection';
import HelpGuidesSection from '../components/help/HelpGuidesSection';
import HelpSearchPanel from '../components/help/HelpSearchPanel';
import HelpShortcutsSection from '../components/help/HelpShortcutsSection';
import HelpTicketsSection from '../components/help/HelpTicketsSection';
import InventoryModalShell from '../components/inventory/InventoryModalShell';
import DashboardLayout from '../components/layout/DashboardLayout';
import SingleOutletBadge from '../components/layout/SingleOutletBadge';
import { DASHBOARD_COPY, INITIAL_TOP_MENUS } from '../constants/dashboardData';
import {
  HELP_CENTER_COPY,
  HELP_CENTER_TABS,
  HELP_FAQS,
  HELP_GUIDES,
} from '../constants/helpCenterData';
import {
  addTicketReply,
  createSupportTicket,
  getDailyChecklistState,
  getHelpPreferences,
  getSupportTickets,
  getTicketReferenceOptions,
  recordHelpFeedback,
  resetDailyChecklist,
  runOutletDiagnostics,
  toggleDailyChecklistStep,
  toggleGuideBookmark,
  updateTicketStatus,
} from '../services/helpCenterService';
import {
  exportLocalBackupSnapshot,
  getOutletSettings,
  OUTLET_SETTINGS_UPDATED_EVENT,
} from '../services/outletSettingsService';
import { testChannelConnection } from '../services/paymentGatewayService';
import { testSoundboxVoiceNotification } from '../services/soundboxService';
import { getOutlets, getStaffMembers } from '../services/staffService';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import {
  filterHelpFaqs,
  filterHelpGuides,
  filterSupportTickets,
  formatDiagnosticPlainText,
} from '../utils/helpCenterValidation';

const TAB_ICON_MAP = {
  BookOpen,
  HelpCircle,
  Activity,
  Ticket,
  Compass,
};

function HelpCenterSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-6">
      <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#151B28]"
            />
          ))}
        </div>
        <div className="space-y-6 lg:col-span-9">
          <div className="h-[340px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#151B28]" />
          <div className="h-[240px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#151B28]" />
        </div>
      </div>
    </div>
  );
}

function buildInitialTicketForm(settings) {
  return {
    category: 'pos_cashier',
    priority: 'normal',
    subject: '',
    referenceLabel: '',
    description: '',
    reporterName: settings?.owner?.name || 'Arif Yuridul Firdaus',
    reporterEmail: settings?.owner?.email || 'arif.firdaus@pumpkinutfood.id',
    attachDiagnostics: true,
  };
}

export default function PusatBantuanPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const isId = lang === 'ID';
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const copy = HELP_CENTER_COPY[lang] || HELP_CENTER_COPY.ID;

  const [uiState, setUiState] = useState('ready');
  const [activeTab, setActiveTab] = useState(() => {
    const requested = location.state?.initialTab;
    return HELP_CENTER_TABS.some((t) => t.id === requested) ? requested : 'guides';
  });

  const [topbarSearch, setTopbarSearch] = useState('');
  const [helpSearchQuery, setHelpSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const [outletSettings, setOutletSettings] = useState(() => getOutletSettings());
  const [outlets, setOutlets] = useState(() => getOutlets());
  const [notifications, setNotifications] = useState(() => getSharedNotifications());
  const [staffList] = useState(() => getStaffMembers());
  const [posTransactions] = useState(() => getRecentTransactions());

  const [helpPrefs, setHelpPrefs] = useState(() => getHelpPreferences());
  const [checklistState, setChecklistState] = useState(() => getDailyChecklistState());
  const [diagRevision, setDiagRevision] = useState(0);
  const [tickets, setTickets] = useState(() => getSupportTickets());

  const diagnostics = useMemo(() => {
    void diagRevision;
    const report = runOutletDiagnostics(lang);
    return {
      ...report,
      environment: {
        ...report.environment,
        darkMode: Boolean(darkMode),
      },
    };
  }, [lang, darkMode, diagRevision]);

  const [selectedGuide, setSelectedGuide] = useState(null);
  const [expandedFaqIds, setExpandedFaqIds] = useState(() => [HELP_FAQS[0].id]);
  const [ticketStatusFilter, setTicketStatusFilter] = useState('all');
  const [selectedTicket, setSelectedTicket] = useState(null);

  const [ticketForm, setTicketForm] = useState(() =>
    buildInitialTicketForm(getOutletSettings()),
  );
  const [ticketErrors, setTicketErrors] = useState({});
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);

  const [soundboxTesting, setSoundboxTesting] = useState(false);
  const [soundboxResult, setSoundboxResult] = useState(null);
  const [qrisTesting, setQrisTesting] = useState(false);
  const [qrisResult, setQrisResult] = useState(null);

  const [footerInfoTopic, setFooterInfoTopic] = useState(null);
  const [toastState, setToastState] = useState(null);

  const toastTimerRef = useRef(null);
  const searchInputRef = useRef(null);
  const errorSummaryRef = useRef(null);
  const subjectInputRef = useRef(null);
  const tabButtonRefs = useRef({});

  const showToast = useCallback((message, variant = 'success') => {
    setToastState({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastState(null), 4600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const syncSettings = (event) => {
      const next = event?.detail || getOutletSettings();
      setOutletSettings(next);
      setOutlets(getOutlets());
      setDiagRevision((r) => r + 1);
    };
    window.addEventListener(OUTLET_SETTINGS_UPDATED_EVENT, syncSettings);
    return () => {
      window.removeEventListener(OUTLET_SETTINGS_UPDATED_EVENT, syncSettings);
    };
  }, []);

  // Global "/" shortcut focuses the Help Center search input when not typing inside a form field.
  useEffect(() => {
    const handleSlashShortcut = (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleSlashShortcut);
    return () => window.removeEventListener('keydown', handleSlashShortcut);
  }, []);

  const handleCopyText = useCallback(
    async (text, successMsg) => {
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        }
        showToast(successMsg);
      } catch {
        showToast(
          isId
            ? 'Clipboard browser dibatasi; salin teks secara manual.'
            : 'Browser clipboard restricted; copy text manually.',
          'error',
        );
      }
    },
    [isId, showToast],
  );

  const handleRerunDiagnostics = useCallback(() => {
    const fresh = runOutletDiagnostics(lang);
    setDiagRevision((r) => r + 1);
    showToast(
      isId
        ? `Diagnostik gerai selesai (${fresh.summary.okCount}/${fresh.summary.totalCount} normal).`
        : `Outlet diagnostics complete (${fresh.summary.okCount}/${fresh.summary.totalCount} healthy).`,
    );
  }, [isId, lang, showToast]);

  const handleTestSoundbox = async () => {
    if (soundboxTesting) return;
    setSoundboxTesting(true);
    try {
      const res = await testSoundboxVoiceNotification(
        diagnostics?.soundboxDeviceId || 'SBX-001',
        148000,
      );
      setSoundboxResult({
        ok: true,
        message: isId
          ? `Simulasi suara berhasil diputar: "${res.spokenText}"`
          : `Simulated audio triggered: "${res.spokenText}"`,
      });
      setDiagRevision((r) => r + 1);
    } catch (err) {
      setSoundboxResult({
        ok: false,
        message: err?.message || 'Gagal menjalankan uji suara Soundbox.',
      });
      setDiagRevision((r) => r + 1);
    } finally {
      setSoundboxTesting(false);
    }
  };

  const handleTestQris = async () => {
    if (qrisTesting || !diagnostics?.primaryQrisAccountId) return;
    setQrisTesting(true);
    try {
      const res = await testChannelConnection(diagnostics.primaryQrisAccountId);
      setQrisResult({
        ok: res.ok,
        message: res.ok
          ? isId
            ? `Koneksi QRIS (${res.account.providerName}) merespons dalam ${res.latencyMs} ms.`
            : `QRIS channel (${res.account.providerName}) responded in ${res.latencyMs} ms.`
          : res.safeError,
      });
      setDiagRevision((r) => r + 1);
    } catch (err) {
      setQrisResult({
        ok: false,
        message: err?.message || 'Gagal menguji koneksi kanal QRIS.',
      });
    } finally {
      setQrisTesting(false);
    }
  };

  const handleRunBackup = () => {
    const res = exportLocalBackupSnapshot(outletSettings.owner.name);
    setDiagRevision((r) => r + 1);
    showToast(
      isId
        ? `Backup lokal berhasil diunduh (${res.keyCount} modul -> ${res.filename}).`
        : `Local backup downloaded (${res.keyCount} modules -> ${res.filename}).`,
    );
  };

  const handleReloadAll = () => {
    setUiState('loading');
    setTimeout(() => {
      setOutletSettings(getOutletSettings());
      setOutlets(getOutlets());
      setHelpPrefs(getHelpPreferences());
      setChecklistState(getDailyChecklistState());
      setDiagRevision((r) => r + 1);
      setTickets(getSupportTickets());
      setNotifications(getSharedNotifications());
      setTicketErrors({});
      setUiState('ready');
    }, 180);
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'help-center') {
      setUiState('ready');
      return;
    }
    if (menuId === 'dashboard') {
      navigate('/dashboard');
      return;
    }
    if (menuId === 'pos-entry') {
      navigate('/catat-transaksi');
      return;
    }
    if (menuId === 'transactions') {
      navigate('/riwayat-transaksi');
      return;
    }
    if (menuId === 'inventory') {
      navigate('/menu-inventaris');
      return;
    }
    if (menuId === 'suppliers') {
      navigate('/manajemen-supplier');
      return;
    }
    if (menuId === 'staff') {
      navigate('/mitra-gerai-staf');
      return;
    }
    if (menuId === 'reports') {
      navigate('/laporan-keuangan');
      return;
    }
    if (menuId === 'reviews') {
      navigate('/ulasan-kepuasan');
      return;
    }
    if (menuId === 'integrations') {
      navigate('/integrasi-qris-bank');
      return;
    }
    if (menuId === 'outlet-settings') {
      navigate('/pengaturan-gerai');
      return;
    }
    if (menuId === 'access-control') {
      navigate('/kelola-hak-akses');
      return;
    }
    navigate('/dashboard', { state: { openSection: menuId } });
  };

  const handleNavigateAction = (route, state) => {
    if (!route) return;
    navigate(route, state ? { state } : undefined);
  };

  const handleOpenCreateTicketWithTopic = ({
    subject = '',
    category = null,
    attachDiagnostics = true,
  } = {}) => {
    setActiveTab('tickets');
    setTicketForm((prev) => ({
      ...prev,
      ...(category ? { category } : {}),
      ...(subject ? { subject } : {}),
      attachDiagnostics,
    }));
    window.requestAnimationFrame(() => {
      subjectInputRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      subjectInputRef.current?.focus();
    });
  };

  const handleSubmitTicket = async () => {
    if (isSubmittingTicket) return;
    setIsSubmittingTicket(true);
    try {
      const diagSummary = ticketForm.attachDiagnostics
        ? formatDiagnosticPlainText(diagnostics, lang)
        : null;
      const res = await createSupportTicket(
        {
          ...ticketForm,
          diagnosticSummary: diagSummary,
        },
        outletSettings.owner.name,
        lang,
      );
      setTickets(res.tickets);
      setNotifications(getSharedNotifications());
      setTicketErrors({});
      setTicketForm(buildInitialTicketForm(outletSettings));
      setSelectedTicket(res.ticket);
      showToast(
        isId
          ? `Tiket bantuan ${res.ticket.id} berhasil dikirim ke antrean admin.`
          : `Support ticket ${res.ticket.id} submitted to admin queue.`,
      );
    } catch (err) {
      if (err?.fieldErrors) {
        setTicketErrors(err.fieldErrors);
        window.requestAnimationFrame(() => {
          errorSummaryRef.current?.focus();
        });
      } else {
        showToast(err?.message || 'Gagal mengirim tiket bantuan.', 'error');
      }
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const handleAddTicketReply = async (ticketId, message) => {
    const res = await addTicketReply(
      ticketId,
      message,
      outletSettings.owner.name,
      lang,
    );
    setTickets(res.tickets);
    setSelectedTicket(res.ticket);
    showToast(
      isId
        ? 'Balasan tiket berhasil ditambahkan.'
        : 'Ticket follow-up reply saved.',
    );
  };

  const handleUpdateTicketStatus = async (ticketId, nextStatus) => {
    const res = await updateTicketStatus(
      ticketId,
      nextStatus,
      outletSettings.owner.name,
      lang,
    );
    setTickets(res.tickets);
    setSelectedTicket(res.ticket);
    setNotifications(getSharedNotifications());
    showToast(
      isId
        ? `Status tiket ${ticketId} diperbarui.`
        : `Ticket ${ticketId} status updated.`,
    );
  };

  const handleTabKeyDown = (event, currentIndex) => {
    const total = HELP_CENTER_TABS.length;
    let nextIndex = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % total;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + total) % total;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = total - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const targetTab = HELP_CENTER_TABS[nextIndex];
    setActiveTab(targetTab.id);
    tabButtonRefs.current[targetTab.id]?.focus();
  };

  const filteredGuides = useMemo(
    () =>
      filterHelpGuides(HELP_GUIDES, {
        query: helpSearchQuery,
        moduleFilter,
        bookmarkedIds: helpPrefs.bookmarkedGuideIds,
        onlyBookmarked,
        lang,
      }),
    [helpSearchQuery, moduleFilter, helpPrefs.bookmarkedGuideIds, onlyBookmarked, lang],
  );

  const filteredFaqs = useMemo(
    () =>
      filterHelpFaqs(HELP_FAQS, {
        query: helpSearchQuery,
        moduleFilter,
        lang,
      }),
    [helpSearchQuery, moduleFilter, lang],
  );

  const filteredTickets = useMemo(
    () =>
      filterSupportTickets(tickets, {
        query: helpSearchQuery,
        statusFilter: ticketStatusFilter,
      }),
    [tickets, helpSearchQuery, ticketStatusFilter],
  );

  const searchGuides = useMemo(
    () => filterHelpGuides(HELP_GUIDES, { query: helpSearchQuery, lang }),
    [helpSearchQuery, lang],
  );
  const searchFaqs = useMemo(
    () => filterHelpFaqs(HELP_FAQS, { query: helpSearchQuery, lang }),
    [helpSearchQuery, lang],
  );
  const searchTickets = useMemo(
    () => filterSupportTickets(tickets, { query: helpSearchQuery }),
    [tickets, helpSearchQuery],
  );

  const referenceOptions = useMemo(() => getTicketReferenceOptions(lang), [lang]);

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

  const activeOutlet = useMemo(
    () =>
      outlets[0] || {
        id: outletSettings.profile.id,
        code: outletSettings.profile.code,
        name: outletSettings.profile.name,
        address: outletSettings.profile.address,
      },
    [outlets, outletSettings.profile],
  );

  const footerTopicContent = {
    usage: {
      title: copy.footerUsage,
      body: isId
        ? 'Pusat Bantuan memuat panduan operasional Pumpkinut Finance, checklist tutup shift harian kasir, pemeriksaan diagnostik langsung, dan pelacakan tiket dukungan untuk Gerai Produksi Khas Cepu.'
        : 'This Help Center combines Pumpkinut Finance operational guides, daily shift-closing checklists, live diagnostics, and support ticket tracking.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Lampiran diagnostik hanya menyertakan status modul, jumlah laci, persentase pajak, dan ukuran penyimpanan lokal dalam KB. Password akun dan kredensial rahasia tidak pernah disertakan.'
        : 'Diagnostic attachments include module readiness, drawer counts, tax rates, and local storage footprint only. Account passwords and secret keys are never included.',
    },
  };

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
      staff={staffList}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications(markAllSharedNotificationsRead())
      }
      onMarkNotificationRead={(id) =>
        setNotifications(markSharedNotificationRead(id))
      }
      onInspectTransaction={() => navigate('/riwayat-transaksi')}
      onOpenRecipeModal={() => navigate('/menu-inventaris')}
      onInspectStaff={() => navigate('/mitra-gerai-staf')}
      uiState={uiState}
      onChangeUiState={setUiState}
    >
      {/* Toast Feedback */}
      {toastState && (
        <div
          role={toastState.variant === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xs ${
            toastState.variant === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {toastState.variant === 'error' ? (
              <AlertCircle
                className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            )}
            <span>{toastState.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastState(null)}
            aria-label={isId ? 'Tutup notifikasi' : 'Dismiss notification'}
            className="rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Page Header & Breadcrumb */}
      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider"
          >
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="text-slate-500 transition-colors hover:text-[#C24615] dark:text-slate-400 dark:hover:text-orange-300"
            >
              {copy.breadcrumbParent}
            </button>
            <span aria-hidden="true" className="text-slate-400">
              &gt;
            </span>
            <span className="text-[#C24615] dark:text-orange-300">
              {copy.breadcrumbCurrent}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
              {copy.pageTitle}
            </h1>
            <SingleOutletBadge outlet={activeOutlet} lang={lang} />
          </div>

          <p className="mt-1.5 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('diagnostics');
              handleRerunDiagnostics();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Activity className="h-4 w-4 text-[#C24615] dark:text-orange-300" aria-hidden="true" />
            <span>{isId ? 'Jalankan Diagnostik' : 'Run Diagnostics'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreateTicketWithTopic({ attachDiagnostics: true })}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615]"
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Buat Tiket Bantuan' : 'Create Support Ticket'}</span>
          </button>
        </div>
      </header>

      {/* Main Content States */}
      {uiState === 'loading' && <HelpCenterSkeleton label={copy.loadingLabel} />}

      {uiState === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-16 text-center shadow-xs dark:border-rose-900/50 dark:bg-[#151B28]"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {copy.errorTitle}
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {copy.errorDesc}
          </p>
          <button
            type="button"
            onClick={handleReloadAll}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{copy.retryBtn}</span>
          </button>
        </section>
      )}

      {uiState === 'empty' && (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-[#151B28]">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300">
            <FolderOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {copy.emptyTitle}
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {copy.emptyDesc}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setUiState('ready')}
              className="min-h-[44px] rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
            >
              {copy.restoreViewBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                setUiState('ready');
                handleOpenCreateTicketWithTopic({ attachDiagnostics: true });
              }}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copy.openTicketEmptyBtn}
            </button>
          </div>
        </section>
      )}

      {uiState === 'ready' && (
        <>
          <HelpSearchPanel
            lang={lang}
            copy={copy}
            searchQuery={helpSearchQuery}
            setSearchQuery={setHelpSearchQuery}
            searchInputRef={searchInputRef}
            matchedGuides={searchGuides}
            matchedFaqs={searchFaqs}
            matchedTickets={searchTickets}
            onOpenGuide={(guide) => {
              setActiveTab('guides');
              setSelectedGuide(guide);
            }}
            onOpenFaq={(faqId) => {
              setActiveTab('faq');
              setExpandedFaqIds((prev) =>
                prev.includes(faqId) ? prev : [...prev, faqId],
              );
            }}
            onOpenTicket={(ticket) => {
              setActiveTab('tickets');
              setSelectedTicket(ticket);
            }}
            onCreateTicketFromQuery={(queryText) =>
              handleOpenCreateTicketWithTopic({
                subject: isId
                  ? `Pertanyaan terkait: ${queryText}`
                  : `Question regarding: ${queryText}`,
                attachDiagnostics: true,
              })
            }
          />

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Left Rail Vertical Help Navigation (Mobile: Horizontal Scrollable Tabs) */}
            <aside className="lg:col-span-3 lg:sticky lg:top-6">
              <div
                aria-label={isId ? 'Kategori Pusat Bantuan' : 'Help Center Categories'}
                role="tablist"
                aria-orientation="vertical"
                className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
              >
                {HELP_CENTER_TABS.map((tab, index) => {
                  const IconComp = TAB_ICON_MAP[tab.icon] || BookOpen;
                  const isActive = activeTab === tab.id;
                  const openTicketsCount =
                    tab.id === 'tickets'
                      ? tickets.filter((t) => t.status !== 'resolved').length
                      : 0;
                  const diagWarnCount =
                    tab.id === 'diagnostics'
                      ? (diagnostics?.summary?.warnCount || 0) +
                        (diagnostics?.summary?.errorCount || 0)
                      : 0;

                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabButtonRefs.current[tab.id] = el;
                      }}
                      id={`help-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`help-panel-${tab.id}`}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                      className={`flex min-h-[48px] shrink-0 items-start gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] lg:w-full ${
                        isActive
                          ? 'border-[#C24615] bg-white shadow-xs dark:border-orange-500 dark:bg-[#151B28]'
                          : 'border-slate-200/80 bg-white/70 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-[#131926] dark:hover:border-slate-700 dark:hover:bg-[#151B28]'
                      }`}
                    >
                      <div
                        aria-hidden="true"
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isActive
                            ? 'bg-[#C24615] text-white'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        <IconComp className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`truncate text-xs font-extrabold ${
                              isActive
                                ? 'text-[#C24615] dark:text-orange-300'
                                : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {isId ? tab.labelId : tab.labelEn}
                          </span>
                          {openTicketsCount > 0 && (
                            <span className="rounded-md bg-orange-100 px-1.5 py-0.5 text-[10px] font-extrabold text-[#C24615] tabular-nums dark:bg-orange-950/60 dark:text-orange-300">
                              {openTicketsCount}
                            </span>
                          )}
                          {diagWarnCount > 0 && (
                            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900 tabular-nums dark:bg-amber-950/60 dark:text-amber-300">
                              {diagWarnCount}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 hidden text-[11px] leading-snug text-slate-500 dark:text-slate-400 lg:line-clamp-2">
                          {isId ? tab.descId : tab.descEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Tab Panel Canvas */}
            <div
              id={`help-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`help-tab-${activeTab}`}
              className="min-w-0 lg:col-span-9"
            >
              {activeTab === 'guides' && (
                <HelpGuidesSection
                  lang={lang}
                  guides={filteredGuides}
                  moduleFilter={moduleFilter}
                  onChangeModuleFilter={setModuleFilter}
                  onlyBookmarked={onlyBookmarked}
                  onToggleOnlyBookmarked={() =>
                    setOnlyBookmarked((prev) => !prev)
                  }
                  bookmarkedIds={helpPrefs.bookmarkedGuideIds}
                  onToggleBookmark={(id) => {
                    const updated = toggleGuideBookmark(id);
                    setHelpPrefs(updated);
                  }}
                  checklistState={checklistState}
                  onToggleChecklistStep={(stepId) => {
                    const updated = toggleDailyChecklistStep(stepId);
                    setChecklistState(updated);
                  }}
                  onResetChecklist={() => {
                    const fresh = resetDailyChecklist();
                    setChecklistState(fresh);
                    showToast(
                      isId
                        ? 'Checklist tutup shift harian diulang.'
                        : 'Daily shift checklist reset.',
                    );
                  }}
                  selectedGuide={selectedGuide}
                  onOpenGuide={setSelectedGuide}
                  onCloseGuide={() => setSelectedGuide(null)}
                  feedbackVotes={helpPrefs.feedbackVotes}
                  onFeedbackVote={(type, id, vote) => {
                    const updated = recordHelpFeedback(type, id, vote);
                    setHelpPrefs(updated);
                    showToast(
                      isId
                        ? 'Masukan Anda tersimpan.'
                        : 'Your feedback has been recorded.',
                    );
                  }}
                  onNavigateAction={handleNavigateAction}
                  onRunBackup={handleRunBackup}
                  onReportIssue={(topic) =>
                    handleOpenCreateTicketWithTopic({
                      subject: topic
                        ? isId
                          ? `Bantuan lanjutan: ${topic}`
                          : `Further help: ${topic}`
                        : '',
                      attachDiagnostics: true,
                    })
                  }
                  onResetGuideFilters={() => {
                    setHelpSearchQuery('');
                    setModuleFilter('all');
                    setOnlyBookmarked(false);
                  }}
                />
              )}

              {activeTab === 'faq' && (
                <HelpFaqSection
                  lang={lang}
                  faqs={filteredFaqs}
                  moduleFilter={moduleFilter}
                  onChangeModuleFilter={setModuleFilter}
                  expandedFaqIds={expandedFaqIds}
                  onToggleFaq={(faqId) =>
                    setExpandedFaqIds((prev) =>
                      prev.includes(faqId)
                        ? prev.filter((id) => id !== faqId)
                        : [...prev, faqId],
                    )
                  }
                  onExpandAll={() =>
                    setExpandedFaqIds(filteredFaqs.map((f) => f.id))
                  }
                  onCollapseAll={() => setExpandedFaqIds([])}
                  feedbackVotes={helpPrefs.feedbackVotes}
                  onFeedbackVote={(type, id, vote) => {
                    const updated = recordHelpFeedback(type, id, vote);
                    setHelpPrefs(updated);
                    showToast(
                      isId
                        ? 'Terima kasih atas masukan Anda.'
                        : 'Thank you for your feedback.',
                    );
                  }}
                  onNavigateAction={handleNavigateAction}
                  onRunBackup={handleRunBackup}
                  onOpenDiagnostics={() => {
                    setActiveTab('diagnostics');
                    handleRerunDiagnostics();
                  }}
                  onReportIssue={(topic) =>
                    handleOpenCreateTicketWithTopic({
                      subject: topic
                        ? isId
                          ? `Kendala: ${topic}`
                          : `Issue: ${topic}`
                        : '',
                      attachDiagnostics: true,
                    })
                  }
                  onResetFilters={() => {
                    setHelpSearchQuery('');
                    setModuleFilter('all');
                  }}
                />
              )}

              {activeTab === 'diagnostics' && (
                <HelpDiagnosticsSection
                  lang={lang}
                  diagnostics={diagnostics}
                  onRerunDiagnostics={handleRerunDiagnostics}
                  onCopyDiagnostics={() =>
                    handleCopyText(
                      formatDiagnosticPlainText(diagnostics, lang),
                      isId
                        ? 'Ringkasan diagnostik gerai disalin ke clipboard.'
                        : 'Outlet diagnostic summary copied to clipboard.',
                    )
                  }
                  onAttachDiagnosticsToTicket={() =>
                    handleOpenCreateTicketWithTopic({
                      subject: isId
                        ? `Laporan Diagnostik Gerai (${outletSettings.profile.code})`
                        : `Outlet Diagnostic Report (${outletSettings.profile.code})`,
                      attachDiagnostics: true,
                    })
                  }
                  onTestSoundbox={handleTestSoundbox}
                  soundboxTesting={soundboxTesting}
                  soundboxResult={soundboxResult}
                  onTestQris={handleTestQris}
                  qrisTesting={qrisTesting}
                  qrisResult={qrisResult}
                  onRunBackup={handleRunBackup}
                  onNavigateAction={handleNavigateAction}
                />
              )}

              {activeTab === 'tickets' && (
                <HelpTicketsSection
                  lang={lang}
                  copy={copy}
                  outletProfile={outletSettings.profile}
                  ticketForm={ticketForm}
                  ticketErrors={ticketErrors}
                  isSubmittingTicket={isSubmittingTicket}
                  errorSummaryRef={errorSummaryRef}
                  subjectInputRef={subjectInputRef}
                  referenceOptions={referenceOptions}
                  onChangeTicketField={(field, val) => {
                    setTicketForm((prev) => ({ ...prev, [field]: val }));
                    if (ticketErrors[field]) {
                      setTicketErrors((prev) => {
                        const next = { ...prev };
                        delete next[field];
                        return next;
                      });
                    }
                  }}
                  onSubmitTicket={handleSubmitTicket}
                  tickets={filteredTickets}
                  statusFilter={ticketStatusFilter}
                  onChangeStatusFilter={setTicketStatusFilter}
                  selectedTicket={selectedTicket}
                  onOpenTicket={setSelectedTicket}
                  onCloseTicket={() => setSelectedTicket(null)}
                  onAddReply={handleAddTicketReply}
                  onUpdateTicketStatus={handleUpdateTicketStatus}
                  onCopyText={handleCopyText}
                  onNavigateContactAdmin={() => navigate('/contact-admin')}
                />
              )}

              {activeTab === 'shortcuts' && (
                <HelpShortcutsSection
                  lang={lang}
                  environment={diagnostics?.environment}
                  onNavigateAction={handleNavigateAction}
                  onRunBackup={handleRunBackup}
                />
              )}
            </div>
          </div>
        </>
      )}

      {/* Page Footer */}
      <footer className="mt-10 flex flex-col gap-3 border-t border-slate-200/80 pt-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {copy.footerBrand}
          </span>{' '}
          {copy.footerCopyright}
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setFooterInfoTopic('usage')}
            className="font-medium hover:text-[#C24615] hover:underline dark:hover:text-orange-300"
          >
            {copy.footerUsage}
          </button>
          <button
            type="button"
            onClick={() => setFooterInfoTopic('privacy')}
            className="font-medium hover:text-[#C24615] hover:underline dark:hover:text-orange-300"
          >
            {copy.footerPrivacy}
          </button>
          <button
            type="button"
            onClick={() => navigate('/contact-admin')}
            className="font-medium hover:text-[#C24615] hover:underline dark:hover:text-orange-300"
          >
            {copy.footerContact}
          </button>
        </div>
      </footer>

      {/* Footer Info Modal */}
      {footerInfoTopic && footerTopicContent[footerInfoTopic] && (
        <InventoryModalShell
          titleId="help-footer-info-title"
          title={footerTopicContent[footerInfoTopic].title}
          maxWidthClass="max-w-md"
          onClose={() => setFooterInfoTopic(null)}
        >
          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
            <p className="leading-relaxed">
              {footerTopicContent[footerInfoTopic].body}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setFooterInfoTopic(null)}
                className="min-h-[40px] rounded-xl bg-[#121621] px-4 py-2 font-bold text-white hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
              >
                {copy.closeBtn}
              </button>
            </div>
          </div>
        </InventoryModalShell>
      )}
    </DashboardLayout>
  );
}
