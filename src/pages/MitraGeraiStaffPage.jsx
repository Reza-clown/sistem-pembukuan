import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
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
import StaffPermissionModal, {
  SopSecurityCard,
} from '../components/staff/StaffPermissionModal';
import { DASHBOARD_COPY, INITIAL_TOP_MENUS } from '../constants/dashboardData';
import { STAFF_COPY } from '../constants/staffData';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import {
  createStaffMember,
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
import {
  getStaffEffectivePermissions,
  setStaffPinHash,
  updateRolePermissionMatrix,
  updateStaffPermissions,
  verifyCashierPin,
} from '../services/permissionService';
import {
  calculateStaffPerformance,
  calculateTeamKpis,
} from '../utils/performanceCalculator';
import { getCurrentMonthPeriodKey, getTodayWibKey } from '../utils/dateFormatter';

function StaffPageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]"
          >
            <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-4 h-7 w-24 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-3 h-3.5 w-36 rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        ))}
      </div>

      <div className="h-12 animate-pulse rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#151B28]" />
      <div className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#151B28]" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28] lg:col-span-8" />
        <div className="space-y-5 lg:col-span-4">
          <div className="h-[260px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
          <div className="h-[220px] animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#151B28]" />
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
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#151B28] sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3
            id="staff-footer-info-title"
            className="text-base font-extrabold text-slate-900 dark:text-white"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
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

  // Domain State
  const [outlets] = useState(() => getOutlets());
  const [activeOutletId, setActiveOutletId] = useState('OUTLET-001');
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
  const [permissionVersion, setPermissionVersion] = useState(0);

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
  const [permissionModalState, setPermissionModalState] = useState(() =>
    location.state?.openPermissions ? { staff: null } : null,
  );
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

  // Current acting user (Owner Arif / STF-001)
  const actorStaff = useMemo(
    () => staffList.find((m) => m.role === 'owner') || staffList[0],
    [staffList],
  );
  const actorPermissions = useMemo(() => {
    void permissionVersion;
    return getStaffEffectivePermissions(actorStaff);
  }, [actorStaff, permissionVersion]);

  const outletsMap = useMemo(
    () => Object.fromEntries(outlets.map((o) => [o.id, o])),
    [outlets],
  );

  const syncAll = useCallback(() => {
    const latestTrx = getRecentTransactions();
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

      if (roleFilter !== 'all' && member.role !== roleFilter) {
        return false;
      }

      if (q) {
        const outletLabel = outletsMap[member.outletId]?.name || '';
        const haystack = [
          member.name,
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
      const res = await updateStaffMember(payload.id, payload, actorStaff?.name);
      syncAll();
      showToast(
        isId
          ? `Perubahan profil ${res.staff.name} berhasil disimpan.`
          : `Profile updated for ${res.staff.name}.`,
      );
    } else {
      const res = await createStaffMember(payload, actorStaff?.name);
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
      setPermissionModalState({ staff: null });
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
    navigate('/dashboard', { state: { openSection: menuId } });
  };

  const topbarTransactions = useMemo(
    () =>
      transactions.map((trx) => ({
        id: `#${trx.id}`,
        menu: trx.description,
        customer: trx.customerName || trx.paymentLabel,
        cashier: trx.cashierName || actorStaff?.name || 'Arif Yuridul Firdaus',
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [transactions, actorStaff],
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
        ? 'Nomor kontak, PIN kasir, serta cakupan akses gerai dibatasi oleh matriks Role-Based Access Control (RBAC). Pada mode demo ini, PIN tidak pernah disimpan secara plaintext di browser.'
        : 'Contact details, cashier PINs, and outlet scope are governed by RBAC. In demo mode, raw PINs are never persisted to browser storage.',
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

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
              {copy.pageTitle}
            </h1>

            {/* Multi-Outlet Scope Selector */}
            <div className="relative inline-flex items-center">
              <label htmlFor="outlet-scope-select" className="sr-only">
                {isId ? 'Pilih cakupan gerai' : 'Select outlet scope'}
              </label>
              <Building2
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#C24615]"
              />
              <select
                id="outlet-scope-select"
                value={activeOutletId}
                onChange={(e) => {
                  setActiveOutletId(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs font-bold text-slate-700 shadow-2xs focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-200"
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
                <option value="all">
                  {isId ? 'Semua Gerai Diotorisasi' : 'All Authorized Outlets'}
                </option>
              </select>
            </div>
          </div>

          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportRecap}
            disabled={uiState === 'loading' || uiState === 'error' || !actorPermissions.export}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-50 dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Download
              className="h-4 w-4 text-slate-500 dark:text-slate-300"
              aria-hidden="true"
            />
            <span>{copy.exportBtn}</span>
          </button>

          <button
            type="button"
            disabled={!actorPermissions.create}
            onClick={() => setStaffModalState({ editing: null })}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] disabled:opacity-50"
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
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-16 text-center shadow-xs dark:border-rose-900/50 dark:bg-[#151B28]"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="max-w-md text-base font-bold text-slate-900 dark:text-white">
            {isId
              ? 'Gagal memuat data anggota tim. Periksa koneksi dan coba kembali.'
              : 'Failed to load team data. Please check your connection and retry.'}
          </h2>
          <button
            type="button"
            onClick={reloadDirectory}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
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
                  ? 'Mode Simulasi Kosong aktif untuk menguji tampilan sebelum anggota tim ditambahkan.'
                  : 'Empty Simulation Mode active to verify zero-staff onboarding state.'}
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
                  setPermissionModalState({ staff: member })
                }
                onToggleStatus={handleToggleStaffStatus}
                onClearFilters={handleResetFilters}
                onOpenAddStaff={() => setStaffModalState({ editing: null })}
                permissions={actorPermissions}
                hasContactPermission={Boolean(actorPermissions.view)}
                lang={lang}
                copy={copy}
              />
            </div>

            {/* Right 4 Columns: Active Cashier Shift, Incentive Leaderboard, Security SOP */}
            <aside
              aria-label={
                isId
                  ? 'Shift Kasir, Juara Performa, dan Keamanan PIN'
                  : 'Cashier Shift, Leaderboard, and PIN Security'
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

              <SopSecurityCard
                onOpenPermissions={() => setPermissionModalState({ staff: null })}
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

      {/* Interactive Modals & Drawers */}
      {staffModalState && (
        <AddStaffModal
          editingStaff={staffModalState.editing}
          existingStaff={staffList}
          outlets={outlets}
          shiftTemplates={shiftTemplates}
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
            setPermissionModalState({ staff: member })
          }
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

      {permissionModalState && (
        <StaffPermissionModal
          initialStaff={permissionModalState.staff}
          staffList={staffList}
          outlets={outlets}
          onToggleRoleCapability={async (roleId, patch) => {
            await updateRolePermissionMatrix(roleId, patch, actorStaff?.name);
            setPermissionVersion((v) => v + 1);
          }}
          onSaveStaffPermissions={async (args) => {
            await updateStaffPermissions({ ...args, actorName: actorStaff?.name });
            setPermissionVersion((v) => v + 1);
          }}
          onRotateStaffPin={async (staffId, staffName, pin) => {
            await setStaffPinHash(staffId, staffName, pin, actorStaff?.name);
            syncAll();
            setPermissionVersion((v) => v + 1);
          }}
          onVerifyPinDemo={async (staffId, staffName, attempt) => {
            return verifyCashierPin(staffId, staffName, attempt);
          }}
          onClose={() => setPermissionModalState(null)}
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
