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
      className="z-50 w-56 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewProfile(staff);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
      >
        <Eye className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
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
          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
        >
          <Pencil className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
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
          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
        >
          <CalendarClock className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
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
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
      >
        <ClipboardCheck className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
        <span>{isId ? 'Catat Presensi' : 'Log Attendance'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewPerformance(staff);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
      >
        <BarChart2 className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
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
          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
        >
          <ShieldCheck className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
          <span>{isId ? 'Atur Hak Akses' : 'Manage Permissions'}</span>
        </button>
      )}

      {permissions?.archive && staff.role !== 'owner' && (
        <div className="mt-1 border-t border-[var(--app-divider)] pt-1">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onToggleStatus(staff);
            }}
            className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
              isInactive
                ? 'text-[var(--app-success-text)] hover:bg-[var(--app-success-bg)]'
                : 'text-[var(--app-danger-text)] hover:bg-[var(--app-danger-bg)]'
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
