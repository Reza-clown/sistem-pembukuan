import React, { useState } from 'react';
import {
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  Infinity as InfinityIcon,
  Moon,
  MoreVertical,
  Plus,
  RotateCcw,
  SearchX,
  Sun,
  Truck,
  Users,
} from 'lucide-react';
import StaffActionMenu from './StaffActionMenu';
import { formatRupiah } from '../../utils/currency';

const AVATAR_STYLES = {
  amber:
    'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
  emerald:
    'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  sky: 'border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
  rose: 'border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
  indigo:
    'border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]',
  slate:
    'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]',
};

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 1) return [1];
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages = [1];
  if (currentPage > 3) pages.push('ellipsis-start');
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (currentPage < totalPages - 2) pages.push('ellipsis-end');
  pages.push(totalPages);
  return pages;
}

function getOperationalBadgeClasses(member) {
  if (member.status === 'inactive') {
    return 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]';
  }
  if (member.role === 'owner') {
    return 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]';
  }
  if (member.operationalStatus === 'active_pos') {
    return 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]';
  }
  if (member.operationalStatus === 'off' || member.operationalStatus === 'leave') {
    return 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]';
  }
  if (member.operationalStatus === 'excused') {
    return 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]';
  }
  if (member.department === 'kitchen') {
    return 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]';
  }
  if (member.department === 'logistics') {
    return 'border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]';
  }
  return 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)]';
}

function ShiftScheduleBadge({ member, lang }) {
  const isId = lang === 'ID';
  const label = isId ? member.shiftLabelId : member.shiftLabelEn;

  if (member.operationalStatus === 'off' || member.status === 'inactive') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-text-muted)]">
        <CalendarOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (member.defaultShiftId === 'SHIFT-FLEX' || member.role === 'owner') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-text-primary)]">
        <InfinityIcon className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-secondary)]" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (member.defaultShiftId === 'SHIFT-MORNING') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-success-text)]">
        <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="tabular-nums">{label}</span>
      </span>
    );
  }

  if (member.defaultShiftId === 'SHIFT-AFTERNOON') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-info-text)]">
        <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="tabular-nums">{label}</span>
      </span>
    );
  }

  if (member.defaultShiftId === 'SHIFT-ONCALL' || member.department === 'logistics') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-info-text)]">
        <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-text-primary)]">
      <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-secondary)]" aria-hidden="true" />
      <span className="tabular-nums">{label}</span>
    </span>
  );
}

function ActivityMetricCell({ member, lang }) {
  const isId = lang === 'ID';
  const m = member.metrics || {};

  if (member.department === 'kitchen') {
    const isZeroWaste = Number(m.wasteRatePct ?? 1) === 0;
    return (
      <div className="text-right">
        <p className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
          {m.batchesCompleted || 0} {isId ? 'Batch Produksi' : 'Prod. Batches'}
        </p>
        <p
          className={`mt-0.5 text-[11px] font-semibold tabular-nums ${
            isZeroWaste
              ? 'text-[var(--app-success-text)]'
              : 'text-[var(--app-text-secondary)]'
          }`}
        >
          {isZeroWaste
            ? isId
              ? 'Zero Waste Bahan'
              : 'Zero Material Waste'
            : `Target: ${m.batchTargetPct ?? 100}%`}
        </p>
      </div>
    );
  }

  if (member.department === 'logistics') {
    return (
      <div className="text-right">
        <p className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
          {m.deliveriesCompleted || 0} {isId ? 'Antaran' : 'Deliveries'}
        </p>
        <p className="mt-0.5 text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
          {isId ? 'Ketepatan' : 'On-Time'} {m.onTimeRatePct ?? 98}% • Rating{' '}
          {m.serviceRating ?? 4.8}/5
        </p>
      </div>
    );
  }

  const showAccuracyHighlight = member.id === 'STF-014' || member.role === 'backup';
  return (
    <div className="text-right">
      <p className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
        {m.transactionsCount || 0} {isId ? 'Transaksi' : 'Transactions'}
      </p>
      {showAccuracyHighlight ? (
        <p className="mt-0.5 text-[11px] font-semibold text-[var(--app-success-text)] tabular-nums">
          {isId ? `Akurasi ${m.cashAccuracyPct ?? 100}%` : `${m.cashAccuracyPct ?? 100}% Accuracy`}
        </p>
      ) : (
        <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
          {formatRupiah(m.revenueHandled || 0, true)}
        </p>
      )}
    </div>
  );
}

export default function StaffTable({
  rows,
  allStaffCount,
  totalEntries,
  page,
  pageSize,
  totalPages,
  onChangePage,
  onViewProfile,
  onEditStaff,
  onChangeShift,
  onViewPerformance,
  onOpenAttendance,
  onManagePermission,
  onToggleStatus,
  onClearFilters,
  onOpenAddStaff,
  permissions,
  hasContactPermission,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [menuState, setMenuState] = useState(null);

  const handleToggleMenu = (member, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState((prev) => {
      if (prev && prev.staff.id === member.id) return null;
      const estimatedHeight = 290;
      const openUpward =
        rect.bottom + estimatedHeight > window.innerHeight - 16 &&
        rect.top > estimatedHeight;
      return {
        staff: member,
        top: openUpward ? Math.max(12, rect.top - estimatedHeight) : rect.bottom + 4,
        right: Math.max(12, window.innerWidth - rect.right),
      };
    });
  };

  const startIndex = totalEntries === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(totalEntries, page * pageSize);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <section
      aria-labelledby="staff-directory-heading"
      className="overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-xs transition-colors"
    >
      {/* Card Header */}
      <div className="flex flex-col gap-2.5 border-b border-[var(--app-divider)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Users className="h-4 w-4" />
          </div>
          <h2
            id="staff-directory-heading"
            className="text-sm font-extrabold uppercase tracking-wide text-[var(--app-text-primary)]"
          >
            {copy.directoryTitle}
          </h2>
          <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-xs font-bold text-[var(--app-text-primary)] tabular-nums">
            {totalEntries} {copy.totalDataSuffix}
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-warning-text)]">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-[var(--app-warning)]"
          />
          <span>{copy.attendanceSyncBadge}</span>
        </div>
      </div>

      {/* Empty States */}
      {allStaffCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId ? 'Belum Ada Anggota Tim' : 'No Team Members Yet'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Tambahkan anggota tim untuk mulai mengelola jadwal dan aktivitas gerai.'
              : 'Add team members to start managing schedules and store operations.'}
          </p>
          <button
            type="button"
            onClick={onOpenAddStaff}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Tambah Anggota Staf' : 'Add Staff Member'}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId
              ? 'Tidak ada anggota staf yang sesuai filter'
              : 'No matching team members found'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Ubah kata kunci pencarian, kategori departemen, peran, atau filter status.'
              : 'Adjust your search keyword, department tab, role, or status filter.'}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetFilter}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                  <th scope="col" className="whitespace-nowrap py-3.5 pl-5 pr-3">
                    {isId ? 'STAF & ID' : 'STAFF & ID'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    {isId ? 'PERAN / POSISI' : 'ROLE / POSITION'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    {isId ? 'JADWAL SHIFT' : 'SHIFT SCHEDULE'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right">
                    {isId ? 'TOTAL AKTIVITAS / PERFORMA' : 'ACTIVITY / PERFORMANCE'}
                  </th>
                  <th scope="col" className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right">
                    {isId ? 'AKSI' : 'ACTION'}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--app-divider)]">
                {rows.map((member) => {
                  const avatarCls =
                    AVATAR_STYLES[member.avatarTone] || AVATAR_STYLES.slate;
                  const statusBadgeCls = getOperationalBadgeClasses(member);
                  const contactText = hasContactPermission
                    ? member.phone || '-'
                    : isId
                      ? 'Kontak Terbatas'
                      : 'Restricted';

                  return (
                    <tr
                      key={member.id}
                      className={`group transition-colors ${
                        member.status === 'inactive'
                          ? 'bg-[var(--app-surface-secondary)] opacity-75'
                          : 'hover:bg-[var(--app-primary-subtle)]'
                      }`}
                    >
                      {/* Staf & ID */}
                      <td className="py-3.5 pl-5 pr-3 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewProfile(member)}
                          className="flex items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                        >
                          <div
                            aria-hidden="true"
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                          >
                            {member.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-extrabold text-[var(--app-text-primary)] transition-colors group-hover:text-[var(--app-primary-accent)]">
                                {member.name}
                              </span>
                              <span
                                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeCls}`}
                              >
                                {isId ? member.statusBadgeId : member.statusBadgeEn}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                              ID #{member.id} • {contactText}
                            </p>
                          </div>
                        </button>
                      </td>

                      {/* Peran / Posisi */}
                      <td className="px-3 py-3.5 align-middle">
                        <p className="text-xs font-bold text-[var(--app-text-primary)]">
                          {member.position}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                          {isId ? member.responsibilityId : member.responsibilityEn}
                        </p>
                      </td>

                      {/* Jadwal Shift */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <ShiftScheduleBadge member={member} lang={lang} />
                      </td>

                      {/* Total Aktivitas / Performa */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <ActivityMetricCell member={member} lang={lang} />
                      </td>

                      {/* Aksi */}
                      <td className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right align-middle">
                        <button
                          type="button"
                          data-staff-action-trigger="true"
                          onClick={(e) => handleToggleMenu(member, e)}
                          aria-expanded={menuState?.staff.id === member.id}
                          aria-haspopup="menu"
                          aria-label={`${isId ? 'Menu aksi staf' : 'Staff actions'}: ${member.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                        >
                          <MoreVertical className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <ul className="divide-y divide-[var(--app-divider)] md:hidden">
            {rows.map((member) => {
              const avatarCls =
                AVATAR_STYLES[member.avatarTone] || AVATAR_STYLES.slate;
              const statusBadgeCls = getOperationalBadgeClasses(member);

              return (
                <li key={member.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onViewProfile(member)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      <div
                        aria-hidden="true"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                      >
                        {member.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-[var(--app-text-primary)]">
                            {member.name}
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeCls}`}
                          >
                            {isId ? member.statusBadgeId : member.statusBadgeEn}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
                          ID #{member.id} • {member.position}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-staff-action-trigger="true"
                      onClick={(e) => handleToggleMenu(member, e)}
                      aria-label={`${isId ? 'Aksi staf' : 'Staff actions'}: ${member.name}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]"
                    >
                      <MoreVertical className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <ShiftScheduleBadge member={member} lang={lang} />
                    <ActivityMetricCell member={member} lang={lang} />
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Floating Staff Action Menu */}
          <StaffActionMenu
            menuState={menuState}
            onClose={() => setMenuState(null)}
            onViewProfile={onViewProfile}
            onEditStaff={onEditStaff}
            onChangeShift={onChangeShift}
            onViewPerformance={onViewPerformance}
            onOpenAttendance={onOpenAttendance}
            onManagePermission={onManagePermission}
            onToggleStatus={onToggleStatus}
            permissions={permissions}
            lang={lang}
          />

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-[var(--app-divider)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--app-text-secondary)] tabular-nums">
              {isId ? 'Menampilkan' : 'Showing'}{' '}
              <span className="font-bold text-[var(--app-text-primary)]">
                {startIndex}-{endIndex}
              </span>{' '}
              {isId ? 'dari' : 'of'}{' '}
              <span className="font-bold text-[var(--app-text-primary)]">
                {totalEntries}
              </span>{' '}
              {isId ? 'staf gerai' : 'outlet staff'}
            </p>

            <nav
              aria-label={isId ? 'Navigasi halaman daftar staf' : 'Staff pagination'}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => onChangePage(page - 1)}
                disabled={page <= 1}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-text-primary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Sebelumnya' : 'Prev'}</span>
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span
                      key={item}
                      className="px-1.5 text-xs font-bold text-[var(--app-text-muted)]"
                    >
                      ...
                    </span>
                  );
                }
                const isActivePage = item === page;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onChangePage(item)}
                    aria-current={isActivePage ? 'page' : undefined}
                    className={`flex h-9 min-w-[36px] items-center justify-center rounded-xl px-2.5 text-xs font-bold tabular-nums transition-colors ${
                      isActivePage
                        ? 'bg-[var(--app-primary)] text-white shadow-xs hover:bg-[var(--app-primary-hover)]'
                        : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onChangePage(page + 1)}
                disabled={page >= totalPages}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-text-primary)] disabled:opacity-40"
              >
                <span>{isId ? 'Berikutnya' : 'Next'}</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </nav>
          </div>
        </>
      )}
    </section>
  );
}
