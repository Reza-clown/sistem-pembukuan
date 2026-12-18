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
import { PERMISSION_ROLES, normalizeRoleKey } from '../constants/permissions';
import { useAuth } from '../context/authStore';
import { getActiveActorName } from '../utils/userIdentity';
import { DATA_SYNC_EVENT } from '../lib/workspaceSync';
import {
  isSupabaseConfigured,
  supabase,
  translateErrorMessage,
} from '../lib/supabaseClient';
import {
  forceRedirectToLogin,
  getFriendlyPageErrorMessage,
  isSessionExpiredError,
  retryWithSessionCheck,
} from '../utils/authSession';
import {
  approveUserAccountByOwner,
  createSystemUserAccount,
  fetchAccessControlDirectory,
  getAccessControlUsers,
  getPermissionAuditLogs,
  getRolePermissionsMatrix,
  getStoreProfileSummary,
  getUserPasswordPolicyState,
  hasCustomPermissionOverrides,
  resetStaffPermissionsToRoleDefault,
  resolvePermissionRoleForStaff,
  sendUserPasswordResetEmail,
  updateRolePermissionMatrix,
  updateStaffPermissions,
  updateUserBasicInfo,
  updateUserPassword,
} from '../services/permissionService';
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
            className="h-24 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4"
          />
        ))}
      </div>
      <div className="h-12 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3" />
      <div className="h-[460px] animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5" />
    </div>
  );
}

const ROUTE_BY_MENU = {
  dashboard: '/dashboard',
  'pos-entry': '/catat-transaksi',
  transactions: '/riwayat-transaksi',
  customers: '/pelanggan',
  inventory: '/menu-inventaris',
  reports: '/laporan-keuangan',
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
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;

  const [fetchStatus, setFetchStatus] = useState('ready');
  const [fetchErrorMessage, setFetchErrorMessage] = useState('');
  const [isRetryingSession, setIsRetryingSession] = useState(false);
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );
  const [transactions] = useState(() => getRecentTransactions());
  const [storeProfile, setStoreProfile] = useState(() => getStoreProfileSummary());
  const [staffList, setStaffList] = useState(() => getAccessControlUsers());
  const [dataVersion, setDataVersion] = useState(0);

  const [activeTab, setActiveTab] = useState(() =>
    location.state?.activeTab || 'users',
  );
  const [searchQuery, setSearchQuery] = useState(
    () => location.state?.searchQuery || '',
  );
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
    if (location.state?.searchQuery !== undefined) {
      setSearchQuery(location.state.searchQuery || '');
      setPage(1);
    }
    if (location.state?.editUserId) {
      setEditorState({
        userId: location.state.editUserId,
        initialTab: location.state.editorTab || 'basic',
      });
    }
  }
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [approvingUserId, setApprovingUserId] = useState(null);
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

  const { userIdentity, session } = useAuth();
  const isOwnerRole =
    normalizeRoleKey(userIdentity?.roleId || session?.role || 'cashier') === 'owner';

  const actorName = useMemo(() => {
    if (userIdentity?.name) return userIdentity.name;
    const ownerStaff = staffList.find((m) => m.role === 'owner');
    return ownerStaff?.name || getActiveActorName();
  }, [userIdentity, staffList]);

  const syncAll = useCallback(() => {
    setStoreProfile(getStoreProfileSummary());
    setStaffList(getAccessControlUsers());
    setNotifications(getSharedNotifications());
    setDataVersion((v) => v + 1);
  }, []);

  const reloadAccessWorkspace = useCallback(async () => {
    await retryWithSessionCheck({
      setRetrying: setIsRetryingSession,
      lang,
      context: 'Hak Akses Retry',
      fallbackError: isId
        ? 'Gagal memuat data akun pengguna dan izin akses. Coba muat ulang.'
        : 'Failed to load user accounts and access permissions. Please retry.',
      onValid: async () => {
        setFetchErrorMessage('');
        setFetchStatus('loading');
        await fetchAccessControlDirectory();
        syncAll();
        setFetchStatus('ready');
      },
      onError: (friendlyMessage) => {
        setFetchErrorMessage(friendlyMessage);
        setFetchStatus('error');
      },
    });
  }, [lang, isId, syncAll]);

  useEffect(() => {
    void fetchAccessControlDirectory()
      .then(() => {
        setFetchErrorMessage('');
        syncAll();
      })
      .catch((err) => {
        if (isSessionExpiredError(err)) {
          void forceRedirectToLogin('session_expired');
          return;
        }
        const currentLang = langRef.current;
        setFetchErrorMessage(
          getFriendlyPageErrorMessage(err, {
            lang: currentLang,
            fallback:
              currentLang !== 'EN'
                ? 'Gagal memuat data akun pengguna dan izin akses. Coba muat ulang.'
                : 'Failed to load user accounts and access permissions. Please retry.',
            context: 'Hak Akses Load',
          }),
        );
      });

    const handleSync = () => syncAll();
    window.addEventListener(DATA_SYNC_EVENT, handleSync);

    let realtimeTimerId = null;
    let profilesChannel = null;

    if (isSupabaseConfigured && supabase) {
      const scheduleDirectoryRefresh = () => {
        if (realtimeTimerId) {
          window.clearTimeout(realtimeTimerId);
        }
        realtimeTimerId = window.setTimeout(() => {
          realtimeTimerId = null;
          void fetchAccessControlDirectory()
            .then(() => {
              syncAll();
            })
            .catch(() => {});
        }, 280);
      };

      profilesChannel = supabase
        .channel('profiles-realtime-sync')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'profiles',
          },
          scheduleDirectoryRefresh,
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'roles',
          },
          scheduleDirectoryRefresh,
        )
        .subscribe();
    }

    return () => {
      window.removeEventListener(DATA_SYNC_EVENT, handleSync);
      if (realtimeTimerId) {
        window.clearTimeout(realtimeTimerId);
      }
      if (profilesChannel && supabase) {
        supabase.removeChannel(profilesChannel);
      }
    };
  }, [syncAll]);

  const roleMatrix = useMemo(() => {
    void dataVersion;
    return getRolePermissionsMatrix();
  }, [dataVersion]);

  const auditLogs = useMemo(() => {
    void dataVersion;
    return getPermissionAuditLogs();
  }, [dataVersion]);

  const effectiveUsers = useMemo(() => staffList, [staffList]);

  const summaryStats = useMemo(() => {
    void dataVersion;
    const total = effectiveUsers.length;
    const active = effectiveUsers.filter(
      (u) => u.status !== 'inactive' && u.isEmailVerified !== false,
    ).length;
    const pendingActivation = effectiveUsers.filter(
      (u) => u.isEmailVerified === false,
    ).length;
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
      pendingActivation,
      inactive: effectiveUsers.filter((u) => u.status === 'inactive').length,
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

      if (
        statusFilter === 'active' &&
        (user.status === 'inactive' || user.isEmailVerified === false)
      ) {
        return false;
      }
      if (
        statusFilter === 'pending_activation' &&
        user.isEmailVerified !== false &&
        user.status !== 'inactive'
      ) {
        return false;
      }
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
    searchQuery.trim() ||
      roleFilter !== 'all' ||
      statusFilter !== 'all',
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const editingUser = useMemo(() => {
    if (!editorState?.userId) return null;
    return (
      staffList.find(
        (u) =>
          u.id === editorState.userId ||
          u.staffId === editorState.userId ||
          u.profileId === editorState.userId,
      ) || null
    );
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
    const res = await createSystemUserAccount(
      payload,
      actorName,
      lang,
    );
    syncAll();
    setFetchStatus('ready');
    setActiveTab('users');
    setPage(1);
    showToast(
      isId
        ? `Akun ${res.user.name} (${res.user.email}) berhasil dibuat.`
        : `Account ${res.user.name} (${res.user.email}) created.`,
    );
  };

  const handleSaveBasicInfo = async (userId, payload) => {
    const res = await updateUserBasicInfo(userId, payload, actorName, lang);
    syncAll();
    showToast(
      isId
        ? `Informasi dasar akun ${res.user.name} berhasil diperbarui.`
        : `Basic info updated for ${res.user.name}.`,
    );
  };

  const handleApproveUser = async (user) => {
    if (!isOwnerRole || !user?.id || approvingUserId) return;
    setApprovingUserId(user.id);
    try {
      await approveUserAccountByOwner(user.id, actorName, lang);
      syncAll();
      showToast(
        isId
          ? 'Akun berhasil diaktifkan dan siap digunakan.'
          : 'Account activated and ready to use.',
      );
    } catch (err) {
      if (isSessionExpiredError(err)) {
        void forceRedirectToLogin('session_expired');
        return;
      }
      const fallback = isId
        ? 'Akun belum dapat diaktifkan saat ini. Silakan coba lagi.'
        : 'Unable to activate account right now. Please try again.';
      showToast(
        translateErrorMessage(err?.message, lang) ||
          getFriendlyPageErrorMessage(err, {
            lang,
            fallback,
            context: 'Approve User',
          }),
        'error',
      );
    } finally {
      setApprovingUserId(null);
    }
  };

  const handleSavePermissions = async (args) => {
    await updateStaffPermissions({ ...args, actorName });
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

  const handleSendPasswordResetEmail = async (args) => {
    const res = await sendUserPasswordResetEmail({ ...args, actorName });
    syncAll();
    showToast(
      isId
        ? `Link reset password dikirim ke ${res.email}.`
        : `Password reset link sent to ${res.email}.`,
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
      showToast(
        translateErrorMessage(err, {
          fallback: 'Gagal memperbarui matriks hak akses.',
          context: 'Update Role Matrix',
        }),
        'error',
      );
    } finally {
      setMatrixBusyKey(null);
    }
  };

  const mainTabs = [
    {
      id: 'users',
      label: isId
        ? `Pengguna (${summaryStats.total})`
        : `Users (${summaryStats.total})`,
    },
    {
      id: 'matrix',
      label: isId
        ? `Matriks Role (${PERMISSION_ROLES.length})`
        : `Role Matrix (${PERMISSION_ROLES.length})`,
    },
    {
      id: 'audit',
      label: isId ? 'Riwayat Audit' : 'Audit Log',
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
      onInspectStaff={(person) =>
        setEditorState({ userId: person.id, initialTab: 'basic' })
      }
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
            className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-[var(--app-surface-secondary)]"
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
              className="text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-primary-accent)]"
            >
              {isId ? 'AKUN & SISTEM' : 'ACCOUNT & SYSTEM'}
            </button>
            <span aria-hidden="true" className="text-[var(--app-text-muted)]">
              &gt;
            </span>
            <span className="text-[var(--app-primary-accent)]">
              {isId ? 'KELOLA HAK AKSES' : 'ACCESS CONTROL'}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-[28px]">
              {isId ? 'Hak Akses Akun' : 'Access Control'}
            </h1>
            <SingleOutletBadge lang={lang} />
          </div>

          <p className="mt-1 max-w-2xl text-sm text-[var(--app-text-secondary)]">
            {isId
              ? 'Atur akun login, peran staf, dan password pengguna.'
              : 'Manage login accounts, staff roles, and passwords.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="btn-press inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Tambah User' : 'Add User'}</span>
          </button>
        </div>
      </header>

      {/* Main Content States */}
      {fetchStatus === 'loading' && (
        <AccessPageSkeleton
          label={
            isId
              ? 'Memuat daftar pengguna dan matriks hak akses'
              : 'Loading user directory and access matrix'
          }
        />
      )}

      {fetchStatus === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-card-bg)] px-6 py-16 text-center shadow-xs"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="max-w-md text-base font-bold text-[var(--app-text-primary)]">
            {isId
              ? 'Gagal memuat data akun pengguna dan izin akses. Coba muat ulang.'
              : 'Failed to load user accounts and access permissions. Please retry.'}
          </h2>
          {fetchErrorMessage && (
            <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
              {fetchErrorMessage}
            </p>
          )}
          <button
            type="button"
            disabled={isRetryingSession}
            onClick={reloadAccessWorkspace}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRetryingSession ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {isRetryingSession
                ? isId
                  ? 'Memeriksa sesi...'
                  : 'Checking session...'
                : isId
                  ? 'Coba Lagi'
                  : 'Retry'}
            </span>
          </button>
        </section>
      )}

      {fetchStatus === 'ready' && (
        <div className="space-y-5">
          {/* 3-Metric Clean Summary Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="surface-card rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Akun Aktif' : 'Active Accounts'}
                </p>
                <Users className="h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {summaryStats.active}{' '}
                <span className="text-sm font-bold text-[var(--app-text-muted)]">
                  / {summaryStats.total}
                </span>
              </p>
              {(summaryStats.pendingActivation > 0 || summaryStats.inactive > 0) && (
                <p className="mt-1 text-xs text-[var(--app-text-muted)] tabular-nums">
                  {summaryStats.pendingActivation > 0 && (
                    <span className="font-semibold text-[var(--app-warning-text)]">
                      {summaryStats.pendingActivation}{' '}
                      {isId ? 'menunggu aktif' : 'pending activation'}
                    </span>
                  )}
                  {summaryStats.pendingActivation > 0 && summaryStats.inactive > 0 && ' · '}
                  {summaryStats.inactive > 0 && (
                    <span>
                      {summaryStats.inactive} {isId ? 'nonaktif' : 'inactive'}
                    </span>
                  )}
                </p>
              )}
            </div>

            <div className="surface-card rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Peran Sistem' : 'System Roles'}
                </p>
                <ShieldCheck className="h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {PERMISSION_ROLES.length}{' '}
                <span className="text-sm font-bold text-[var(--app-text-muted)]">
                  {isId ? 'Peran' : 'Roles'}
                </span>
              </p>
              {summaryStats.customPerms > 0 && (
                <p className="mt-1 text-xs text-[var(--app-text-muted)] tabular-nums">
                  {summaryStats.customPerms} {isId ? 'izin kustom' : 'custom'}
                </p>
              )}
            </div>

            <div className="surface-card rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Siap Login Email' : 'Email Ready'}
                </p>
                <Lock className="h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {summaryStats.withEmail}{' '}
                <span className="text-sm font-bold text-[var(--app-text-muted)]">
                  / {summaryStats.total}
                </span>
              </p>
              {summaryStats.missingEmail > 0 && (
                <p className="mt-1 text-xs text-[var(--app-warning-text)] tabular-nums">
                  {summaryStats.missingEmail} {isId ? 'belum ada email' : 'missing email'}
                </p>
              )}
            </div>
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
                  className={`btn-press min-h-[40px] rounded-xl px-4 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    selected
                      ? 'bg-[var(--app-primary)] text-white shadow-xs'
                      : 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]'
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
                isOwner={isOwnerRole}
                approvingUserId={approvingUserId}
                onApproveUser={isOwnerRole ? handleApproveUser : null}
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
          storeName={storeProfile?.displayName || storeProfile?.name || 'PumpkinutFood Khas Cepu'}
          onSaveBasicInfo={handleSaveBasicInfo}
          onSavePermissions={handleSavePermissions}
          onResetPermissionsToDefault={handleResetPermissionsToDefault}
          onUpdatePassword={handleUpdatePassword}
          onSendPasswordResetEmail={handleSendPasswordResetEmail}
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
