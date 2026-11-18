import React, { useEffect, useRef } from 'react';
import {
  BarChart2,
  CalendarClock,
  ClipboardCheck,
  Eye,
  Pencil,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';

export default function StaffActionMenu({
  menuState,
  onClose,
  onViewProfile,
  onEditStaff,
  onChangeShift,
  onViewPerformance,
  onOpenAttendance,
  onManagePermission,
  onToggleStatus,
  permissions,
  lang,
}) {
  const isId = lang === 'ID';
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuState) return undefined;
    const handleOutside = (event) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target) &&
        !event.target.closest('[data-staff-action-trigger="true"]')
      ) {
        onClose();
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    const handleScrollOrResize = () => onClose();

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [menuState, onClose]);

  if (!menuState) return null;

  const { staff, top, right } = menuState;
  const isInactive = staff.status === 'inactive';

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={isId ? `Aksi staf ${staff.name}` : `Actions for ${staff.name}`}
      style={{
        position: 'fixed',
        top: `${top}px`,
        right: `${right}px`,
      }}
      className="z-50 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewProfile(staff);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Eye className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <span>{isId ? 'Lihat Profil' : 'View Profile'}</span>
      </button>

      {permissions?.update && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onEditStaff(staff);
          }}
          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Pencil className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <span>{isId ? 'Edit Staf' : 'Edit Staff'}</span>
        </button>
      )}

      {permissions?.shift_management && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onChangeShift(staff);
          }}
          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <CalendarClock className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <span>{isId ? 'Ubah Jadwal Shift' : 'Change Shift Schedule'}</span>
        </button>
      )}

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onOpenAttendance(staff);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <ClipboardCheck className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <span>{isId ? 'Catat Presensi' : 'Log Attendance'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewPerformance(staff);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <BarChart2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <span>{isId ? 'Lihat Performa' : 'View Performance'}</span>
      </button>

      {permissions?.staff_management && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onManagePermission(staff);
          }}
          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ShieldCheck className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <span>{isId ? 'Atur Hak Akses' : 'Manage Permissions'}</span>
        </button>
      )}

      {permissions?.archive && staff.role !== 'owner' && (
        <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onToggleStatus(staff);
            }}
            className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
              isInactive
                ? 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50'
                : 'text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50'
            }`}
          >
            {isInactive ? (
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <UserX className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isInactive
                ? isId
                  ? 'Aktifkan Kembali'
                  : 'Reactivate Staff'
                : isId
                  ? 'Nonaktifkan Staf'
                  : 'Deactivate Staff'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
