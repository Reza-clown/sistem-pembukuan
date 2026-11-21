import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import SingleOutletBadge from '../components/layout/SingleOutletBadge';
import UserDirectorySection from '../components/access/UserDirectorySection';
import RoleMatrixSection from '../components/access/RoleMatrixSection';
import SecurityAuditSection from '../components/access/SecurityAuditSection';
import UserAccountEditorModal from '../components/access/UserAccountEditorModal';
import CreateUserModal from '../components/access/CreateUserModal';
import { DASHBOARD_COPY, INITIAL_TOP_MENUS } from '../constants/dashboardData';
import { PERMISSION_ROLES } from '../constants/staffData';
import { getOutletSettings } from '../services/outletSettingsService';
import {
  fetchPermissionCatalog,
  getPermissionAuditLogs,
  getRolePermissionsMatrix,
  getUserPasswordPolicyState,
  hasCustomPermissionOverrides,
  resetStaffPermissionsToRoleDefault,
  resolvePermissionRoleForStaff,
  updateRolePermissionMatrix,
  updateStaffPermissions,
  updateUserPassword,
} from '../services/permissionService';
import {
  createSystemUserAccount,
  fetchStaffDirectory,
  getOutlets,
  getStaffMembers,
  syncStaffPermissionRole,
  updateUserBasicInfo,
} from '../services/staffService';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';

function AccessPageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#151B28]"
          />
        ))}
      </div>
      <div className="h-12 animate-pulse rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#151B28]" />
      <div className="h-[460px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
    </div>
  );
}

const ROUTE_BY_MENU = {
  dashboard: '/dashboard',
  'pos-entry': '/catat-transaksi',
  transactions: '/riwayat-transaksi',
  inventory: '/menu-inventaris',
  suppliers: '/manajemen-supplier',
  staff: '/mitra-gerai-staf',
  reports: '/laporan-keuangan',
  reviews: '/ulasan-kepuasan',
  integrations: '/integrasi-qris-bank',
  'outlet-settings': '/pengaturan-gerai',
  'help-center': '/pusat-bantuan',
};

export default function KelolaHakAksesPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const isId = lang === 'ID';
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;

  const [uiState, setUiState] = useState('ready');
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );
  const [transactions] = useState(() => getRecentTransactions());
  const [outlets] = useState(() => getOutlets());
  const [staffList, setStaffList] = useState(() => getStaffMembers());
  const [dataVersion, setDataVersion] = useState(0);

  const [activeTab, setActiveTab] = useState(() =>
    location.state?.activeTab || 'users',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [editorState, setEditorState] = useState(() => {
    const targetId = location.state?.editUserId;
    if (!targetId) return null;
    return {
      userId: targetId,
      initialTab: location.state?.editorTab || 'basic',
    };
  });
  const [prevLocationKey, setPrevLocationKey] = useState(location.key);
  if (location.key !== prevLocationKey) {
    setPrevLocationKey(location.key);
    if (location.state?.activeTab) {
      setActiveTab(location.state.activeTab);
    }
    if (location.state?.editUserId) {
      setEditorState({
        userId: location.state.editUserId,
        initialTab: location.state.editorTab || 'basic',
      });
    }
  }
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [matrixBusyKey, setMatrixBusyKey] = useState(null);
  const [toastState, setToastState] = useState(null);

  const toastTimerRef = useRef(null);
  const tabRefs = useRef({});

  const showToast = useCallback((message, variant = 'success') => {
    setToastState({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, 4800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const primaryOutlet = outlets[0] || {
    id: 'OUTLET-001',
    name: 'Gerai Produksi Khas Cepu',
  };

  const actorName = useMemo(() => {
    const ownerName = getOutletSettings()?.owner?.name;
    if (ownerName) return ownerName;
    const ownerStaff = staffList.find((m) => m.role === 'owner');
    return ownerStaff?.name || 'Arif Yuridul Firdaus';
  }, [staffList]);

  const syncAll = useCallback(() => {
    setStaffList(getStaffMembers());
    setNotifications(getSharedNotifications());
    setDataVersion((v) => v + 1);
  }, []);

  const reloadAccessWorkspace = useCallback(async () => {
    setUiState('loading');
    try {
      await Promise.all([
        fetchStaffDirectory({ outletId: primaryOutlet.id }),
        fetchPermissionCatalog(),
      ]);
      syncAll();
      setUiState('ready');
    } catch {
      setUiState('error');
    }
  }, [primaryOutlet.id, syncAll]);

  const roleMatrix = useMemo(() => {
    void dataVersion;
    return getRolePermissionsMatrix();
  }, [dataVersion]);

  const auditLogs = useMemo(() => {
    void dataVersion;
    return getPermissionAuditLogs();
  }, [dataVersion]);

  const effectiveUsers = useMemo(
    () => (uiState === 'empty' ? [] : staffList),
    [uiState, staffList],
  );

  const summaryStats = useMemo(() => {
    void dataVersion;
    const total = effectiveUsers.length;
    const active = effectiveUsers.filter((u) => u.status !== 'inactive').length;
    const withEmail = effectiveUsers.filter(
      (u) => String(u.email || '').trim().length > 0,
    ).length;
    const customPerms = effectiveUsers.filter(
      (u) => hasCustomPermissionOverrides(u).isCustom,
    ).length;
    const mustChangePassword = effectiveUsers.filter(
      (u) => getUserPasswordPolicyState(u).mustChangeOnNextLogin,
    ).length;
    return {
      total,
      active,
      inactive: total - active,
      withEmail,
      missingEmail: total - withEmail,
      customPerms,
      mustChangePassword,
    };
  }, [effectiveUsers, dataVersion]);

  const filteredUsers = useMemo(() => {
    void dataVersion;
    const q = searchQuery.trim().toLowerCase();
    return effectiveUsers.filter((user) => {
      if (roleFilter !== 'all') {
        const permRole = resolvePermissionRoleForStaff(user);
        if (permRole !== roleFilter) return false;
      }

      if (statusFilter === 'active' && user.status === 'inactive') return false;
      if (statusFilter === 'inactive' && user.status !== 'inactive') return false;
      if (
        statusFilter === 'missing_email' &&
        String(user.email || '').trim().length > 0
      ) {
        return false;
      }

      if (q) {
        const haystack = [
          user.name,
          user.email,
          user.id,
          user.position,
          user.phone,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [effectiveUsers, searchQuery, roleFilter, statusFilter, dataVersion]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || roleFilter !== 'all' || statusFilter !== 'all',
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const editingUser = useMemo(() => {
    if (!editorState?.userId) return null;
    return staffList.find((u) => u.id === editorState.userId) || null;
  }, [editorState, staffList]);

  const topbarTransactions = useMemo(
    () =>
      transactions.map((trx) => ({
        id: `#${trx.id}`,
        menu: trx.description,
        customer: trx.customerName || trx.paymentLabel,
        cashier: trx.cashierName || actorName,
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [transactions, actorName],
  );

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'access-control') {
      setUiState('ready');
      return;
    }
    const route = ROUTE_BY_MENU[menuId];
    if (route) {
      navigate(route);
      return;
    }
    navigate('/dashboard', { state: { openSection: menuId } });
  };

  const handleCreateUser = async (payload) => {
    const res = await createSystemUserAccount(payload, actorName, lang);
    syncAll();
    setUiState('ready');
    setActiveTab('users');
    setPage(1);
    showToast(
      isId
        ? `Akun ${res.staff.name} (${res.staff.email}) berhasil dibuat.`
        : `Account ${res.staff.name} (${res.staff.email}) created.`,
    );
  };

  const handleSaveBasicInfo = async (staffId, payload) => {
    const res = await updateUserBasicInfo(staffId, payload, actorName, lang);
    syncAll();
    showToast(
      isId
        ? `Informasi dasar akun ${res.staff.name} berhasil diperbarui.`
        : `Basic info updated for ${res.staff.name}.`,
    );
  };

  const handleSavePermissions = async (args) => {
    await updateStaffPermissions({ ...args, actorName });
    syncStaffPermissionRole(args.staffId, args.permissionRole);
    syncAll();
    showToast(
      isId
        ? `Role & permissions untuk ${args.staffName} berhasil diperbarui.`
        : `Role & permissions updated for ${args.staffName}.`,
    );
  };

  const handleResetPermissionsToDefault = async (
    staffId,
    staffName,
    permissionRole,
  ) => {
    await resetStaffPermissionsToRoleDefault(
      staffId,
      staffName,
      permissionRole,
      actorName,
    );
    syncStaffPermissionRole(staffId, permissionRole);
    syncAll();
    showToast(
      isId
        ? `Izin ${staffName} dikembalikan ke default role.`
        : `Permissions reset to role default for ${staffName}.`,
    );
  };

  const handleUpdatePassword = async (args) => {
    await updateUserPassword({ ...args, actorName, lang });
    syncAll();
    showToast(
      isId
        ? `Password akun ${args.staffName} berhasil diperbarui.`
        : `Account password updated for ${args.staffName}.`,
    );
  };

  const handleToggleRoleCapability = async (roleId, capId) => {
    if (roleId === 'owner' && (capId === 'view' || capId === 'staff_management')) {
      showToast(
        isId
          ? 'Izin utama Owner tidak dapat dicabut.'
          : 'Core Owner permissions cannot be revoked.',
        'error',
      );
      return;
    }

    const key = `${roleId}:${capId}`;
    setMatrixBusyKey(key);
    try {
      const currentVal = Boolean(roleMatrix[roleId]?.[capId]);
      await updateRolePermissionMatrix(
        roleId,
        { [capId]: !currentVal },
        actorName,
      );
      syncAll();
      showToast(
        isId
          ? `Matriks izin role "${roleId}" berhasil diperbarui.`
          : `Role "${roleId}" permission updated.`,
      );
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui matriks role.', 'error');
    } finally {
      setMatrixBusyKey(null);
    }
  };

  const mainTabs = [
    {
      id: 'users',
      label: isId
        ? `Manajemen User (${summaryStats.total})`
        : `User Management (${summaryStats.total})`,
    },
    {
      id: 'matrix',
      label: isId
        ? `Matriks Role (${PERMISSION_ROLES.length} Peran)`
        : `Role Matrix (${PERMISSION_ROLES.length} Roles)`,
    },
    {
      id: 'audit',
      label: isId ? 'Audit Trail Keamanan' : 'Security Audit Trail',
    },
  ];

  const handleMainTabKeyDown = (event, idx) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const nextIdx =
      event.key === 'ArrowRight'
        ? (idx + 1) % mainTabs.length
        : (idx - 1 + mainTabs.length) % mainTabs.length;
    const nextTab = mainTabs[nextIdx];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="access-control"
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
      onInspectStaff={(person) =>
        setEditorState({ userId: person.id, initialTab: 'basic' })
      }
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
                className="h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
            )}
            <span>{toastState.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastState(null)}
            aria-label={isId ? 'Tutup notifikasi' : 'Dismiss notification'}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Page Header */}
      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider"
          >
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="text-slate-600 transition-colors hover:text-[#C24615] dark:text-slate-400 dark:hover:text-orange-300"
            >
              {isId ? 'AKUN & SISTEM' : 'ACCOUNT & SYSTEM'}
            </button>
            <span aria-hidden="true" className="text-slate-400">
              &gt;
            </span>
            <span className="text-[#C24615] dark:text-orange-400">
              {isId ? 'KELOLA HAK AKSES' : 'ACCESS CONTROL'}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
              {isId
                ? 'Kelola Hak Akses & Manajemen User'
                : 'Access Control & User Management'}
            </h1>
            <SingleOutletBadge outlet={primaryOutlet} lang={lang} />
          </div>

          <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            {isId
              ? 'Kelola akun pengguna sistem berbasis email, edit informasi dasar, atur role dan permissions RBAC, serta perbarui password login.'
              : 'Manage email-based system user accounts, edit basic info, configure RBAC role and permissions, and rotate login passwords.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615]"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Tambah User Baru' : 'Add New User'}</span>
          </button>
        </div>
      </header>

      {/* Main Content States */}
      {uiState === 'loading' && (
        <AccessPageSkeleton
          label={
            isId
              ? 'Memuat daftar pengguna dan matriks hak akses'
              : 'Loading user directory and access matrix'
          }
        />
      )}

      {uiState === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-16 text-center shadow-xs dark:border-rose-900/50 dark:bg-[#151B28]"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="max-w-md text-base font-bold text-slate-900 dark:text-white">
            {isId
              ? 'Gagal memuat data akun pengguna dan izin akses. Coba muat ulang.'
              : 'Failed to load user accounts and access permissions. Please retry.'}
          </h2>
          <button
            type="button"
            onClick={reloadAccessWorkspace}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Coba Lagi' : 'Retry'}</span>
          </button>
        </section>
      )}

      {(uiState === 'ready' || uiState === 'empty') && (
        <div className="space-y-5">
          {uiState === 'empty' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                {isId
                  ? 'Mode Simulasi Kosong aktif untuk menguji tampilan sebelum akun pengguna ditambahkan.'
                  : 'Empty Simulation Mode active to verify zero-user state.'}
              </span>
              <button
                type="button"
                onClick={() => setUiState('ready')}
                className="min-h-[40px] rounded-xl bg-[#C24615] px-3.5 text-xs font-bold text-white hover:bg-[#D9531E]"
              >
                {isId ? 'Kembalikan Data Demo' : 'Restore Demo Data'}
              </button>
            </div>
          )}

          {/* 3-Metric Real Summary Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-[#151B28]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Akun Pengguna Aktif' : 'Active User Accounts'}
                </p>
                <Users className="h-4 w-4 text-[#C24615]" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                {summaryStats.active}{' '}
                <span className="text-sm font-bold text-slate-500 dark:text-slate-400">
                  / {summaryStats.total}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                {summaryStats.inactive > 0
                  ? isId
                    ? `${summaryStats.inactive} akun nonaktif sementara`
                    : `${summaryStats.inactive} inactive accounts`
                  : isId
                    ? 'Seluruh akun terdaftar berstatus aktif'
                    : 'All registered accounts are active'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-[#151B28]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Role RBAC Sistem' : 'System RBAC Roles'}
                </p>
                <ShieldCheck className="h-4 w-4 text-[#C24615]" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                {PERMISSION_ROLES.length}{' '}
                <span className="text-sm font-bold text-slate-500 dark:text-slate-400">
                  {isId ? 'Peran' : 'Roles'}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                {isId
                  ? `${summaryStats.customPerms} akun memiliki izin kustom`
                  : `${summaryStats.customPerms} accounts with custom permissions`}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-[#151B28]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Akun Siap Login Email' : 'Email Login Ready'}
                </p>
                <Lock className="h-4 w-4 text-[#C24615]" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                {summaryStats.withEmail}{' '}
                <span className="text-sm font-bold text-slate-500 dark:text-slate-400">
                  / {summaryStats.total}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                {summaryStats.missingEmail > 0
                  ? isId
                    ? `${summaryStats.missingEmail} akun belum memiliki email`
                    : `${summaryStats.missingEmail} accounts missing email`
                  : summaryStats.mustChangePassword > 0
                    ? isId
                      ? `${summaryStats.mustChangePassword} akun wajib ganti password`
                      : `${summaryStats.mustChangePassword} accounts must change password`
                    : isId
                      ? 'Semua akun memiliki email login valid'
                      : 'All accounts have valid login email'}
              </p>
            </div>
          </div>

          {/* Least Privilege Security Notice */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-300">
            <Lock
              className="mt-0.5 h-4 w-4 shrink-0 text-[#C24615]"
              aria-hidden="true"
            />
            <p>
              {isId
                ? 'Prinsip Least Privilege: validasi izin dan autentikasi email ditegakkan pada API backend saat integrasi produksi. Mode demo ini meng-hash password via SHA-256 di memori sesi tanpa menulis kredensial mentah ke localStorage.'
                : 'Least Privilege: permissions and email authentication are enforced by the backend API in production. This demo hashes passwords via SHA-256 in volatile session memory without writing raw credentials to localStorage.'}
            </p>
          </div>

          {/* Primary Workspace Tabs */}
          <div
            role="tablist"
            aria-label={isId ? 'Menu kelola hak akses' : 'Access control sections'}
            className="flex flex-wrap gap-2"
          >
            {mainTabs.map((item, idx) => {
              const selected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabRefs.current[item.id] = el;
                  }}
                  id={`access-main-tab-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`access-main-panel-${item.id}`}
                  onClick={() => setActiveTab(item.id)}
                  onKeyDown={(e) => handleMainTabKeyDown(e, idx)}
                  className={`min-h-[44px] rounded-xl px-4 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                    selected
                      ? 'bg-[#C24615] text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Tab Panels */}
          {activeTab === 'users' && (
            <div
              id="access-main-panel-users"
              role="tabpanel"
              aria-labelledby="access-main-tab-users"
            >
              <UserDirectorySection
                users={filteredUsers}
                allUsersCount={effectiveUsers.length}
                page={page}
                pageSize={pageSize}
                onChangePage={setPage}
                searchQuery={searchQuery}
                onChangeSearch={(val) => {
                  setSearchQuery(val);
                  setPage(1);
                }}
                roleFilter={roleFilter}
                onChangeRoleFilter={(val) => {
                  setRoleFilter(val);
                  setPage(1);
                }}
                statusFilter={statusFilter}
                onChangeStatusFilter={(val) => {
                  setStatusFilter(val);
                  setPage(1);
                }}
                hasActiveFilters={hasActiveFilters}
                onResetFilters={handleResetFilters}
                onOpenEditor={(user, initialTab) =>
                  setEditorState({ userId: user.id, initialTab })
                }
                onOpenCreateUser={() => setCreateModalOpen(true)}
                lang={lang}
              />
            </div>
          )}

          {activeTab === 'matrix' && (
            <div
              id="access-main-panel-matrix"
              role="tabpanel"
              aria-labelledby="access-main-tab-matrix"
            >
              <RoleMatrixSection
                roleMatrix={roleMatrix}
                staffList={effectiveUsers}
                onToggleRoleCapability={handleToggleRoleCapability}
                busyKey={matrixBusyKey}
                lang={lang}
              />
            </div>
          )}

          {activeTab === 'audit' && (
            <div
              id="access-main-panel-audit"
              role="tabpanel"
              aria-labelledby="access-main-tab-audit"
            >
              <SecurityAuditSection logs={auditLogs} lang={lang} />
            </div>
          )}
        </div>
      )}

      {/* User Account Editor Modal */}
      {editingUser && (
        <UserAccountEditorModal
          key={`${editingUser.id}-${editorState.initialTab}`}
          user={editingUser}
          allUsers={staffList}
          initialTab={editorState.initialTab}
          roleMatrix={roleMatrix}
          primaryOutlet={primaryOutlet}
          onSaveBasicInfo={handleSaveBasicInfo}
          onSavePermissions={handleSavePermissions}
          onResetPermissionsToDefault={handleResetPermissionsToDefault}
          onUpdatePassword={handleUpdatePassword}
          onClose={() => setEditorState(null)}
          lang={lang}
        />
      )}

      {/* Create User Modal */}
      {createModalOpen && (
        <CreateUserModal
          existingUsers={staffList}
          roleMatrix={roleMatrix}
          onCreateUser={handleCreateUser}
          onClose={() => setCreateModalOpen(false)}
          lang={lang}
        />
      )}
    </DashboardLayout>
  );
}
