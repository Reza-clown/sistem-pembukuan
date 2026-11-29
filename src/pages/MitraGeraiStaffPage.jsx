import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
import StaffSummaryCards from '../components/staff/StaffSummaryCards';
import StaffCategoryTabs from '../components/staff/StaffCategoryTabs';
import StaffFilterBar from '../components/staff/StaffFilterBar';
import StaffTable from '../components/staff/StaffTable';
import AddStaffModal from '../components/staff/AddStaffModal';
import StaffProfileDrawer from '../components/staff/StaffProfileDrawer';
import ShiftScheduleModal from '../components/staff/ShiftScheduleModal';
import AttendancePanel from '../components/staff/AttendancePanel';
import ActiveCashierShift from '../components/staff/ActiveCashierShift';
import ShiftReconciliationModal from '../components/staff/ShiftReconciliationModal';
import IncentiveLeaderboard, {
  IncentiveManagementModal,
} from '../components/staff/IncentiveLeaderboard';
import { SopSecurityCard } from '../components/staff/StaffPermissionModal';
import { DASHBOARD_COPY, INITIAL_TOP_MENUS } from '../constants/dashboardData';
import { STAFF_COPY } from '../constants/staffData';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import { DATA_SYNC_EVENT } from '../lib/workspaceSync';
import {
  createStaffMember,
  createSystemUserAccount,
  exportStaffRecapCsv,
  fetchStaffDirectory,
  getOutlets,
  getStaffMembers,
  toggleStaffMemberStatus,
  updateStaffMember,
} from '../services/staffService';
import {
  assignOrMoveStaffShift,
  deleteUnusedShiftTemplate,
  duplicateDaySchedule,
  getActiveCashierShiftState,
  getShiftAssignments,
  getShiftTemplates,
  openCashierShiftSession,
  reconcileAndCloseCashierShift,
  saveShiftTemplate,
} from '../services/shiftService';
import {
  getAttendanceLogs,
  getStaffTodayAttendance,
  recordBreakAction,
  recordCheckIn,
  recordCheckOut,
  updateAttendanceStatusManual,
} from '../services/attendanceService';
import {
  approveIncentiveRecord,
  buildIncentiveLeaderboard,
  createIncentiveAward,
  getIncentiveRecords,
  getIncentiveSchemes,
  markIncentivePaid,
  rejectIncentiveRecord,
  saveIncentiveScheme,
} from '../services/incentiveService';
import { getStaffEffectivePermissions } from '../services/permissionService';
import {
  calculateStaffPerformance,
  calculateTeamKpis,
} from '../utils/performanceCalculator';
import { getCurrentMonthPeriodKey, getTodayWibKey } from '../utils/dateFormatter';
import { useAuth } from '../context/authStore';
import { getActiveActorName } from '../utils/userIdentity';

function StaffPageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5"
          >
            <div className="h-3 w-28 rounded bg-[var(--app-surface-secondary)]" />
            <div className="mt-4 h-7 w-24 rounded bg-[var(--app-surface-secondary)]" />
            <div className="mt-3 h-3.5 w-36 rounded bg-[var(--app-surface-secondary)]" />
          </div>
        ))}
      </div>

      <div className="h-12 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3" />
      <div className="h-16 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-[520px] animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 lg:col-span-8" />
        <div className="space-y-5 lg:col-span-4">
          <div className="h-[260px] animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5" />
          <div className="h-[220px] animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5" />
        </div>
      </div>
    </div>
  );
}

function FooterInfoDialog({ title, body, closeLabel, onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-footer-info-title"
    >
      <div
        className="fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3">
          <h3
            id="staff-footer-info-title"
            className="text-base font-extrabold text-[var(--app-text-primary)]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-[var(--app-text-secondary)]">
          {body}
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MitraGeraiStaffPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const isId = lang === 'ID';
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const copy = STAFF_COPY[lang] || STAFF_COPY.ID;

  const [uiState, setUiState] = useState('ready');
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );

  const { session, userIdentity, permissions: authPermissions, activeOutlet } = useAuth();
  // Domain State
  const [outlets, setOutlets] = useState(() => getOutlets());
  const activeOutletId = activeOutlet?.id || session?.outletId || outlets[0]?.id || 'OUTLET-001';
  const [staffList, setStaffList] = useState(() => getStaffMembers());
  const [shiftTemplates, setShiftTemplates] = useState(() => getShiftTemplates());
  const [shiftAssignments, setShiftAssignments] = useState(() =>
    getShiftAssignments(),
  );
  const [attendanceLogs, setAttendanceLogs] = useState(() => getAttendanceLogs());
  const [incentiveSchemes, setIncentiveSchemes] = useState(() =>
    getIncentiveSchemes(),
  );
  const [incentiveRecords, setIncentiveRecords] = useState(() =>
    getIncentiveRecords(),
  );
  const [transactions] = useState(() => getRecentTransactions());
  const [cashierShift, setCashierShift] = useState(() =>
    getActiveCashierShiftState(getRecentTransactions()),
  );

  // Filters, Tabs, Sort & Pagination
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('perf_desc');
  const [page, setPage] = useState(1);
  const pageSize = 7;

  // Modals & Drawers
  const [staffModalState, setStaffModalState] = useState(null);
  const [profileDrawerState, setProfileDrawerState] = useState(null);
  const [scheduleModalState, setScheduleModalState] = useState(null);
  const [attendanceModalState, setAttendanceModalState] = useState(null);
  const [cashierShiftModalMode, setCashierShiftModalMode] = useState(null);
  const [incentiveModalOpen, setIncentiveModalOpen] = useState(false);

  useEffect(() => {
    if (location.state?.openPermissions) {
      navigate('/kelola-hak-akses', { replace: true });
    }
  }, [location.state, navigate]);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);
  const [toastState, setToastState] = useState(null);

  const toastTimerRef = useRef(null);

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

  // Debounce staff search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Current acting user resolved from Supabase Auth + staff directory
  const actorStaff = useMemo(
    () =>
      staffList.find(
        (m) =>
          (session?.userId && m.id === session.userId) ||
          (session?.authUserId && m.authUserId === session.authUserId) ||
          (session?.email && m.email?.toLowerCase() === session.email.toLowerCase()),
      ) ||
      staffList.find((m) => m.role === 'owner') ||
      staffList[0],
    [staffList, session],
  );
  const actorName = userIdentity?.name || actorStaff?.name || getActiveActorName();
  const actorPermissions = useMemo(
    () => authPermissions || getStaffEffectivePermissions(actorStaff),
    [authPermissions, actorStaff],
  );

  const outletsMap = useMemo(
    () => Object.fromEntries(outlets.map((o) => [o.id, o])),
    [outlets],
  );

  const syncAll = useCallback(() => {
    const latestTrx = getRecentTransactions();
    setOutlets(getOutlets());
    setStaffList(getStaffMembers());
    setShiftTemplates(getShiftTemplates());
    setShiftAssignments(getShiftAssignments());
    setAttendanceLogs(getAttendanceLogs());
    setIncentiveSchemes(getIncentiveSchemes());
    setIncentiveRecords(getIncentiveRecords());
    setCashierShift(getActiveCashierShiftState(latestTrx));
    setNotifications(getSharedNotifications());
  }, []);

  const reloadDirectory = useCallback(async () => {
    setUiState('loading');
    try {
      await fetchStaffDirectory({ outletId: activeOutletId });
      syncAll();
      setUiState('ready');
    } catch {
      setUiState('error');
    }
  }, [activeOutletId, syncAll]);

  useEffect(() => {
    void fetchStaffDirectory({ outletId: activeOutletId })
      .then(() => syncAll())
      .catch(() => {});

    const handleSync = () => syncAll();
    window.addEventListener(DATA_SYNC_EVENT, handleSync);
    return () => window.removeEventListener(DATA_SYNC_EVENT, handleSync);
  }, [activeOutletId, syncAll]);

  const effectiveStaffList = useMemo(
    () => (uiState === 'empty' ? [] : staffList),
    [uiState, staffList],
  );
  const effectiveAssignments = useMemo(
    () => (uiState === 'empty' ? [] : shiftAssignments),
    [uiState, shiftAssignments],
  );
  const effectiveAttendance = useMemo(
    () => (uiState === 'empty' ? [] : attendanceLogs),
    [uiState, attendanceLogs],
  );
  const effectiveIncentives = useMemo(
    () => (uiState === 'empty' ? [] : incentiveRecords),
    [uiState, incentiveRecords],
  );

  // Scope staff by active outlet selector
  const outletScopedStaff = useMemo(() => {
    return effectiveStaffList.filter((m) => {
      if (activeOutletId === 'all') return true;
      if (m.permissionRole === 'owner' || m.role === 'owner') return true;
      return (
        m.outletId === activeOutletId ||
        (Array.isArray(m.assignedOutletIds) &&
          m.assignedOutletIds.includes(activeOutletId))
      );
    });
  }, [effectiveStaffList, activeOutletId]);

  const currentPeriodKey = getCurrentMonthPeriodKey();
  const todayWibKey = getTodayWibKey();

  const incentivesByStaffId = useMemo(() => {
    const map = {};
    for (const inc of effectiveIncentives) {
      if (inc.period !== currentPeriodKey) continue;
      if (inc.status !== 'approved' && inc.status !== 'paid') continue;
      map[inc.staffId] = (map[inc.staffId] || 0) + (Number(inc.amount) || 0);
    }
    return map;
  }, [effectiveIncentives, currentPeriodKey]);

  const attendanceByStaffId = useMemo(() => {
    const map = {};
    for (const s of outletScopedStaff) {
      map[s.id] = getStaffTodayAttendance(s.id, effectiveAttendance, todayWibKey);
    }
    return map;
  }, [outletScopedStaff, effectiveAttendance, todayWibKey]);

  // Attach computed deterministic performance & approved incentive totals
  const enrichedStaff = useMemo(() => {
    return outletScopedStaff.map((member) => {
      const perf = calculateStaffPerformance(member, effectiveAttendance);
      const activityVolume =
        member.department === 'kitchen'
          ? member.metrics?.batchesCompleted || 0
          : member.department === 'logistics'
            ? member.metrics?.deliveriesCompleted || 0
            : member.metrics?.transactionsCount || 0;
      return {
        ...member,
        computedPerformance: perf,
        activityVolume,
        approvedIncentiveTotal: incentivesByStaffId[member.id] || 0,
      };
    });
  }, [outletScopedStaff, effectiveAttendance, incentivesByStaffId]);

  const kpis = useMemo(
    () =>
      calculateTeamKpis({
        staffList: effectiveStaffList,
        shiftAssignments: effectiveAssignments,
        incentives: effectiveIncentives,
        attendanceLogs: effectiveAttendance,
        cashierShiftSummary: uiState === 'empty' ? { isShiftOpened: false } : cashierShift,
        activeOutletId,
        periodKey: currentPeriodKey,
        todayKey: todayWibKey,
      }),
    [
      effectiveStaffList,
      effectiveAssignments,
      effectiveIncentives,
      effectiveAttendance,
      cashierShift,
      uiState,
      activeOutletId,
      currentPeriodKey,
      todayWibKey,
    ],
  );

  // Dynamic category tab counts (excluding deactivated staff unless filtered specifically)
  const tabCounts = useMemo(() => {
    const activeOnly = enrichedStaff.filter((m) => m.status !== 'inactive');
    return {
      all: activeOnly.length,
      cashier: activeOnly.filter((m) => m.department === 'cashier').length,
      kitchen: activeOnly.filter((m) => m.department === 'kitchen').length,
      logistics: activeOnly.filter((m) => m.department === 'logistics').length,
    };
  }, [enrichedStaff]);

  const filteredStaff = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return enrichedStaff.filter((member) => {
      // Category tab
      if (activeTab !== 'all' && member.department !== activeTab) {
        return false;
      }

      // Hide inactive staff in default views unless statusFilter explicitly targets inactive
      if (statusFilter === 'inactive') {
        if (member.status !== 'inactive') return false;
      } else if (statusFilter === 'active') {
        if (member.status === 'inactive') return false;
      } else if (statusFilter === 'on_duty') {
        if (
          member.status === 'inactive' ||
          (member.operationalStatus !== 'on_duty' &&
            member.operationalStatus !== 'active_pos')
        ) {
          return false;
        }
      } else if (statusFilter === 'off') {
        if (member.status === 'inactive' || member.operationalStatus !== 'off') {
          return false;
        }
      } else if (statusFilter === 'excused') {
        if (member.status === 'inactive' || member.operationalStatus !== 'excused') {
          return false;
        }
      } else if (statusFilter === 'leave') {
        if (member.status === 'inactive' || member.operationalStatus !== 'leave') {
          return false;
        }
      } else if (statusFilter === 'all') {
        // Keep active members by default, or include inactive? Wait: in KPI "Total Anggota Tim: Jangan menghitung akun yang sudah dinonaktifkan sebagai anggota aktif."
        // In the table under "Semua Status", showing active members (or deactivated with clear badge) is fine; let's show active unless deactivated was toggled during session or filter is All, wait: if user deactivates a staff member, seeing them marked "Nonaktif" in the table confirms deactivation worked! Let's show all in `all` status, while keeping tabCounts & KPI strictly counting active members!
      }

      if (roleFilter !== 'all') {
        const matchesRole =
          member.role === roleFilter ||
          member.permissionRole === roleFilter ||
          (roleFilter === 'supervisor' && member.permissionRole === 'manager');
        if (!matchesRole) return false;
      }

      if (q) {
        const outletLabel = outletsMap[member.outletId]?.name || '';
        const haystack = [
          member.name,
          member.email,
          member.id,
          member.phone,
          member.position,
          member.roleId,
          member.roleEn,
          outletLabel,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    enrichedStaff,
    activeTab,
    roleFilter,
    statusFilter,
    debouncedSearch,
    outletsMap,
  ]);

  const sortedStaff = useMemo(() => {
    const list = [...filteredStaff];
    list.sort((a, b) => {
      if (sortBy === 'perf_asc') {
        return a.computedPerformance.score - b.computedPerformance.score;
      }
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'name_desc') {
        return b.name.localeCompare(a.name);
      }
      if (sortBy === 'activity_desc') {
        return b.activityVolume - a.activityVolume;
      }
      if (sortBy === 'incentive_desc') {
        return b.approvedIncentiveTotal - a.approvedIncentiveTotal;
      }
      // Default 'perf_desc' sorts by highest computed score.
      return b.computedPerformance.score - a.computedPerformance.score;
    });
    return list;
  }, [filteredStaff, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedStaff.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedStaff = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedStaff.slice(start, start + pageSize);
  }, [sortedStaff, safePage, pageSize]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      activeTab !== 'all' ||
      roleFilter !== 'all' ||
      statusFilter !== 'all' ||
      sortBy !== 'perf_desc',
  );

  const leaderboard = useMemo(
    () =>
      buildIncentiveLeaderboard({
        staffList: effectiveStaffList,
        incentives: effectiveIncentives,
        attendanceLogs: effectiveAttendance,
        activeOutletId,
        periodKey: currentPeriodKey,
      }),
    [
      effectiveStaffList,
      effectiveIncentives,
      effectiveAttendance,
      activeOutletId,
      currentPeriodKey,
    ],
  );

  const todayPresentCount = useMemo(
    () =>
      effectiveAttendance.filter(
        (a) =>
          a.workDate === todayWibKey &&
          (a.status === 'present' || a.status === 'late'),
      ).length,
    [effectiveAttendance, todayWibKey],
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setActiveTab('all');
    setRoleFilter('all');
    setStatusFilter('all');
    setSortBy('perf_desc');
    setPage(1);
  };

  const handleExportRecap = () => {
    try {
      const res = exportStaffRecapCsv({
        rows: sortedStaff,
        outletsMap,
        attendanceByStaffId,
        incentivesByStaffId,
        hasContactPermission: Boolean(actorPermissions.view),
        lang,
      });
      showToast(
        isId
          ? `Rekap ${res.exportedCount} anggota tim & jadwal shift berhasil diekspor ke ${res.filename}.`
          : `Exported ${res.exportedCount} team records to ${res.filename}.`,
      );
    } catch (err) {
      showToast(
        err?.message ||
          (isId
            ? 'Gagal mengekspor rekap tim.'
            : 'Failed to export team recap.'),
        'error',
      );
    }
  };

  const handleSaveStaff = async (payload, isEdit) => {
    if (isEdit) {
      const res = await updateStaffMember(payload.id, payload, actorName);
      syncAll();
      showToast(
        isId
          ? `Perubahan profil ${res.staff.name} berhasil disimpan.`
          : `Profile updated for ${res.staff.name}.`,
      );
    } else if (
      actorPermissions.staff_management &&
      String(payload.email || '').trim() &&
      String(payload.newPassword || '')
    ) {
      const res = await createSystemUserAccount(payload, actorName, lang);
      syncAll();
      setUiState('ready');
      showToast(
        isId
          ? `Akun staf & login ${res.staff.name} (${res.staff.email}) berhasil dibuat di database.`
          : `Staff & login account ${res.staff.name} (${res.staff.email}) created.`,
      );
    } else {
      const res = await createStaffMember(payload, actorName);
      syncAll();
      setUiState('ready');
      showToast(
        isId
          ? `Staf baru ${res.staff.name} (${res.staff.id}) berhasil ditambahkan.`
          : `New staff ${res.staff.name} (${res.staff.id}) added.`,
      );
    }
  };

  const handleToggleStaffStatus = async (member) => {
    const nextStatus = member.status === 'inactive' ? 'active' : 'inactive';
    try {
      await toggleStaffMemberStatus(member.id, nextStatus, actorStaff?.name);
      syncAll();
      showToast(
        nextStatus === 'inactive'
          ? isId
            ? `${member.name} dinonaktifkan. Histori transaksi dan shift tetap tersimpan.`
            : `${member.name} deactivated. Historical records preserved.`
          : isId
            ? `${member.name} diaktifkan kembali.`
            : `${member.name} reactivated.`,
      );
    } catch (err) {
      showToast(err?.message || 'Gagal mengubah status keanggotaan.', 'error');
    }
  };

  const handleAssignOrMoveShift = async (payload) => {
    await assignOrMoveStaffShift(payload, actorStaff?.name);
    syncAll();
    showToast(
      isId
        ? 'Jadwal shift berhasil diperbarui dan dicatat di audit trail.'
        : 'Shift schedule updated and logged.',
    );
  };

  const handleDuplicateSchedule = async (sourceDate, targetDate, outletScope) => {
    const res = await duplicateDaySchedule(
      sourceDate,
      targetDate,
      outletScope,
      actorStaff?.name,
    );
    syncAll();
    return res;
  };

  const handleSaveShiftTemplate = async (payload, editingId) => {
    await saveShiftTemplate(payload, editingId, actorStaff?.name);
    syncAll();
  };

  const handleDeleteTemplate = async (templateId) => {
    await deleteUnusedShiftTemplate(templateId, actorStaff?.name);
    syncAll();
  };

  const handleOpenCashierShift = async (payload) => {
    await openCashierShiftSession(payload, actorStaff?.name);
    syncAll();
    showToast(
      isId
        ? `Shift kasir berhasil dibuka untuk ${payload.cashierName} (${payload.drawerCode}).`
        : `Cashier shift opened for ${payload.cashierName}.`,
    );
  };

  const handleReconcileOrCloseShift = async (payload) => {
    const res = await reconcileAndCloseCashierShift(payload, actorStaff?.name);
    syncAll();
    if (payload.mode === 'close') {
      showToast(
        isId
          ? 'Rekonsiliasi kas disimpan dan shift kasir berhasil ditutup.'
          : 'Reconciliation saved and cashier shift closed.',
      );
    } else if (payload.mode === 'handover') {
      showToast(
        isId
          ? `Shift kasir berhasil dioper ke ${payload.nextCashierName}.`
          : `Cashier shift handed over to ${payload.nextCashierName}.`,
      );
    } else {
      showToast(
        isId
          ? `Rekonsiliasi kas fisik (${res.opname.id}) berhasil disimpan.`
          : `Physical cash reconciliation (${res.opname.id}) saved.`,
      );
    }
  };

  const handleApproveIncentive = async (id) => {
    await approveIncentiveRecord(id, actorStaff?.name);
    syncAll();
    showToast(
      isId
        ? 'Insentif berhasil disetujui dan ditambahkan ke ringkasan bulan ini.'
        : 'Incentive approved and reflected in monthly totals.',
    );
  };

  const handlePayIncentive = async (id) => {
    await markIncentivePaid(id, actorStaff?.name);
    syncAll();
    showToast(
      isId ? 'Status insentif ditandai Dibayarkan.' : 'Incentive marked as Paid.',
    );
  };

  const handleRejectIncentive = async (id) => {
    await rejectIncentiveRecord(id, '', actorStaff?.name);
    syncAll();
    showToast(
      isId ? 'Usulan insentif ditolak.' : 'Incentive request rejected.',
    );
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'staff') {
      setUiState('ready');
      return;
    }
    if (menuId === 'access-control') {
      navigate('/kelola-hak-akses');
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
    if (menuId === 'help-center') {
      navigate('/pusat-bantuan');
      return;
    }
    navigate('/dashboard', { state: { openSection: menuId } });
  };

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

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Setiap pembukaan dan pergantian shift kasir harus disertai pencatatan saldo fisik laci. Saldo kas sistem hanya dipengaruhi oleh transaksi tunai dan tidak pernah berubah otomatis saat terjadi selisih.'
        : 'Every cashier shift opening and handover should include a physical cash count. System drawer balance tracks cash-only transactions and preserves variance audit logs.',
    },
    tax: {
      title: copy.footerTax,
      body: isId
        ? 'Rekap insentif yang sudah disetujui dan dibayarkan dapat diekspor ke CSV untuk melengkapi laporan beban gaji dan tunjangan bulanan UMKM kuliner.'
        : 'Approved and paid incentive summaries can be exported to CSV for monthly SME payroll and expense bookkeeping.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Nomor kontak, akses akun email, serta cakupan akses gerai dibatasi oleh matriks Role-Based Access Control (RBAC). Pada mode demo ini, password tidak pernah disimpan secara plaintext di browser.'
        : 'Contact details, email account credentials, and outlet scope are governed by RBAC. In demo mode, raw passwords are never persisted to browser storage.',
    },
  };

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="staff"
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
        setProfileDrawerState({ staff: person, initialTab: 'overview' })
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

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-[28px]">
              {copy.pageTitle}
            </h1>

            <SingleOutletBadge outlet={outlets[0]} lang={lang} />
          </div>

          <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportRecap}
            disabled={uiState === 'loading' || uiState === 'error' || !actorPermissions.export}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
          >
            <Download
              className="h-4 w-4 text-[var(--app-text-secondary)]"
              aria-hidden="true"
            />
            <span>{copy.exportBtn}</span>
          </button>

          <button
            type="button"
            disabled={!actorPermissions.create}
            onClick={() => setStaffModalState({ editing: null })}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{copy.addStaffBtn}</span>
          </button>
        </div>
      </header>

      {/* Main Content States */}
      {uiState === 'loading' && (
        <StaffPageSkeleton
          label={
            isId
              ? 'Memuat data anggota tim dan jadwal shift'
              : 'Loading team members and shift schedules'
          }
        />
      )}

      {uiState === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-card-bg)] px-6 py-16 text-center shadow-xs"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="max-w-md text-base font-bold text-[var(--app-text-primary)]">
            {isId
              ? 'Gagal memuat data anggota tim. Periksa koneksi dan coba kembali.'
              : 'Failed to load team data. Please check your connection and retry.'}
          </h2>
          <button
            type="button"
            onClick={reloadDirectory}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Coba Lagi' : 'Retry'}</span>
          </button>
        </section>
      )}

      {(uiState === 'ready' || uiState === 'empty') && (
        <div className="space-y-5">
          {uiState === 'empty' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-xs font-semibold text-[var(--app-warning-text)]">
              <span>
                {isId
                  ? 'Mode Simulasi Kosong aktif untuk menguji tampilan sebelum anggota tim ditambahkan.'
                  : 'Empty Simulation Mode active to verify zero-staff onboarding state.'}
              </span>
              <button
                type="button"
                onClick={() => setUiState('ready')}
                className="min-h-[36px] rounded-xl bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
              >
                {isId ? 'Kembalikan Data Demo' : 'Restore Demo Data'}
              </button>
            </div>
          )}

          {/* 4 KPI Summary Cards */}
          <StaffSummaryCards
            kpis={kpis}
            onClickActiveShift={() =>
              setCashierShiftModalMode(cashierShift.isShiftOpened ? 'handover' : 'open')
            }
            onClickIncentive={() => setIncentiveModalOpen(true)}
            lang={lang}
            copy={copy}
          />

          {/* Staff Category Tabs + Schedule & Attendance Triggers */}
          <StaffCategoryTabs
            activeTab={activeTab}
            onSelectTab={(nextTab) => {
              setActiveTab(nextTab);
              setPage(1);
            }}
            counts={tabCounts}
            todayShiftCount={
              effectiveAssignments.filter(
                (a) => a.workDate === todayWibKey && a.status !== 'off',
              ).length
            }
            todayPresentCount={todayPresentCount}
            onOpenScheduleModal={() => setScheduleModalState({ staff: null })}
            onOpenAttendanceModal={() => setAttendanceModalState({ staff: null })}
            lang={lang}
          />

          {/* Search & Filter Toolbar */}
          <StaffFilterBar
            searchQuery={searchQuery}
            onChangeSearch={setSearchQuery}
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

          {/* Main 2-Column Workspace */}
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            {/* Left 8 Columns: Staff Directory Table */}
            <div className="lg:col-span-8">
              <StaffTable
                rows={paginatedStaff}
                allStaffCount={outletScopedStaff.length}
                totalEntries={sortedStaff.length}
                page={safePage}
                pageSize={pageSize}
                totalPages={totalPages}
                onChangePage={(nextPage) =>
                  setPage(Math.max(1, Math.min(totalPages, nextPage)))
                }
                onViewProfile={(member) =>
                  setProfileDrawerState({ staff: member, initialTab: 'overview' })
                }
                onEditStaff={(member) => setStaffModalState({ editing: member })}
                onChangeShift={(member) => setScheduleModalState({ staff: member })}
                onViewPerformance={(member) =>
                  setProfileDrawerState({
                    staff: member,
                    initialTab: 'performance',
                  })
                }
                onOpenAttendance={(member) =>
                  setAttendanceModalState({ staff: member })
                }
                onManagePermission={(member) =>
                  navigate('/hak-akses', {
                    state: {
                      searchQuery: member.email || member.name,
                      editUserId: member.id,
                      editorTab: 'permissions',
                    },
                  })
                }
                onToggleStatus={handleToggleStaffStatus}
                onClearFilters={handleResetFilters}
                onOpenAddStaff={() => setStaffModalState({ editing: null })}
                permissions={actorPermissions}
                lang={lang}
                copy={copy}
              />
            </div>

            {/* Right 4 Columns: Active Cashier Shift, Incentive Leaderboard, Security SOP */}
            <aside
              aria-label={
                isId
                  ? 'Shift Kasir, Juara Performa, dan Hak Akses'
                  : 'Cashier Shift, Leaderboard, and Access Control'
              }
              className="space-y-5 lg:col-span-4"
            >
              <ActiveCashierShift
                cashierShift={
                  uiState === 'empty'
                    ? { ...cashierShift, isShiftOpened: false }
                    : cashierShift
                }
                canManageShift={Boolean(actorPermissions.shift_management)}
                onOpenStartShiftModal={() => setCashierShiftModalMode('open')}
                onOpenReconcileModal={(mode) => setCashierShiftModalMode(mode)}
                lang={lang}
                copy={copy}
              />

              <IncentiveLeaderboard
                leaderboard={leaderboard}
                weeklyTargetPercent={88}
                onSelectStaff={(member) =>
                  setProfileDrawerState({ staff: member, initialTab: 'incentives' })
                }
                onOpenManageModal={() => setIncentiveModalOpen(true)}
                lang={lang}
                copy={copy}
              />

              {actorPermissions.staff_management && (
                <SopSecurityCard
                  onOpenPermissions={() => navigate('/hak-akses')}
                  copy={copy}
                />
              )}
            </aside>
          </div>
        </div>
      )}

      {/* Page Footer */}
      <footer className="mt-10 flex flex-col gap-3 border-t border-[var(--app-divider)] pt-5 text-xs text-[var(--app-text-secondary)] sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-bold text-[var(--app-text-primary)]">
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
            onClick={() => setFooterInfoTopic('tax')}
            className="font-medium hover:text-[var(--app-primary-accent)] hover:underline"
          >
            {copy.footerTax}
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

      {/* Interactive Modals & Drawers */}
      {staffModalState && (
        <AddStaffModal
          editingStaff={staffModalState.editing}
          existingStaff={staffList}
          outlets={outlets}
          shiftTemplates={shiftTemplates}
          canCreateAuthAccount={Boolean(actorPermissions.staff_management)}
          onSave={handleSaveStaff}
          onClose={() => setStaffModalState(null)}
          lang={lang}
        />
      )}

      {profileDrawerState && (
        <StaffProfileDrawer
          key={`${profileDrawerState.staff.id}-${profileDrawerState.initialTab}`}
          staffMember={
            staffList.find((m) => m.id === profileDrawerState.staff.id) ||
            profileDrawerState.staff
          }
          initialTab={profileDrawerState.initialTab}
          outletsMap={outletsMap}
          attendanceLogs={attendanceLogs}
          shiftAssignments={shiftAssignments}
          incentiveRecords={incentiveRecords}
          onClose={() => setProfileDrawerState(null)}
          onEditProfile={(member) => setStaffModalState({ editing: member })}
          onChangeShift={(member) => setScheduleModalState({ staff: member })}
          onManagePermissions={(member) =>
            navigate('/hak-akses', {
              state: {
                searchQuery: member.email || member.name,
                editUserId: member.id,
                editorTab: 'permissions',
              },
            })
          }
          canManagePermissions={Boolean(actorPermissions.staff_management)}
          hasContactPermission={Boolean(actorPermissions.view)}
          lang={lang}
        />
      )}

      {scheduleModalState && (
        <ShiftScheduleModal
          initialStaff={scheduleModalState.staff}
          staffList={staffList}
          outlets={outlets}
          shiftTemplates={shiftTemplates}
          shiftAssignments={shiftAssignments}
          onAssignOrMoveShift={handleAssignOrMoveShift}
          onDuplicateSchedule={handleDuplicateSchedule}
          onSaveShiftTemplate={handleSaveShiftTemplate}
          onDeleteUnusedTemplate={handleDeleteTemplate}
          onClose={() => setScheduleModalState(null)}
          lang={lang}
        />
      )}

      {attendanceModalState && (
        <AttendancePanel
          initialStaff={attendanceModalState.staff}
          staffList={staffList}
          attendanceLogs={attendanceLogs}
          canEditStatus={Boolean(actorPermissions.shift_management)}
          onCheckIn={async (args) => {
            await recordCheckIn({ ...args, actorName: actorStaff?.name });
            syncAll();
          }}
          onBreakAction={async (args) => {
            await recordBreakAction({ ...args, actorName: actorStaff?.name });
            syncAll();
          }}
          onCheckOut={async (args) => {
            await recordCheckOut({ ...args, actorName: actorStaff?.name });
            syncAll();
          }}
          onManualStatusUpdate={async (args) => {
            await updateAttendanceStatusManual({
              ...args,
              actorStaff,
              actorName: actorStaff?.name,
            });
            syncAll();
          }}
          onClose={() => setAttendanceModalState(null)}
          lang={lang}
        />
      )}

      {cashierShiftModalMode && (
        <ShiftReconciliationModal
          initialMode={cashierShiftModalMode}
          cashierShift={cashierShift}
          staffList={staffList}
          outlets={outlets}
          shiftTemplates={shiftTemplates}
          onOpenShift={handleOpenCashierShift}
          onReconcileOrClose={handleReconcileOrCloseShift}
          onClose={() => setCashierShiftModalMode(null)}
          lang={lang}
        />
      )}

      {incentiveModalOpen && (
        <IncentiveManagementModal
          staffList={staffList}
          schemes={incentiveSchemes}
          records={incentiveRecords}
          canApprove={Boolean(actorPermissions.approve)}
          onCreateAward={async (args) => {
            await createIncentiveAward(args, actorStaff?.name);
            syncAll();
          }}
          onApprove={handleApproveIncentive}
          onMarkPaid={handlePayIncentive}
          onReject={handleRejectIncentive}
          onSaveScheme={async (schemePayload) => {
            await saveIncentiveScheme(schemePayload);
            syncAll();
          }}
          onClose={() => setIncentiveModalOpen(false)}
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
