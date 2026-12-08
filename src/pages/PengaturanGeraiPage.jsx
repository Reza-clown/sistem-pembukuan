import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCircle2,
  FolderOpen,
  Loader2,
  Receipt,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Store,
  Target,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import InventoryModalShell from '../components/inventory/InventoryModalShell';
import OutletProfileSection from '../components/settings/OutletProfileSection';
import PosReceiptSection from '../components/settings/PosReceiptSection';
import TaxBookkeepingSection from '../components/settings/TaxBookkeepingSection';
import HardwareAlertsSection from '../components/settings/HardwareAlertsSection';
import SystemBackupSection from '../components/settings/SystemBackupSection';
import { SettingsErrorSummary } from '../components/settings/SettingsPrimitives';
import { DASHBOARD_COPY, INITIAL_TOP_MENUS } from '../constants/dashboardData';
import {
  INITIAL_OUTLET_SETTINGS,
  OUTLET_SETTINGS_COPY,
  OUTLET_SETTINGS_TABS,
  SETTINGS_FIELD_ID_MAPS,
} from '../constants/outletSettingsData';
import {
  fetchOutletSettings,
  getOutletSettings,
  saveHardwareAndAlertsSettings,
  saveOutletProfileAndHours,
  saveOwnerAndSystemSettings,
  savePosAndReceiptSettings,
  saveTaxAndBookkeepingSettings,
  sendTestOutletNotification,
} from '../services/outletSettingsService';
import {
  downloadImportTemplateXlsx,
  exportFullBackupXlsx,
  fetchBackupOverviewCounts,
  importBackupToDatabase,
} from '../services/backupService';
import { normalizeRoleKey } from '../constants/permissions';
import { DATA_SYNC_EVENT } from '../lib/workspaceSync';
import { fetchLatestDashboardTransactions } from '../services/dashboardService';
import { useAuth } from '../context/authStore';
import { getActiveActorName } from '../utils/userIdentity';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import {
  validateHardwareAndAlerts,
  validateOwnerAndSystem,
  validatePosAndReceipt,
  validateProfileAndHours,
  validateTaxAndBookkeeping,
} from '../utils/outletSettingsValidation';

const TAB_ICON_MAP = {
  Store,
  Receipt,
  Target,
  Bell,
  SlidersHorizontal,
};

function SettingsPageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="flex flex-wrap gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-2">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="h-10 w-36 animate-pulse rounded-xl bg-[var(--app-surface-secondary)]"
          />
        ))}
      </div>
      <div className="space-y-5">
        <div className="h-[360px] animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-6" />
        <div className="h-[260px] animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-6" />
      </div>
    </div>
  );
}

function isTabDirtyCheck(tabId, draftSettings, savedSettings) {
  if (tabId === 'profile') {
    const dp = draftSettings.profile || {};
    const sp = savedSettings.profile || {};
    return (
      String(dp.name ?? '') !== String(sp.name ?? '') ||
      String(dp.phone ?? '') !== String(sp.phone ?? '') ||
      String(dp.instagram ?? '') !== String(sp.instagram ?? '') ||
      String(dp.openingHoursText ?? '') !== String(sp.openingHoursText ?? '') ||
      String(dp.address ?? '') !== String(sp.address ?? '')
    );
  }
  if (tabId === 'pos_receipt') {
    const dp = draftSettings.pos || {};
    const sp = savedSettings.pos || {};
    const dr = draftSettings.receipt || {};
    const sr = savedSettings.receipt || {};
    const dd = draftSettings.discount || {};
    const sd = savedSettings.discount || {};
    return (
      Number(dp.defaultOpeningCash ?? 0) !== Number(sp.defaultOpeningCash ?? 0) ||
      Boolean(dp.autoDeductRecipeStock !== false) !==
        Boolean(sp.autoDeductRecipeStock !== false) ||
      Boolean(dd.enabled !== false) !== Boolean(sd.enabled !== false) ||
      Boolean(dd.allowCashierManual !== false) !==
        Boolean(sd.allowCashierManual !== false) ||
      String(dd.cashierMaxPercent ?? '') !== String(sd.cashierMaxPercent ?? '') ||
      String(dr.paperWidth || '80mm') !== String(sr.paperWidth || '80mm') ||
      Boolean(dr.autoPrintOnSave) !== Boolean(sr.autoPrintOnSave) ||
      String(dr.footerNote ?? '') !== String(sr.footerNote ?? '')
    );
  }
  if (tabId === 'tax_finance') {
    const draftTarget = Number(
      draftSettings.bookkeeping?.monthlyRevenueTarget ??
        draftSettings.bookkeeping?.dailyRevenueTarget ??
        0,
    );
    const savedTarget = Number(
      savedSettings.bookkeeping?.monthlyRevenueTarget ??
        savedSettings.bookkeeping?.dailyRevenueTarget ??
        0,
    );
    return (
      draftTarget !== savedTarget ||
      String(draftSettings.bookkeeping?.netMarginTargetPct ?? '') !==
        String(savedSettings.bookkeeping?.netMarginTargetPct ?? '')
    );
  }
  if (tabId === 'hardware_alerts') {
    return (
      JSON.stringify(draftSettings.hardware) !== JSON.stringify(savedSettings.hardware) ||
      JSON.stringify(draftSettings.notifications) !==
        JSON.stringify(savedSettings.notifications)
    );
  }
  return JSON.stringify(draftSettings.owner) !== JSON.stringify(savedSettings.owner);
}

export default function PengaturanGeraiPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    userIdentity,
    session,
    permissions: authPermissions,
  } = useAuth();
  const isOwnerRole =
    normalizeRoleKey(userIdentity?.roleId || session?.role) === 'owner';
  const canUpdateSettings = authPermissions ? Boolean(authPermissions.update) : true;
  const isId = lang === 'ID';
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const copy = OUTLET_SETTINGS_COPY[lang] || OUTLET_SETTINGS_COPY.ID;

  const [uiState, setUiState] = useState('ready');
  const [activeTab, setActiveTab] = useState(
    () => location.state?.initialTab || 'profile',
  );
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );

  const [savedSettings, setSavedSettings] = useState(() => getOutletSettings());
  const [draftSettings, setDraftSettings] = useState(() => getOutletSettings());
  const [backupOverview, setBackupOverview] = useState(null);

  const activeActorName = userIdentity?.name || getActiveActorName();
  const [posTransactions, setPosTransactions] = useState(() =>
    getRecentTransactions(),
  );

  const [fieldErrors, setFieldErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [pendingTabSwitch, setPendingTabSwitch] = useState(null);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);
  const [toastState, setToastState] = useState(null);

  const toastTimerRef = useRef(null);
  const errorSummaryRef = useRef(null);
  const dirtyTabsRef = useRef({});
  const activeTabRef = useRef(activeTab);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const showToast = useCallback((message, variant = 'success') => {
    setToastState({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastState(null), 4800);
  }, []);

  useEffect(() => {
    const syncFromDb = (event) => {
      const scope = event?.detail?.scope;
      const nextSettings = getOutletSettings();
      setSavedSettings(nextSettings);
      if (
        (!scope || scope === 'all' || scope === 'storeSettings' || scope === 'reset') &&
        !dirtyTabsRef.current[activeTabRef.current]
      ) {
        setDraftSettings(nextSettings);
      }
      setPosTransactions(getRecentTransactions());
      setNotifications(getSharedNotifications());
    };
    window.addEventListener(DATA_SYNC_EVENT, syncFromDb);

    let active = true;
    Promise.all([
      fetchOutletSettings(),
      getRecentTransactions().length === 0
        ? fetchLatestDashboardTransactions(10).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(() => {
        if (!active) return;
        const freshSettings = getOutletSettings();
        setSavedSettings(freshSettings);
        setDraftSettings(freshSettings);
        setPosTransactions(getRecentTransactions());
        setNotifications(getSharedNotifications());
      })
      .catch((err) => {
        if (active) {
          showToast(
            err?.message ||
              (lang === 'ID'
                ? 'Gagal memuat pengaturan toko dari database Supabase.'
                : 'Failed to load store settings from Supabase database.'),
            'error',
          );
        }
      });

    return () => {
      active = false;
      window.removeEventListener(DATA_SYNC_EVENT, syncFromDb);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [lang, showToast]);

  const dirtyTabsMap = useMemo(() => {
    const map = {};
    for (const tab of OUTLET_SETTINGS_TABS) {
      map[tab.id] = isTabDirtyCheck(tab.id, draftSettings, savedSettings);
    }
    return map;
  }, [draftSettings, savedSettings]);

  useEffect(() => {
    dirtyTabsRef.current = dirtyTabsMap;
  }, [dirtyTabsMap]);

  const isActiveTabDirty = Boolean(dirtyTabsMap[activeTab]);

  const activeFieldIdMap = useMemo(
    () => SETTINGS_FIELD_ID_MAPS[activeTab] || SETTINGS_FIELD_ID_MAPS.system_backup,
    [activeTab],
  );

  const validateSection = useCallback(
    (tabId, currentDraft = draftSettings) => {
      if (tabId === 'profile') {
        return validateProfileAndHours(currentDraft.profile, lang);
      }
      if (tabId === 'pos_receipt') {
        return validatePosAndReceipt(
          currentDraft.pos,
          currentDraft.receipt,
          currentDraft.discount,
          lang,
        );
      }
      if (tabId === 'tax_finance') {
        return validateTaxAndBookkeeping(currentDraft.bookkeeping, lang);
      }
      if (tabId === 'hardware_alerts') {
        return validateHardwareAndAlerts(
          currentDraft.hardware,
          currentDraft.notifications,
          lang,
        );
      }
      return validateOwnerAndSystem(currentDraft.owner, lang);
    },
    [draftSettings, lang],
  );

  const handleBlurValidate = useCallback(() => {
    const check = validateSection(activeTab);
    setFieldErrors(check.errors);
  }, [activeTab, validateSection]);

  const handleReloadAll = () => {
    setUiState('loading');
    setTimeout(() => {
      const freshSettings = getOutletSettings();
      setSavedSettings(freshSettings);
      setDraftSettings(freshSettings);
      setFieldErrors({});
      setUiState('ready');
    }, 180);
  };

  const handleSaveActiveSection = async (tabToSave = activeTab) => {
    if (isSaving) return false;
    const check = validateSection(tabToSave);
    if (!check.isValid) {
      setFieldErrors(check.errors);
      window.requestAnimationFrame(() => {
        errorSummaryRef.current?.focus();
      });
      return false;
    }

    setFieldErrors({});
    setIsSaving(true);
    try {
      const actor = activeActorName;
      let res;
      if (tabToSave === 'profile') {
        res = await saveOutletProfileAndHours(
          { profile: draftSettings.profile },
          actor,
          lang,
        );
      } else if (tabToSave === 'pos_receipt') {
        res = await savePosAndReceiptSettings(
          {
            pos: draftSettings.pos,
            receipt: draftSettings.receipt,
            discount: draftSettings.discount,
          },
          actor,
          lang,
        );
      } else if (tabToSave === 'tax_finance') {
        res = await saveTaxAndBookkeepingSettings(
          { bookkeeping: draftSettings.bookkeeping },
          actor,
          lang,
        );
      } else if (tabToSave === 'hardware_alerts') {
        res = await saveHardwareAndAlertsSettings(
          {
            hardware: draftSettings.hardware,
            notifications: draftSettings.notifications,
          },
          actor,
          lang,
        );
      } else {
        res = await saveOwnerAndSystemSettings(
          {
            owner: draftSettings.owner,
            system: { ...draftSettings.system, lang, darkMode },
          },
          actor,
          lang,
        );
      }

      setSavedSettings(res.settings);
      setDraftSettings(res.settings);

      const tabMeta = OUTLET_SETTINGS_TABS.find((t) => t.id === tabToSave);
      showToast(
        isId
          ? `Pengaturan "${tabMeta?.labelId || tabToSave}" berhasil disimpan dan disinkronkan.`
          : `"${tabMeta?.labelEn || tabToSave}" settings saved and synced.`,
      );
      return true;
    } catch (err) {
      if (err?.fieldErrors) {
        setFieldErrors(err.fieldErrors);
        window.requestAnimationFrame(() => {
          errorSummaryRef.current?.focus();
        });
      } else {
        showToast(err?.message || 'Gagal menyimpan pengaturan.', 'error');
      }
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscardSection = (tabToReset = activeTab) => {
    setFieldErrors({});
    setDraftSettings((prev) => {
      if (tabToReset === 'profile') {
        return {
          ...prev,
          profile: { ...savedSettings.profile },
        };
      }
      if (tabToReset === 'pos_receipt') {
        return {
          ...prev,
          pos: { ...savedSettings.pos },
          receipt: { ...savedSettings.receipt },
          discount: { ...savedSettings.discount },
        };
      }
      if (tabToReset === 'tax_finance') {
        return {
          ...prev,
          bookkeeping: { ...savedSettings.bookkeeping },
        };
      }
      if (tabToReset === 'hardware_alerts') {
        return {
          ...prev,
          hardware: { ...savedSettings.hardware },
          notifications: { ...savedSettings.notifications },
        };
      }
      return {
        ...prev,
        owner: { ...savedSettings.owner },
        system: { ...savedSettings.system },
      };
    });
  };

  const handleRequestTabSwitch = (nextTabId) => {
    if (nextTabId === activeTab) return;
    if (isActiveTabDirty) {
      setPendingTabSwitch(nextTabId);
      return;
    }
    setFieldErrors({});
    setActiveTab(nextTabId);
  };

  const handleConfirmSwitchDiscard = () => {
    if (!pendingTabSwitch) return;
    handleDiscardSection(activeTab);
    const target = pendingTabSwitch;
    setPendingTabSwitch(null);
    setActiveTab(target);
  };

  const handleConfirmSwitchSave = async () => {
    if (!pendingTabSwitch) return;
    const savedOk = await handleSaveActiveSection(activeTab);
    if (savedOk) {
      const target = pendingTabSwitch;
      setPendingTabSwitch(null);
      setActiveTab(target);
    } else {
      setPendingTabSwitch(null);
    }
  };

  const handleSendTestNotification = async () => {
    const res = await sendTestOutletNotification(activeActorName, lang);
    setNotifications(res.notifications);
    showToast(
      isId
        ? 'Tes notifikasi real-time telah dikirim ke lonceng Topbar.'
        : 'Test realtime alert delivered to the Topbar notification bell.',
    );
  };

  const refreshBackupOverview = useCallback(() => {
    if (!isOwnerRole) return;
    void fetchBackupOverviewCounts()
      .then((counts) => setBackupOverview(counts))
      .catch(() => {});
  }, [isOwnerRole]);

  useEffect(() => {
    if (activeTab === 'system_backup' && isOwnerRole) {
      refreshBackupOverview();
    }
  }, [activeTab, isOwnerRole, refreshBackupOverview]);

  const handleExportBackup = async (onProgress) => {
    const res = await exportFullBackupXlsx({
      actorName: activeActorName,
      lang,
      onProgress,
    });
    setBackupOverview({
      transactions: res.counts.transactions,
      menus: res.counts.menus,
      ingredients: res.counts.ingredients,
      lastBackupAt: res.exportedAt,
    });
    showToast(
      isId
        ? `Backup Excel berhasil diunduh (${res.filename}).`
        : `Excel backup downloaded (${res.filename}).`,
    );
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await downloadImportTemplateXlsx();
      showToast(
        isId
          ? `Template Excel diunduh (${res.filename}).`
          : `Excel template downloaded (${res.filename}).`,
      );
    } catch (err) {
      showToast(
        err?.message ||
          (isId ? 'Gagal mengunduh template Excel.' : 'Failed to download Excel template.'),
        'error',
      );
    }
  };

  const handleRestoreBackup = async (parsedBackup, options = {}) => {
    const res = await importBackupToDatabase(parsedBackup, {
      mode: options.mode || 'merge',
      selectedModules: options.selectedModules,
      actorName: activeActorName,
      lang,
      onProgress: options.onProgress,
    });
    if (res.settings) {
      setSavedSettings(res.settings);
      setDraftSettings(res.settings);
      if (res.settings.system?.lang) setLang(res.settings.system.lang);
      if (res.settings.system?.darkMode !== undefined) {
        setDarkMode(res.settings.system.darkMode);
      }
    }
    setFieldErrors({});
    refreshBackupOverview();
    showToast(
      isId
        ? `Berhasil memulihkan ${res.summaryText}.`
        : `Successfully restored ${res.summaryText}.`,
    );
  };

  const handleApplyCepuBaseline = async () => {
    const preservedBaseline = {
      ...INITIAL_OUTLET_SETTINGS,
      system: {
        ...INITIAL_OUTLET_SETTINGS.system,
        lang,
        darkMode,
      },
    };
    setDraftSettings(preservedBaseline);
    setSavedSettings(preservedBaseline);
    setUiState('ready');
    showToast(
      isId
        ? 'Konfigurasi standar PumpkinutFood Khas Cepu diterapkan.'
        : 'PumpkinutFood Khas Cepu baseline applied.',
    );
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'outlet-settings') {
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
    if (menuId === 'reports') {
      navigate('/laporan-keuangan');
      return;
    }
    if (menuId === 'access-control') {
      navigate('/kelola-hak-akses');
      return;
    }
    if (menuId === 'help-center') {
      navigate('/pusat-bantuan');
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
        cashier: trx.cashierName || savedSettings.owner.name,
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [posTransactions, savedSettings.owner.name],
  );

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Setiap perubahan profil, daftar laci kasir, saldo awal default, dan target usaha langsung tersinkron ke seluruh halaman aplikasi tanpa perlu muat ulang manual.'
        : 'Changes to store profile, cash drawers, default float, and business targets synchronize automatically across the app.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Preferensi toko tersimpan aman di database. File backup Excel (.xlsx) hanya berisi data operasional toko dan tidak mengekspor kredensial atau password akun.'
        : 'Store preferences persist securely in the database. Excel (.xlsx) backup exports operational store data only and never includes raw credentials or passwords.',
    },
  };

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="outlet-settings"
      onSelectMenu={handleSidebarNavigation}
      onLogout={() => navigate('/login')}
      searchQuery={topbarSearch}
      setSearchQuery={setTopbarSearch}
      transactions={topbarTransactions}
      menus={INITIAL_TOP_MENUS}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications(markAllSharedNotificationsRead())
      }
      onMarkNotificationRead={(id) =>
        setNotifications(markSharedNotificationRead(id))
      }
      onInspectTransaction={() => navigate('/riwayat-transaksi')}
      onOpenRecipeModal={() => navigate('/menu-inventaris')}
      uiState={uiState}
      onChangeUiState={setUiState}
    >
      {/* Toast Notification */}
      {toastState && (
        <div
          role={toastState.variant === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xs ${
            toastState.variant === 'error'
              ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
              : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
          }`}
        >
          <div className="flex items-center gap-2">
            {toastState.variant === 'error' ? (
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[var(--app-danger-text)]"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[var(--app-success-text)]"
                aria-hidden="true"
              />
            )}
            <span>{toastState.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastState(null)}
            aria-label={isId ? 'Tutup notifikasi' : 'Dismiss notification'}
            className="rounded-lg p-1 transition-colors hover:bg-[var(--app-surface-secondary)]"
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
              className="text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-primary-accent)]"
            >
              {copy.breadcrumbParent}
            </button>
            <span aria-hidden="true" className="text-[var(--app-text-muted)]">
              &gt;
            </span>
            <span className="text-[var(--app-primary-accent)]">
              {copy.breadcrumbCurrent}
            </span>
          </nav>

          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-[28px]">
            {copy.pageTitle}
          </h1>

          <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {canUpdateSettings && (
            <button
              type="button"
              onClick={() => handleSaveActiveSection(activeTab)}
              disabled={uiState !== 'ready' || isSaving || !isActiveTabDirty}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-45"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isSaving ? copy.savingBtn : copy.saveSectionBtn}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content States */}
      {uiState === 'loading' && <SettingsPageSkeleton label={copy.loadingLabel} />}

      {uiState === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-card-bg)] px-6 py-16 text-center shadow-xs"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-[var(--app-text-primary)]">
            {copy.errorTitle}
          </h2>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-muted)]">
            {copy.errorDesc}
          </p>
          <button
            type="button"
            onClick={handleReloadAll}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{copy.retryBtn}</span>
          </button>
        </section>
      )}

      {uiState === 'empty' && (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-card-bg)] px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <FolderOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-[var(--app-text-primary)]">
            {copy.emptyTitle}
          </h2>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-muted)]">
            {copy.emptyDesc}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={handleApplyCepuBaseline}
              className="min-h-[44px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
            >
              {copy.applyBaselineBtn}
            </button>
            <button
              type="button"
              onClick={() => setUiState('ready')}
              className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
            >
              {copy.startFreshBtn}
            </button>
          </div>
        </section>
      )}

      {uiState === 'ready' && (
        <div className="space-y-5">
          {/* Full-Width Horizontal Settings Navigation Bar (Consistent with Reports & Inventory Tabs) */}
          <nav
            aria-label={isId ? 'Kategori Pengaturan Toko' : 'Store Settings Categories'}
            role="tablist"
            className="surface-card flex flex-nowrap items-center gap-1.5 overflow-x-auto rounded-2xl p-1.5"
          >
            {OUTLET_SETTINGS_TABS.map((tab) => {
              const IconComp = TAB_ICON_MAP[tab.icon] || Store;
              const isActive = activeTab === tab.id;
              const isTabDirty = Boolean(dirtyTabsMap[tab.id]);

              return (
                <button
                  key={tab.id}
                  id={`settings-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`settings-panel-${tab.id}`}
                  onClick={() => handleRequestTabSwitch(tab.id)}
                  className={`btn-press inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    isActive
                      ? 'bg-[var(--app-primary)] text-white shadow-xs'
                      : 'text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  <IconComp
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-[var(--app-text-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap">
                    {isId ? tab.labelId : tab.labelEn}
                  </span>
                  {isTabDirty && (
                    <span
                      title={isId ? 'Ada perubahan belum disimpan' : 'Unsaved changes'}
                      aria-label={isId ? 'Belum disimpan' : 'Unsaved'}
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        isActive ? 'bg-white' : 'bg-[var(--app-warning)]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Full-Width Settings Content Canvas */}
          <div
            id={`settings-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`settings-tab-${activeTab}`}
            className="w-full min-w-0"
          >
            <SettingsErrorSummary
              summaryRef={errorSummaryRef}
              title={copy.errorSummaryTitle}
              errors={fieldErrors}
              fieldIdMap={activeFieldIdMap}
            />

            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveActiveSection(activeTab);
              }}
            >
              {activeTab === 'profile' && (
                <OutletProfileSection
                  profile={draftSettings.profile}
                  errors={fieldErrors}
                  onChangeProfile={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, ...patch },
                    }))
                  }
                  onBlurValidate={handleBlurValidate}
                  lang={lang}
                />
              )}

              {activeTab === 'pos_receipt' && (
                <PosReceiptSection
                  profile={draftSettings.profile}
                  owner={draftSettings.owner}
                  pos={draftSettings.pos}
                  receipt={draftSettings.receipt}
                  discount={draftSettings.discount}
                  errors={fieldErrors}
                  onChangePos={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      pos: { ...prev.pos, ...patch },
                    }))
                  }
                  onChangeReceipt={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      receipt: { ...prev.receipt, ...patch },
                    }))
                  }
                  onChangeDiscount={(patch) =>
                    setDraftSettings((prev) => {
                      const nextDiscount = { ...prev.discount, ...patch };
                      return {
                        ...prev,
                        discountEnabled: nextDiscount.enabled !== false,
                        allowCashierManualDiscount:
                          nextDiscount.allowCashierManual !== false,
                        cashierMaxDiscountPercent: nextDiscount.cashierMaxPercent,
                        discount: nextDiscount,
                      };
                    })
                  }
                  onBlurValidate={handleBlurValidate}
                  lang={lang}
                />
              )}

              {activeTab === 'tax_finance' && (
                <TaxBookkeepingSection
                  bookkeeping={draftSettings.bookkeeping}
                  errors={fieldErrors}
                  onChangeBookkeeping={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      bookkeeping: { ...prev.bookkeeping, ...patch },
                    }))
                  }
                  onBlurValidate={handleBlurValidate}
                  lang={lang}
                />
              )}

              {activeTab === 'hardware_alerts' && (
                <HardwareAlertsSection
                  hardware={draftSettings.hardware}
                  notifications={draftSettings.notifications}
                  errors={fieldErrors}
                  onChangeHardware={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      hardware: { ...prev.hardware, ...patch },
                    }))
                  }
                  onChangeNotifications={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      notifications: { ...prev.notifications, ...patch },
                    }))
                  }
                  onSendTestNotification={handleSendTestNotification}
                  onBlurValidate={handleBlurValidate}
                  lang={lang}
                />
              )}

              {activeTab === 'system_backup' && (
                <SystemBackupSection
                  owner={draftSettings.owner}
                  backupOverview={backupOverview}
                  isOwnerRole={isOwnerRole}
                  errors={fieldErrors}
                  darkMode={darkMode}
                  setDarkMode={setDarkMode}
                  lang={lang}
                  setLang={setLang}
                  onChangeOwner={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      owner: { ...prev.owner, ...patch },
                    }))
                  }
                  onChangeSystem={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      system: { ...prev.system, ...patch },
                    }))
                  }
                  onBlurValidate={handleBlurValidate}
                  onExportBackup={handleExportBackup}
                  onDownloadTemplate={handleDownloadTemplate}
                  onRestoreBackup={handleRestoreBackup}
                />
              )}

              {/* Sticky Unsaved Changes Action Bar */}
              {canUpdateSettings && isActiveTabDirty && (
                <div
                  role="region"
                  aria-label={isId ? 'Aksi simpan perubahan' : 'Save changes bar'}
                  className="sticky bottom-4 z-20 mt-6 flex flex-col gap-3 rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-surface-elevated)] p-4 shadow-xl sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2.5 text-xs font-bold text-[var(--app-warning-text)]">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--app-warning)]"
                    />
                    <span>{copy.unsavedBannerText}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDiscardSection(activeTab)}
                      className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-card-bg)]"
                    >
                      {copy.discardBtn}
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                    >
                      {isSaving ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Save className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{isSaving ? copy.savingBtn : copy.saveSectionBtn}</span>
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Page Footer */}
      <footer className="mt-10 flex flex-col gap-3 border-t border-[var(--app-divider)] pt-5 text-xs text-[var(--app-text-muted)] sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-bold text-[var(--app-text-secondary)]">
            {copy.footerBrand}
          </span>{' '}
          {copy.footerCopyright}
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setFooterInfoTopic('guide')}
            className="font-medium hover:text-[var(--app-primary-accent)] hover:underline"
          >
            {copy.footerGuide}
          </button>
          <button
            type="button"
            onClick={() => setFooterInfoTopic('privacy')}
            className="font-medium hover:text-[var(--app-primary-accent)] hover:underline"
          >
            {copy.footerPrivacy}
          </button>
        </div>
      </footer>

      {/* Unsaved Changes Confirmation on Tab Switch */}
      {pendingTabSwitch && (
        <InventoryModalShell
          titleId="unsaved-tab-modal-title"
          title={
            isId ? 'Simpan perubahan sebelum berpindah?' : 'Save changes before switching?'
          }
          maxWidthClass="max-w-md"
          onClose={() => setPendingTabSwitch(null)}
        >
          <div className="space-y-4 text-xs text-[var(--app-text-secondary)]">
            <p className="leading-relaxed">
              {isId
                ? 'Anda memiliki perubahan yang belum disimpan pada bagian pengaturan ini. Pilih untuk menyimpan sekarang atau membuang perubahan tersebut.'
                : 'You have unsaved edits in this settings section. Save them now or discard before switching tabs.'}
            </p>
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={handleConfirmSwitchDiscard}
                className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
              >
                {copy.discardBtn}
              </button>
              <button
                type="button"
                onClick={handleConfirmSwitchSave}
                className="min-h-[42px] rounded-xl bg-[var(--app-primary)] px-4 font-bold text-white hover:bg-[var(--app-primary-hover)]"
              >
                {isId ? 'Simpan & Lanjutkan' : 'Save & Continue'}
              </button>
            </div>
          </div>
        </InventoryModalShell>
      )}

      {/* Footer Info Modal */}
      {footerInfoTopic && footerTopicContent[footerInfoTopic] && (
        <InventoryModalShell
          titleId="settings-footer-info-title"
          title={footerTopicContent[footerInfoTopic].title}
          maxWidthClass="max-w-md"
          onClose={() => setFooterInfoTopic(null)}
        >
          <div className="space-y-4 text-xs text-[var(--app-text-secondary)]">
            <p className="leading-relaxed">
              {footerTopicContent[footerInfoTopic].body}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setFooterInfoTopic(null)}
                className="min-h-[40px] rounded-xl bg-[var(--app-primary)] px-4 py-2 font-bold text-white hover:bg-[var(--app-primary-hover)]"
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
