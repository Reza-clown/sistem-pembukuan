import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import SingleOutletBadge from '../components/layout/SingleOutletBadge';
import AddPaymentIntegrationModal from '../components/payments/AddPaymentIntegrationModal';
import ApiSecurityCard from '../components/payments/ApiSecurityCard';
import BankReconciliationModal from '../components/payments/BankReconciliationModal';
import PaymentAccountDetail from '../components/payments/PaymentAccountDetail';
import PaymentAccountTable from '../components/payments/PaymentAccountTable';
import PaymentChannelTabs from '../components/payments/PaymentChannelTabs';
import PaymentFilterBar from '../components/payments/PaymentFilterBar';
import PaymentMutationHistory from '../components/payments/PaymentMutationHistory';
import PaymentSummaryCards from '../components/payments/PaymentSummaryCards';
import {
  MdrCalculatorModal,
  PaymentExportModal,
  PaymentMutationDetailModal,
  SettlementHistoryModal,
} from '../components/payments/SettlementDetailModal';
import SettlementConfigCard from '../components/payments/SettlementConfigCard';
import SettlementModal from '../components/payments/SettlementModal';
import SoundboxStatusCard from '../components/payments/SoundboxStatusCard';
import { DASHBOARD_COPY, INITIAL_TOP_MENUS } from '../constants/dashboardData';
import { PAYMENT_COPY } from '../constants/paymentData';
import {
  getSecurityConfig,
  rotateChannelSecret,
  testWebhookSignature,
  updateIpAllowlist,
  updateWebhookConfig,
} from '../services/credentialService';
import {
  connectPaymentProvider,
  syncPaymentChannel,
  testChannelConnection,
} from '../services/paymentGatewayService';
import {
  calculatePaymentDashboardKpis,
  exportSettlementAndPaymentReport,
  fetchPaymentOverview,
  getPaymentAccounts,
  getPaymentTransactions,
  togglePaymentAccountStatus,
  updatePaymentAccountSettings,
} from '../services/paymentService';
import { getStaffEffectivePermissions } from '../services/permissionService';
import {
  getReconciliationForAccount,
  importBankStatementCsv,
  manualMatchReconciliation,
  runAutoReconciliation,
} from '../services/reconciliationService';
import {
  checkTimedOutSettlementStatus,
  executeManualSettlement,
  getSettlementConfig,
  getSettlements,
  updateSettlementConfig,
} from '../services/settlementService';
import {
  getSoundboxDevice,
  testSoundboxVoiceNotification,
  updateSoundboxSettings,
} from '../services/soundboxService';
import { getOutlets, getStaffMembers } from '../services/staffService';
import {
  addSharedNotification,
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import { formatRupiah } from '../utils/currency';
import { formatWibDateTime } from '../utils/dateFormatter';
import { toRupiahInt } from '../utils/paymentCalculator';
import { isBankAccount, isDigitalChannel } from '../utils/settlementCalculator';

function PaymentsPageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]"
          >
            <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-4 h-7 w-32 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-3 h-3.5 w-36 rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        ))}
      </div>
      <div className="h-12 animate-pulse rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#151B28]" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <div className="h-[430px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
          <div className="h-[260px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
        </div>
        <div className="space-y-5 lg:col-span-4">
          <div className="h-[270px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
          <div className="h-[240px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
          <div className="h-[220px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
        </div>
      </div>
    </div>
  );
}

function FooterInfoDialog({ title, body, closeLabel, onClose }) {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payments-footer-info-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#151B28] sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3
            id="payments-footer-info-title"
            className="text-base font-extrabold text-slate-900 dark:text-white"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {body}
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl bg-[#121621] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function IntegrasiQrisBankPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const isId = lang === 'ID';
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const copy = PAYMENT_COPY[lang] || PAYMENT_COPY.ID;

  const [uiState, setUiState] = useState('ready');
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );

  const [outlets] = useState(() => getOutlets());
  const activeOutletId = 'OUTLET-001';
  const [staffList] = useState(() => getStaffMembers());
  const [posTransactions] = useState(() => getRecentTransactions());

  const [accounts, setAccounts] = useState(() => getPaymentAccounts());
  const [paymentTransactions, setPaymentTransactions] = useState(() =>
    getPaymentTransactions(),
  );
  const [settlementConfig, setSettlementConfig] = useState(() =>
    getSettlementConfig(),
  );
  const [settlements, setSettlements] = useState(() => getSettlements());
  const [soundboxDevice, setSoundboxDevice] = useState(() =>
    getSoundboxDevice(),
  );
  const [securityConfig, setSecurityConfig] = useState(() =>
    getSecurityConfig(),
  );

  // Filters & Pagination
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [accountTypeFilter, setAccountTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('balance_desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Modals & Drawers
  const [detailState, setDetailState] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [manualWithdrawOpen, setManualWithdrawOpen] = useState(false);
  const [reconModalAccountId, setReconModalAccountId] = useState(null);
  const [reconState, setReconState] = useState(null);
  const [selectedMutation, setSelectedMutation] = useState(null);
  const [mdrCalcOpen, setMdrCalcOpen] = useState(false);
  const [settlementHistoryOpen, setSettlementHistoryOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);
  const [toastState, setToastState] = useState(null);

  const toastTimerRef = useRef(null);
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

  const actorStaff = useMemo(
    () => staffList.find((m) => m.role === 'owner') || staffList[0],
    [staffList],
  );
  const actorPermissions = useMemo(
    () => getStaffEffectivePermissions(actorStaff),
    [actorStaff],
  );
  const canManage = Boolean(actorPermissions.create || actorPermissions.update);
  const canExport = Boolean(actorPermissions.export);
  const canWithdraw = Boolean(
    actorPermissions.financial_access && actorPermissions.approve,
  );

  const activeOutlet = useMemo(
    () => outlets.find((o) => o.id === activeOutletId) || outlets[0],
    [outlets, activeOutletId],
  );

  const isEmptySimulation = uiState === 'empty';
  const effectiveAccounts = useMemo(
    () => (isEmptySimulation ? [] : accounts),
    [isEmptySimulation, accounts],
  );
  const effectiveTransactions = useMemo(
    () => (isEmptySimulation ? [] : paymentTransactions),
    [isEmptySimulation, paymentTransactions],
  );
  const effectiveSettlements = useMemo(
    () => (isEmptySimulation ? [] : settlements),
    [isEmptySimulation, settlements],
  );

  const kpis = useMemo(
    () =>
      calculatePaymentDashboardKpis(
        effectiveAccounts,
        effectiveTransactions,
        effectiveSettlements,
      ),
    [effectiveAccounts, effectiveTransactions, effectiveSettlements],
  );

  const tabCounts = useMemo(
    () => ({
      all: effectiveAccounts.length,
      digital: effectiveAccounts.filter(isDigitalChannel).length,
      bank: effectiveAccounts.filter(isBankAccount).length,
    }),
    [effectiveAccounts],
  );

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = effectiveAccounts.filter((acc) => {
      if (activeTab === 'digital' && !isDigitalChannel(acc)) return false;
      if (activeTab === 'bank' && !isBankAccount(acc)) return false;
      if (accountTypeFilter !== 'all') {
        const matchesType =
          acc.accountType === accountTypeFilter || acc.subType === accountTypeFilter;
        if (!matchesType) return false;
      }
      if (statusFilter !== 'all' && acc.status !== statusFilter) return false;
      if (q) {
        const searchable = [
          acc.accountName,
          acc.providerName,
          acc.maskedAccountNumber,
          acc.maskedMerchantId,
          acc.merchantId,
          acc.terminalId,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'balance_asc') {
        return toRupiahInt(a.balance?.available) - toRupiahInt(b.balance?.available);
      }
      if (sortBy === 'name_asc') {
        return String(a.accountName).localeCompare(String(b.accountName));
      }
      if (sortBy === 'settlement_desc') {
        return (
          new Date(b.lastSyncedAt || 0).getTime() -
          new Date(a.lastSyncedAt || 0).getTime()
        );
      }
      if (sortBy === 'mdr_desc') {
        return toRupiahInt(b.fees?.mdrRateBps) - toRupiahInt(a.fees?.mdrRateBps);
      }
      return toRupiahInt(b.balance?.available) - toRupiahInt(a.balance?.available);
    });
    return sorted;
  }, [
    effectiveAccounts,
    activeTab,
    accountTypeFilter,
    statusFilter,
    searchQuery,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedAccounts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAccounts.slice(start, start + pageSize);
  }, [filteredAccounts, safePage, pageSize]);

  const defaultReconAccountId = useMemo(
    () => effectiveAccounts.find(isBankAccount)?.id || 'PAY-002',
    [effectiveAccounts],
  );
  const unreconciledCount = useMemo(() => {
    if (isEmptySimulation) return 0;
    const snap = getReconciliationForAccount(defaultReconAccountId, posTransactions);
    return (
      (snap.summary?.counts?.unmatched || 0) +
      (snap.summary?.counts?.requires_review || 0) +
      (snap.summary?.counts?.partially_matched || 0)
    );
  }, [isEmptySimulation, defaultReconAccountId, posTransactions]);

  const disruptedAccounts = useMemo(
    () =>
      effectiveAccounts.filter(
        (a) => a.status === 'disrupted' || Boolean(a.lastErrorSafe),
      ),
    [effectiveAccounts],
  );

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      activeTab !== 'all' ||
      accountTypeFilter !== 'all' ||
      statusFilter !== 'all' ||
      sortBy !== 'balance_desc',
  );

  const handleResetFilters = () => {
    setActiveTab('all');
    setSearchQuery('');
    setAccountTypeFilter('all');
    setStatusFilter('all');
    setSortBy('balance_desc');
    setPage(1);
  };

  const reloadAllData = useCallback(async () => {
    setUiState('loading');
    try {
      const overview = await fetchPaymentOverview();
      setAccounts(overview.accounts);
      setPaymentTransactions(overview.transactions);
      setSettlementConfig(getSettlementConfig());
      setSettlements(getSettlements());
      setSoundboxDevice(getSoundboxDevice());
      setSecurityConfig(getSecurityConfig());
      setNotifications(getSharedNotifications());
      setUiState('ready');
    } catch {
      setUiState('error');
    }
  }, []);

  const handleOpenReconciliation = (accountId = defaultReconAccountId) => {
    const targetId =
      accountId && accounts.some((a) => a.id === accountId && isBankAccount(a))
        ? accountId
        : defaultReconAccountId;
    setReconModalAccountId(targetId);
    setReconState(getReconciliationForAccount(targetId, posTransactions));
  };

  const handleSelectReconAccount = (accountId) => {
    setReconModalAccountId(accountId);
    setReconState(getReconciliationForAccount(accountId, posTransactions));
  };

  const handleSyncChannel = async (account) => {
    const res = await syncPaymentChannel(account.id);
    setAccounts(res.accounts);
    showToast(
      isId
        ? `Sinkronisasi simulasi ${account.accountName} berhasil.`
        : `Simulated sync for ${account.accountName} completed.`,
    );
    return res;
  };

  const handleTestConnection = async (account) => {
    const res = await testChannelConnection(account.id);
    if (res.accounts) setAccounts(res.accounts);
    showToast(
      res.ok
        ? isId
          ? `Koneksi ${account.accountName} berhasil diuji (${res.latencyMs}ms).`
          : `${account.accountName} connection tested (${res.latencyMs}ms).`
        : res.safeError,
      res.ok ? 'success' : 'error',
    );
    return res;
  };

  const handleToggleStatus = async (account) => {
    const res = await togglePaymentAccountStatus(account.id);
    setAccounts(res.accounts);
    showToast(
      isId
        ? `Status ${res.account.accountName} diubah menjadi ${res.account.statusBadgeId}.`
        : `${res.account.accountName} status updated to ${res.account.statusBadgeEn}.`,
    );
  };

  const handleSaveChannelSettings = async (accountId, patch) => {
    const res = await updatePaymentAccountSettings(accountId, patch);
    setAccounts(res.accounts);
    showToast(
      isId
        ? `Pengaturan ${res.account.accountName} berhasil diperbarui.`
        : `Updated settings for ${res.account.accountName}.`,
    );
  };

  const handleConnectProvider = async (wizardPayload) => {
    const res = await connectPaymentProvider(wizardPayload, actorStaff?.name);
    setAccounts(res.accounts);
    setSecurityConfig(getSecurityConfig());
    if (uiState === 'empty') setUiState('ready');
    showToast(
      isId
        ? `Akun "${res.account.accountName}" berhasil dikonfigurasi.`
        : `Account "${res.account.accountName}" configured.`,
    );
  };

  const handleUpdateSettlementConfig = async (patch) => {
    const res = await updateSettlementConfig(patch, actorStaff);
    setSettlementConfig(res.config);
    showToast(
      isId
        ? 'Konfigurasi auto-settlement berhasil diperbarui.'
        : 'Auto-settlement configuration updated.',
    );
  };

  const handleExecuteWithdrawal = async (request) => {
    const res = await executeManualSettlement(request, actorStaff);
    if (res.accounts) setAccounts(res.accounts);
    if (res.settlements) setSettlements(res.settlements);
    if (res.transactions) setPaymentTransactions(res.transactions);

    const nextNotifs = addSharedNotification({
      id: `notif-set-${Date.now()}`,
      titleId: res.timedOut
        ? `Penarikan Menunggu Konfirmasi: ${res.settlement.id}`
        : `Simulasi Penarikan Berhasil: ${res.settlement.id}`,
      titleEn: res.timedOut
        ? `Withdrawal Pending Verification: ${res.settlement.id}`
        : `Demo Withdrawal Logged: ${res.settlement.id}`,
      descId: `${formatRupiah(res.settlement.netAmount, true)} -> ${res.settlement.destinationAccountName} (Demo).`,
      descEn: `${formatRupiah(res.settlement.netAmount, true)} -> ${res.settlement.destinationAccountName} (Demo).`,
      timeId: 'Baru saja',
      timeEn: 'Just now',
      unread: true,
      type: res.timedOut ? 'warning' : 'info',
    });
    setNotifications(nextNotifs);

    showToast(
      res.timedOut
        ? isId
          ? 'Timeout gateway disimulasikan. Status disimpan sebagai Unknown.'
          : 'Simulated timeout saved with Unknown status.'
        : isId
          ? `Simulasi settlement ${res.settlement.id} berhasil dicatat.`
          : `Demo settlement ${res.settlement.id} recorded.`,
      res.timedOut ? 'error' : 'success',
    );
    return res;
  };

  const handleCheckTimedOutStatus = async (settlementId) => {
    const res = await checkTimedOutSettlementStatus(settlementId);
    setSettlements(res.settlements);
    setAccounts(res.accounts);
    showToast(
      isId
        ? `Settlement ${settlementId} dikonfirmasi berhasil oleh pengecekan provider.`
        : `Settlement ${settlementId} confirmed succeeded by provider status check.`,
    );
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
        : 'Simulated QRIS voice notification triggered.',
    );
    return res;
  };

  const handleRunAutoRecon = async (accountId) => {
    const res = await runAutoReconciliation(accountId, posTransactions);
    setReconState(res);
    showToast(
      isId
        ? 'Rekonsiliasi otomatis selesai dijalankan.'
        : 'Auto-reconciliation completed.',
    );
  };

  const handleImportCsvRecon = async (accountId, csvText) => {
    const res = await importBankStatementCsv(
      accountId,
      csvText,
      posTransactions,
      actorStaff?.name,
    );
    setReconState(res);
    if (res.accounts) setAccounts(res.accounts);
    showToast(
      isId
        ? `Rekonsiliasi berhasil: ${res.importedCount} baris mutasi diimpor.`
        : `Reconciliation succeeded: ${res.importedCount} statement rows imported.`,
    );
    return res;
  };

  const handleManualMatchRecon = async (payload) => {
    const res = await manualMatchReconciliation({
      ...payload,
      transactions: posTransactions,
      actorName: actorStaff?.name,
    });
    setReconState((prev) =>
      prev ? { ...prev, results: res.results, summary: res.summary } : prev,
    );
    showToast(
      isId ? 'Status rekonsiliasi diperbarui.' : 'Reconciliation item verified.',
    );
  };

  const handleRunExport = async (format) => {
    const res = exportSettlementAndPaymentReport({
      format,
      accounts,
      transactions: paymentTransactions,
      settlements,
      channelTab: activeTab,
      accountTypeFilter,
      lang,
      permissions: actorPermissions,
    });
    showToast(
      isId
        ? `Ekspor berhasil: ${res.exportedCount} baris diunduh (${res.filename}).`
        : `Export succeeded: ${res.exportedCount} rows downloaded (${res.filename}).`,
    );
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'integrations') {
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
    if (menuId === 'outlet-settings') {
      navigate('/pengaturan-gerai');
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
        cashier: trx.cashierName || actorStaff?.name || 'Arif Yuridul Firdaus',
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [posTransactions, actorStaff],
  );

  const activeDetailAccount = detailState
    ? accounts.find((a) => a.id === detailState.accountId) || null
    : null;

  const gatewayStatusPill =
    kpis.gateways.activeCount === 0
      ? {
          cls: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
          dot: 'bg-slate-400',
          label: copy.statusGatewayOffline,
        }
      : kpis.gateways.disruptedCount > 0
        ? {
            cls: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
            dot: 'bg-amber-500',
            label: copy.statusGatewayDisrupted,
          }
        : {
            cls: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300',
            dot: 'bg-emerald-600 dark:bg-emerald-400',
            label: copy.statusGatewayOnline,
          };

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Settlement H+0 otomatis diproses setiap malam pukul 23:00 WIB hanya untuk saldo berstatus Available yang memenuhi batas minimum. Saldo Pending dan Processing tetap menunggu konfirmasi provider.'
        : 'H+0 auto-settlement executes nightly at 23:00 WIB only for Available balances above the minimum threshold. Pending and Processing funds await provider confirmation.',
    },
    tax: {
      title: copy.footerTax,
      body: isId
        ? 'Setiap potongan MDR dan biaya transfer dicatat terpisah dari omzet bruto sehingga laporan laba rugi dan setoran PB1 tetap menghitung dasar penjualan bruto tanpa pengurangan ganda.'
        : 'MDR deductions and transfer fees are recorded separately from gross revenue so profit/loss and PB1 tax reports avoid double-counting.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Nomor rekening bisnis selalu ditampilkan dalam format ter-masking (contoh: 8820-****-33). API key, client secret, dan signing secret tidak pernah disimpan di penyimpanan browser.'
        : 'Bank account numbers are always displayed masked (e.g. 8820-****-33). API keys, client secrets, and signing secrets are never persisted in browser storage.',
    },
  };

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="integrations"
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
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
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
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${gatewayStatusPill.cls}`}
            >
              <span className={`h-2 w-2 rounded-full ${gatewayStatusPill.dot}`} aria-hidden="true" />
              <span>{gatewayStatusPill.label}</span>
            </span>
            <SingleOutletBadge outlet={activeOutlet} lang={lang} />
          </div>

          <p className="mt-1.5 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            disabled={uiState === 'loading' || uiState === 'error' || !canExport}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-50 dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4 text-slate-500 dark:text-slate-300" aria-hidden="true" />
            <span>{copy.exportBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            disabled={uiState === 'loading' || uiState === 'error' || !canManage}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{copy.addIntegrationBtn}</span>
          </button>
        </div>
      </header>

      {/* Main Content States */}
      {uiState === 'loading' && (
        <PaymentsPageSkeleton
          label={isId ? 'Memuat integrasi QRIS dan bank' : 'Loading QRIS & bank integration'}
        />
      )}

      {uiState === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-16 text-center shadow-xs dark:border-rose-900/50 dark:bg-[#151B28]"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="max-w-md text-base font-bold text-slate-900 dark:text-white">
            {copy.errorMessage}
          </h2>
          <button
            type="button"
            onClick={reloadAllData}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{copy.retryBtn}</span>
          </button>
        </section>
      )}

      {(uiState === 'ready' || uiState === 'empty') && (
        <div className="space-y-5">
          {uiState === 'empty' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                {isId
                  ? 'Mode Simulasi Kosong aktif untuk memverifikasi tampilan sebelum ada akun bank atau gateway terhubung.'
                  : 'Empty Simulation Mode active to verify the screen before connecting any bank or gateway.'}
              </span>
              <button
                type="button"
                onClick={() => setUiState('ready')}
                className="min-h-[36px] rounded-xl bg-[#C24615] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D9531E]"
              >
                {isId ? 'Kembalikan Data Demo' : 'Restore Demo Data'}
              </button>
            </div>
          )}

          {/* Integration Error Banner (if any provider failed) */}
          {disruptedAccounts.length > 0 && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-xs dark:border-rose-900/60 dark:bg-rose-950/40"
            >
              <div className="flex items-start gap-2.5 text-rose-900 dark:text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <div>
                  <p className="font-extrabold">
                    {disruptedAccounts[0].providerName} ({disruptedAccounts[0].accountName})
                  </p>
                  <p className="mt-0.5 text-[11px]">
                    {disruptedAccounts[0].lastErrorSafe ||
                      (isId ? 'Gangguan koneksi endpoint.' : 'Endpoint connection issue.')}{' '}
                    • {isId ? 'Sinkron terakhir:' : 'Last sync:'}{' '}
                    {formatWibDateTime(disruptedAccounts[0].lastSyncedAt, lang)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleTestConnection(disruptedAccounts[0])}
                className="min-h-[36px] rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                {isId ? 'Uji Ulang' : 'Retry Test'}
              </button>
            </div>
          )}

          {/* 4 KPI Summary Cards */}
          <PaymentSummaryCards
            kpis={kpis}
            onOpenMdrCalculator={() => setMdrCalcOpen(true)}
            onOpenSettlementHistory={() => setSettlementHistoryOpen(true)}
            lang={lang}
            copy={copy}
          />

          {/* Channel Tabs */}
          <PaymentChannelTabs
            activeTab={activeTab}
            onSelectTab={(nextTab) => {
              setActiveTab(nextTab);
              setPage(1);
            }}
            tabCounts={tabCounts}
            unreconciledCount={unreconciledCount}
            onOpenReconciliation={() => handleOpenReconciliation(defaultReconAccountId)}
            onOpenMdrCalculator={() => setMdrCalcOpen(true)}
            lang={lang}
            copy={copy}
          />

          {/* Search & Multi-Filter Toolbar */}
          <PaymentFilterBar
            searchQuery={searchQuery}
            onChangeSearch={(val) => {
              setSearchQuery(val);
              setPage(1);
            }}
            accountTypeFilter={accountTypeFilter}
            onChangeAccountTypeFilter={(val) => {
              setAccountTypeFilter(val);
              setPage(1);
            }}
            statusFilter={statusFilter}
            onChangeStatusFilter={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            sortBy={sortBy}
            onChangeSortBy={(val) => {
              setSortBy(val);
              setPage(1);
            }}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
            lang={lang}
            copy={copy}
          />

          {/* Two-Column Workspace: 8 Cols Main Content + 4 Cols Right Sidebar */}
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-8">
              <PaymentAccountTable
                rows={paginatedAccounts}
                allAccountsCount={effectiveAccounts.length}
                activeChannelCount={kpis.gateways.activeCount}
                totalEntries={filteredAccounts.length}
                page={safePage}
                pageSize={pageSize}
                totalPages={totalPages}
                onChangePage={(p) => setPage(Math.max(1, Math.min(totalPages, p)))}
                onChangePageSize={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
                onViewDetail={(acc) =>
                  setDetailState({ accountId: acc.id, editMode: false })
                }
                onSyncChannel={handleSyncChannel}
                onViewMutations={(acc) => handleOpenReconciliation(acc.id)}
                onViewSettlements={() => setSettlementHistoryOpen(true)}
                onEditSettings={(acc) =>
                  setDetailState({ accountId: acc.id, editMode: true })
                }
                onTestConnection={handleTestConnection}
                onToggleStatus={handleToggleStatus}
                onClearFilters={handleResetFilters}
                onOpenAddIntegration={() => setAddModalOpen(true)}
                canManage={canManage}
                lang={lang}
                copy={copy}
              />

              <PaymentMutationHistory
                transactions={effectiveTransactions}
                onSelectTransaction={(tx) => setSelectedMutation(tx)}
                lang={lang}
                copy={copy}
              />
            </div>

            <aside
              aria-label={
                isId
                  ? 'Konfigurasi Settlement, Soundbox 4G & Keamanan API'
                  : 'Settlement Config, 4G Soundbox & API Security'
              }
              className="space-y-5 lg:col-span-4"
            >
              <SettlementConfigCard
                accounts={effectiveAccounts}
                settlementConfig={settlementConfig}
                onUpdateConfig={handleUpdateSettlementConfig}
                onOpenManualWithdraw={() => setManualWithdrawOpen(true)}
                canManage={canManage}
                lang={lang}
                copy={copy}
              />

              <SoundboxStatusCard
                device={soundboxDevice}
                onUpdateSettings={handleUpdateSoundbox}
                onTestAudio={handleTestSoundbox}
                canManage={canManage}
                lang={lang}
                copy={copy}
              />

              <ApiSecurityCard
                securityConfig={securityConfig}
                accounts={effectiveAccounts}
                canManage={canManage}
                onRotateSecret={async (accId) => {
                  const res = await rotateChannelSecret(accId, actorStaff?.name);
                  setSecurityConfig(res.config);
                }}
                onUpdateIpAllowlist={async (ips) => {
                  const cfg = await updateIpAllowlist(ips, actorStaff?.name);
                  setSecurityConfig(cfg);
                }}
                onUpdateWebhook={async (patch) => {
                  const cfg = await updateWebhookConfig(patch, actorStaff?.name);
                  setSecurityConfig(cfg);
                }}
                onTestSignature={async () => {
                  const res = await testWebhookSignature(actorStaff?.name);
                  setSecurityConfig(res.config);
                }}
                lang={lang}
                copy={copy}
              />
            </aside>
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

      {/* Modals & Drawers */}
      {activeDetailAccount && (
        <PaymentAccountDetail
          key={`${activeDetailAccount.id}-${detailState.editMode}`}
          account={activeDetailAccount}
          allAccounts={accounts}
          transactions={paymentTransactions}
          settlements={settlements}
          initialEditMode={detailState.editMode}
          canManage={canManage}
          onClose={() => setDetailState(null)}
          onSyncChannel={handleSyncChannel}
          onTestConnection={handleTestConnection}
          onViewMutations={(acc) => {
            setDetailState(null);
            handleOpenReconciliation(acc.id);
          }}
          onViewSettlements={() => {
            setDetailState(null);
            setSettlementHistoryOpen(true);
          }}
          onSaveSettings={handleSaveChannelSettings}
          onToggleStatus={handleToggleStatus}
          lang={lang}
        />
      )}

      {addModalOpen && (
        <AddPaymentIntegrationModal
          onConnectProvider={handleConnectProvider}
          onClose={() => setAddModalOpen(false)}
          lang={lang}
        />
      )}

      {manualWithdrawOpen && (
        <SettlementModal
          accounts={accounts}
          settlements={settlements}
          defaultDestinationId={settlementConfig.destinationAccountId}
          canWithdraw={canWithdraw}
          onExecuteWithdrawal={handleExecuteWithdrawal}
          onCheckTimedOutStatus={handleCheckTimedOutStatus}
          onClose={() => setManualWithdrawOpen(false)}
          lang={lang}
        />
      )}

      {reconModalAccountId && reconState && (
        <BankReconciliationModal
          accounts={accounts}
          initialAccountId={reconModalAccountId}
          reconciliationState={reconState}
          onSelectAccount={handleSelectReconAccount}
          onRunAutoMatch={handleRunAutoRecon}
          onImportStatementCsv={handleImportCsvRecon}
          onManualMatch={handleManualMatchRecon}
          onClose={() => setReconModalAccountId(null)}
          lang={lang}
        />
      )}

      {selectedMutation && (
        <PaymentMutationDetailModal
          transaction={selectedMutation}
          accounts={accounts}
          onClose={() => setSelectedMutation(null)}
          lang={lang}
        />
      )}

      {mdrCalcOpen && (
        <MdrCalculatorModal
          accounts={accounts}
          feeSummary={kpis.fees}
          onClose={() => setMdrCalcOpen(false)}
          lang={lang}
        />
      )}

      {settlementHistoryOpen && (
        <SettlementHistoryModal
          settlements={settlements}
          onCheckTimedOutStatus={handleCheckTimedOutStatus}
          onClose={() => setSettlementHistoryOpen(false)}
          lang={lang}
        />
      )}

      {exportModalOpen && (
        <PaymentExportModal
          onRunExport={handleRunExport}
          onClose={() => setExportModalOpen(false)}
          activeChannelTab={activeTab}
          activeTypeFilter={accountTypeFilter}
          totalRowsCount={paymentTransactions.length}
          lang={lang}
        />
      )}

      {footerInfoTopic && footerTopicContent[footerInfoTopic] && (
        <FooterInfoDialog
          title={footerTopicContent[footerInfoTopic].title}
          body={footerTopicContent[footerInfoTopic].body}
          closeLabel={copy.closeBtn}
          onClose={() => setFooterInfoTopic(null)}
        />
      )}
    </DashboardLayout>
  );
}
