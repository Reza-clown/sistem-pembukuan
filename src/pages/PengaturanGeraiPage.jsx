import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCircle2,
  FolderOpen,
  Loader2,
  Percent,
  Receipt,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Store,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import SingleOutletBadge from '../components/layout/SingleOutletBadge';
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
  exportLocalBackupSnapshot,
  getOutletSettings,
  getOutletSettingsAuditLogs,
  resetOutletSettingsToDefault,
  restoreLocalBackupSnapshot,
  saveHardwareAndAlertsSettings,
  saveOutletProfileAndHours,
  saveOwnerAndSystemSettings,
  savePosAndReceiptSettings,
  saveTaxAndBookkeepingSettings,
  sendTestOutletNotification,
} from '../services/outletSettingsService';
import { getProfitLossReport } from '../services/profitLossService';
import {
  getSoundboxDevice,
  testSoundboxVoiceNotification,
  updateSoundboxSettings,
} from '../services/soundboxService';
import { getOutlets, getStaffMembers } from '../services/staffService';
import { getTaxConfig } from '../services/taxService';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import {
  computeTodayScheduleSummary,
  validateHardwareAndAlerts,
  validateOwnerAndSystem,
  validatePosAndReceipt,
  validateProfileAndHours,
  validateTaxAndBookkeeping,
} from '../utils/outletSettingsValidation';

const TAB_ICON_MAP = {
  Store,
  Receipt,
  Percent,
  Bell,
  SlidersHorizontal,
};

function SettingsPageSkeleton({ label }) {
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className="grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      <div className="space-y-2 lg:col-span-3">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#151B28]"
          />
        ))}
      </div>
      <div className="space-y-6 lg:col-span-9">
        <div className="h-[360px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#151B28]" />
        <div className="h-[260px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#151B28]" />
      </div>
    </div>
  );
}

function buildTaxFormFromConfig(cfg) {
  return {
    schemeId: cfg?.schemeId || 'pbjt_restaurant',
    taxNameId: cfg?.taxNameId || 'Pajak Restoran Daerah (PB1)',
    taxNameEn: cfg?.taxNameEn || 'Local Restaurant Tax (PB1)',
    shortCode: cfg?.shortCode || 'PB1',
    ratePct: String(cfg?.ratePct ?? 10),
    taxBaseMode: cfg?.taxBaseMode || 'gross_sales',
    authorityId: cfg?.authorityId || 'Bapenda Kabupaten Blora',
    authorityEn: cfg?.authorityEn || 'Blora Regional Revenue Agency',
    dueDayOfMonth: String(cfg?.dueDayOfMonth ?? 15),
    npwpd: cfg?.npwpd || '',
  };
}

function isTabDirtyCheck(tabId, draftSettings, savedSettings, draftTax, savedTax) {
  if (tabId === 'profile') {
    return (
      JSON.stringify(draftSettings.profile) !== JSON.stringify(savedSettings.profile) ||
      JSON.stringify(draftSettings.operatingHours) !==
        JSON.stringify(savedSettings.operatingHours)
    );
  }
  if (tabId === 'pos_receipt') {
    return (
      JSON.stringify(draftSettings.pos) !== JSON.stringify(savedSettings.pos) ||
      JSON.stringify(draftSettings.receipt) !== JSON.stringify(savedSettings.receipt)
    );
  }
  if (tabId === 'tax_finance') {
    return (
      JSON.stringify(draftTax) !== JSON.stringify(savedTax) ||
      JSON.stringify(draftSettings.taxExtras) !== JSON.stringify(savedSettings.taxExtras) ||
      JSON.stringify(draftSettings.bookkeeping) !==
        JSON.stringify(savedSettings.bookkeeping)
    );
  }
  if (tabId === 'hardware_alerts') {
    return (
      JSON.stringify(draftSettings.hardware) !== JSON.stringify(savedSettings.hardware) ||
      JSON.stringify(draftSettings.notifications) !==
        JSON.stringify(savedSettings.notifications)
    );
  }
  return (
    JSON.stringify(draftSettings.owner) !== JSON.stringify(savedSettings.owner) ||
    draftSettings.system.currencyWithSpace !== savedSettings.system.currencyWithSpace ||
    draftSettings.system.sessionIdleTimeoutMin !==
      savedSettings.system.sessionIdleTimeoutMin
  );
}

export default function PengaturanGeraiPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const location = useLocation();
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
  const [savedTax, setSavedTax] = useState(() => buildTaxFormFromConfig(getTaxConfig()));
  const [draftTax, setDraftTax] = useState(() => buildTaxFormFromConfig(getTaxConfig()));
  const [auditLogs, setAuditLogs] = useState(() => getOutletSettingsAuditLogs());
  const [outlets, setOutlets] = useState(() => getOutlets());
  const [soundboxDevice, setSoundboxDevice] = useState(() => getSoundboxDevice());

  const [staffList] = useState(() => getStaffMembers());
  const [posTransactions] = useState(() => getRecentTransactions());
  const plSummary = useMemo(
    () => getProfitLossReport({ period: 'month', outletId: 'OUTLET-001' }).summary,
    [],
  );

  const [fieldErrors, setFieldErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [pendingTabSwitch, setPendingTabSwitch] = useState(null);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);
  const [toastState, setToastState] = useState(null);

  const toastTimerRef = useRef(null);
  const errorSummaryRef = useRef(null);

  const showToast = useCallback((message, variant = 'success') => {
    setToastState({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastState(null), 4800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const dirtyTabsMap = useMemo(() => {
    const map = {};
    for (const tab of OUTLET_SETTINGS_TABS) {
      map[tab.id] = isTabDirtyCheck(
        tab.id,
        draftSettings,
        savedSettings,
        draftTax,
        savedTax,
      );
    }
    return map;
  }, [draftSettings, savedSettings, draftTax, savedTax]);

  const isActiveTabDirty = Boolean(dirtyTabsMap[activeTab]);

  const activeFieldIdMap = useMemo(
    () => SETTINGS_FIELD_ID_MAPS[activeTab] || SETTINGS_FIELD_ID_MAPS.system_backup,
    [activeTab],
  );

  const validateSection = useCallback(
    (tabId, currentDraft = draftSettings, currentTax = draftTax) => {
      if (tabId === 'profile') {
        return validateProfileAndHours(
          currentDraft.profile,
          currentDraft.operatingHours,
          lang,
        );
      }
      if (tabId === 'pos_receipt') {
        return validatePosAndReceipt(currentDraft.pos, currentDraft.receipt, lang);
      }
      if (tabId === 'tax_finance') {
        return validateTaxAndBookkeeping(
          currentTax,
          currentDraft.taxExtras,
          currentDraft.bookkeeping,
          lang,
        );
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
    [draftSettings, draftTax, lang],
  );

  const handleBlurValidate = useCallback(() => {
    const check = validateSection(activeTab);
    setFieldErrors(check.errors);
  }, [activeTab, validateSection]);

  const handleReloadAll = () => {
    setUiState('loading');
    setTimeout(() => {
      const freshSettings = getOutletSettings();
      const freshTax = buildTaxFormFromConfig(getTaxConfig());
      setSavedSettings(freshSettings);
      setDraftSettings(freshSettings);
      setSavedTax(freshTax);
      setDraftTax(freshTax);
      setAuditLogs(getOutletSettingsAuditLogs());
      setOutlets(getOutlets());
      setSoundboxDevice(getSoundboxDevice());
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
      const actor = savedSettings.owner.name;
      let res;
      if (tabToSave === 'profile') {
        res = await saveOutletProfileAndHours(
          {
            profile: draftSettings.profile,
            operatingHours: draftSettings.operatingHours,
          },
          actor,
          lang,
        );
      } else if (tabToSave === 'pos_receipt') {
        res = await savePosAndReceiptSettings(
          { pos: draftSettings.pos, receipt: draftSettings.receipt },
          actor,
          lang,
        );
      } else if (tabToSave === 'tax_finance') {
        res = await saveTaxAndBookkeepingSettings(
          {
            taxConfig: draftTax,
            taxExtras: draftSettings.taxExtras,
            bookkeeping: draftSettings.bookkeeping,
          },
          actor,
          lang,
        );
        const freshTax = buildTaxFormFromConfig(res.taxConfig);
        setSavedTax(freshTax);
        setDraftTax(freshTax);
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
      setAuditLogs(res.auditLogs);
      setOutlets(getOutlets());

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
          operatingHours: { ...savedSettings.operatingHours },
        };
      }
      if (tabToReset === 'pos_receipt') {
        return {
          ...prev,
          pos: { ...savedSettings.pos },
          receipt: { ...savedSettings.receipt },
        };
      }
      if (tabToReset === 'tax_finance') {
        return {
          ...prev,
          taxExtras: { ...savedSettings.taxExtras },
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
    if (tabToReset === 'tax_finance') {
      setDraftTax({ ...savedTax });
    }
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

  const handleUpdateSoundbox = async (patch) => {
    const res = await updateSoundboxSettings(patch);
    setSoundboxDevice(res.device);
  };

  const handleTestSoundbox = async (deviceId) => {
    const res = await testSoundboxVoiceNotification(deviceId, 148000);
    setSoundboxDevice(res.device);
    showToast(
      isId
        ? 'Simulasi notifikasi suara QRIS dijalankan.'
        : 'Simulated QRIS voice alert triggered.',
    );
    return res;
  };

  const handleSendTestNotification = () => {
    const res = sendTestOutletNotification(savedSettings.owner.name, lang);
    setNotifications(res.notifications);
    setAuditLogs(res.auditLogs);
    showToast(
      isId
        ? 'Tes notifikasi baru telah dikirim ke lonceng Topbar.'
        : 'Test alert delivered to the Topbar notification bell.',
    );
  };

  const handleExportBackup = () => {
    const res = exportLocalBackupSnapshot(savedSettings.owner.name);
    setAuditLogs(res.auditLogs);
    showToast(
      isId
        ? `Backup berhasil diunduh (${res.keyCount} modul -> ${res.filename}).`
        : `Backup downloaded (${res.keyCount} modules -> ${res.filename}).`,
    );
  };

  const handleRestoreBackup = async (parsedJson) => {
    const res = await restoreLocalBackupSnapshot(
      parsedJson,
      savedSettings.owner.name,
      lang,
    );
    const freshTax = buildTaxFormFromConfig(getTaxConfig());
    setSavedSettings(res.settings);
    setDraftSettings(res.settings);
    setSavedTax(freshTax);
    setDraftTax(freshTax);
    setAuditLogs(res.auditLogs);
    setOutlets(getOutlets());
    setSoundboxDevice(getSoundboxDevice());
    setLang(res.settings.system.lang);
    setDarkMode(res.settings.system.darkMode);
    setFieldErrors({});
    showToast(
      isId
        ? `Pemulihan selesai: ${res.restoredKeyCount} modul data dipulihkan.`
        : `Restore completed: ${res.restoredKeyCount} data modules applied.`,
    );
  };

  const handleResetDefaults = async () => {
    const res = await resetOutletSettingsToDefault(savedSettings.owner.name);
    const freshTax = buildTaxFormFromConfig(res.taxConfig);
    setSavedSettings(res.settings);
    setDraftSettings(res.settings);
    setSavedTax(freshTax);
    setDraftTax(freshTax);
    setAuditLogs(res.auditLogs);
    setOutlets(getOutlets());
    setFieldErrors({});
    showToast(
      isId
        ? 'Pengaturan gerai dikembalikan ke standar awal Khas Cepu.'
        : 'Outlet settings reset to Khas Cepu baseline.',
    );
  };

  const handleApplyCepuBaseline = async () => {
    setDraftSettings(INITIAL_OUTLET_SETTINGS);
    setSavedSettings(INITIAL_OUTLET_SETTINGS);
    setUiState('ready');
    showToast(
      isId
        ? 'Konfigurasi standar Gerai Produksi Khas Cepu diterapkan.'
        : 'Khas Cepu Production Outlet baseline applied.',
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

  const activeOutlet = useMemo(
    () => outlets[0] || {
      id: savedSettings.profile.id,
      code: savedSettings.profile.code,
      name: savedSettings.profile.name,
      address: savedSettings.profile.address,
    },
    [outlets, savedSettings.profile],
  );

  const scheduleSummary = useMemo(
    () =>
      computeTodayScheduleSummary(
        draftSettings.profile.operationalStatus,
        draftSettings.operatingHours,
        lang,
      ),
    [draftSettings.profile.operationalStatus, draftSettings.operatingHours, lang],
  );

  const statusPillTone =
    scheduleSummary.tone === 'rose'
      ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300'
      : scheduleSummary.tone === 'amber'
        ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300'
        : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300';

  const statusDotTone =
    scheduleSummary.tone === 'rose'
      ? 'bg-rose-600 dark:bg-rose-400'
      : scheduleSummary.tone === 'amber'
        ? 'bg-amber-500'
        : 'bg-emerald-600 dark:bg-emerald-400';

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Setiap perubahan profil, daftar laci kasir, saldo awal default, dan tarif pajak langsung tersinkron ke halaman Catat Transaksi, Laporan Keuangan, dan struk cetak thermal tanpa perlu muat ulang manual.'
        : 'Changes to outlet profile, cash drawers, default float, and tax rates synchronize automatically across Record Transaction, Financial Reports, and thermal receipts.',
    },
    tax: {
      title: copy.footerTax,
      body: isId
        ? 'Tarif pajak daerah PB1 (10%) atau PPh Final UMKM (0,5%) serta tanggal jatuh tempo SPTPD pada menu ini langsung digunakan sebagai dasar perhitungan pada Laporan Laba Rugi.'
        : 'Regional PB1 tax rates (10%) or SME final tax (0.5%) and SPTPD due dates configured here immediately drive the Profit & Loss tax calculator.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Seluruh preferensi gerai pada mode frontend ini disimpan secara lokal di browser (localStorage). File backup JSON hanya berisi data operasional non-rahasia dan tidak mengekspor kredensial atau password mentah.'
        : 'All outlet preferences in this frontend mode persist locally in browser storage. JSON backup exports operational data only and never includes raw credentials or passwords.',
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
      {/* Toast Notification */}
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
            <span className="text-[#C24615] dark:text-orange-400">
              {copy.breadcrumbCurrent}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
              {copy.pageTitle}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${statusPillTone}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${statusDotTone}`}
                aria-hidden="true"
              />
              <span>
                {scheduleSummary.statusBadge}: {scheduleSummary.detailText}
              </span>
            </span>
            <SingleOutletBadge outlet={activeOutlet} lang={lang} />
          </div>

          <p className="mt-1.5 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSaveActiveSection(activeTab)}
            disabled={uiState !== 'ready' || isSaving || !isActiveTabDirty}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] disabled:opacity-45"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isSaving ? copy.savingBtn : copy.saveSectionBtn}</span>
          </button>
        </div>
      </header>

      {/* Main Content States */}
      {uiState === 'loading' && <SettingsPageSkeleton label={copy.loadingLabel} />}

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
              onClick={handleApplyCepuBaseline}
              className="min-h-[44px] rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
            >
              {copy.applyBaselineBtn}
            </button>
            <button
              type="button"
              onClick={() => setUiState('ready')}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copy.startFreshBtn}
            </button>
          </div>
        </section>
      )}

      {uiState === 'ready' && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Rail Vertical Settings Navigation (Mobile: Horizontal Scrollable Tabs) */}
          <aside className="lg:col-span-3 lg:sticky lg:top-6">
            <nav
              aria-label={isId ? 'Kategori Pengaturan Gerai' : 'Outlet Settings Categories'}
              role="tablist"
              className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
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
                        {isTabDirty && (
                          <span
                            title={isId ? 'Ada perubahan belum disimpan' : 'Unsaved changes'}
                            aria-label={isId ? 'Belum disimpan' : 'Unsaved'}
                            className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 hidden text-[11px] leading-snug text-slate-500 dark:text-slate-400 lg:line-clamp-2">
                        {isId ? tab.descId : tab.descEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Settings Content Canvas */}
          <div
            id={`settings-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`settings-tab-${activeTab}`}
            className="min-w-0 lg:col-span-9"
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
                  operatingHours={draftSettings.operatingHours}
                  errors={fieldErrors}
                  onChangeProfile={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, ...patch },
                    }))
                  }
                  onChangeHours={(nextHours) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      operatingHours: nextHours,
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
                  taxConfig={draftTax}
                  taxExtras={draftSettings.taxExtras}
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
                  onBlurValidate={handleBlurValidate}
                  lang={lang}
                />
              )}

              {activeTab === 'tax_finance' && (
                <TaxBookkeepingSection
                  taxConfig={draftTax}
                  taxExtras={draftSettings.taxExtras}
                  bookkeeping={draftSettings.bookkeeping}
                  plSummary={plSummary}
                  errors={fieldErrors}
                  onChangeTaxConfig={(patch) =>
                    setDraftTax((prev) => ({ ...prev, ...patch }))
                  }
                  onChangeTaxExtras={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      taxExtras: { ...prev.taxExtras, ...patch },
                    }))
                  }
                  onChangeBookkeeping={(patch) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      bookkeeping: { ...prev.bookkeeping, ...patch },
                    }))
                  }
                  onBlurValidate={handleBlurValidate}
                  onNavigateReports={() => navigate('/laporan-keuangan')}
                  onNavigatePayments={() => navigate('/integrasi-qris-bank')}
                  lang={lang}
                />
              )}

              {activeTab === 'hardware_alerts' && (
                <HardwareAlertsSection
                  hardware={draftSettings.hardware}
                  notifications={draftSettings.notifications}
                  soundboxDevice={soundboxDevice}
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
                  onUpdateSoundbox={handleUpdateSoundbox}
                  onTestSoundbox={handleTestSoundbox}
                  onSendTestNotification={handleSendTestNotification}
                  onBlurValidate={handleBlurValidate}
                  onNavigatePayments={() => navigate('/integrasi-qris-bank')}
                  lang={lang}
                />
              )}

              {activeTab === 'system_backup' && (
                <SystemBackupSection
                  owner={draftSettings.owner}
                  system={{ ...draftSettings.system, lang, darkMode }}
                  auditLogs={auditLogs}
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
                  onRestoreBackup={handleRestoreBackup}
                  onResetDefaults={handleResetDefaults}
                  onNavigateAccessControl={() => navigate('/kelola-hak-akses')}
                  onNavigatePayments={() => navigate('/integrasi-qris-bank')}
                  onNavigateSupport={() =>
                    navigate('/pusat-bantuan', { state: { initialTab: 'tickets' } })
                  }
                />
              )}

              {/* Sticky Unsaved Changes Action Bar */}
              {isActiveTabDirty && (
                <div
                  role="region"
                  aria-label={isId ? 'Aksi simpan perubahan' : 'Save changes bar'}
                  className="sticky bottom-4 z-20 mt-6 flex flex-col gap-3 rounded-2xl border border-amber-300 bg-white/95 p-4 shadow-xl dark:border-amber-700/70 dark:bg-[#182032]/95 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500"
                    />
                    <span>{copy.unsavedBannerText}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDiscardSection(activeTab)}
                      className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {copy.discardBtn}
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#C24615] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] disabled:opacity-50"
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
            onClick={() => setFooterInfoTopic('guide')}
            className="font-medium hover:text-[#C24615] hover:underline dark:hover:text-orange-300"
          >
            {copy.footerGuide}
          </button>
          <button
            type="button"
            onClick={() => setFooterInfoTopic('tax')}
            className="font-medium hover:text-[#C24615] hover:underline dark:hover:text-orange-300"
          >
            {copy.footerTax}
          </button>
          <button
            type="button"
            onClick={() => setFooterInfoTopic('privacy')}
            className="font-medium hover:text-[#C24615] hover:underline dark:hover:text-orange-300"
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
          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
            <p className="leading-relaxed">
              {isId
                ? 'Anda memiliki perubahan yang belum disimpan pada bagian pengaturan ini. Pilih untuk menyimpan sekarang atau membuang perubahan tersebut.'
                : 'You have unsaved edits in this settings section. Save them now or discard before switching tabs.'}
            </p>
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={handleConfirmSwitchDiscard}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                {copy.discardBtn}
              </button>
              <button
                type="button"
                onClick={handleConfirmSwitchSave}
                className="min-h-[42px] rounded-xl bg-[#C24615] px-4 font-bold text-white hover:bg-[#D9531E]"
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
