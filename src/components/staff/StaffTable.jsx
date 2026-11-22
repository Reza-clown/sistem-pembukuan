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
    'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-200',
  emerald:
    'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-200',
  sky: 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-200',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-200',
  indigo:
    'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-200',
  slate:
    'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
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
    return 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
  }
  if (member.role === 'owner') {
    return 'border-orange-200 bg-orange-50 text-[#C24615] dark:border-orange-500/30 dark:bg-orange-950/60 dark:text-orange-300';
  }
  if (member.operationalStatus === 'active_pos') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300';
  }
  if (member.operationalStatus === 'off' || member.operationalStatus === 'leave') {
    return 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
  }
  if (member.operationalStatus === 'excused') {
    return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300';
  }
  if (member.department === 'kitchen') {
    return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300';
  }
  if (member.department === 'logistics') {
    return 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300';
  }
  return 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';
}

function ShiftScheduleBadge({ member, lang }) {
  const isId = lang === 'ID';
  const label = isId ? member.shiftLabelId : member.shiftLabelEn;

  if (member.operationalStatus === 'off' || member.status === 'inactive') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400">
        <CalendarOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (member.defaultShiftId === 'SHIFT-FLEX' || member.role === 'owner') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
        <InfinityIcon className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-300" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (member.defaultShiftId === 'SHIFT-MORNING') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
        <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="tabular-nums">{label}</span>
      </span>
    );
  }

  if (member.defaultShiftId === 'SHIFT-AFTERNOON') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300">
        <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="tabular-nums">{label}</span>
      </span>
    );
  }

  if (member.defaultShiftId === 'SHIFT-ONCALL' || member.department === 'logistics') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300">
        <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
      <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-300" aria-hidden="true" />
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
        <p className="text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
          {m.batchesCompleted || 0} {isId ? 'Batch Produksi' : 'Prod. Batches'}
        </p>
        <p
          className={`mt-0.5 text-[11px] font-semibold tabular-nums ${
            isZeroWaste
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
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
        <p className="text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
          {m.deliveriesCompleted || 0} {isId ? 'Antaran' : 'Deliveries'}
        </p>
        <p className="mt-0.5 text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
          {isId ? 'Ketepatan' : 'On-Time'} {m.onTimeRatePct ?? 98}% • Rating{' '}
          {m.serviceRating ?? 4.8}/5
        </p>
      </div>
    );
  }

  const showAccuracyHighlight = member.id === 'STF-014' || member.role === 'backup';
  return (
    <div className="text-right">
      <p className="text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
        {m.transactionsCount || 0} {isId ? 'Transaksi' : 'Transactions'}
      </p>
      {showAccuracyHighlight ? (
        <p className="mt-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
          {isId ? `Akurasi ${m.cashAccuracyPct ?? 100}%` : `${m.cashAccuracyPct ?? 100}% Accuracy`}
        </p>
      ) : (
        <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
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
      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Card Header */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <Users className="h-4 w-4" />
          </div>
          <h2
            id="staff-directory-heading"
            className="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-white"
          >
            {copy.directoryTitle}
          </h2>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {totalEntries} {copy.totalDataSuffix}
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-amber-500"
          />
          <span>{copy.attendanceSyncBadge}</span>
        </div>
      </div>

      {/* Empty States */}
      {allStaffCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId ? 'Belum Ada Anggota Tim' : 'No Team Members Yet'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Tambahkan anggota tim untuk mulai mengelola jadwal dan aktivitas gerai.'
              : 'Add team members to start managing schedules and store operations.'}
          </p>
          <button
            type="button"
            onClick={onOpenAddStaff}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Tambah Anggota Staf' : 'Add Staff Member'}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId
              ? 'Tidak ada anggota staf yang sesuai filter'
              : 'No matching team members found'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Ubah kata kunci pencarian, kategori departemen, peran, atau filter status.'
              : 'Adjust your search keyword, department tab, role, or status filter.'}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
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

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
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
                          ? 'bg-slate-50/70 opacity-75 dark:bg-slate-900/30'
                          : 'hover:bg-orange-50/35 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Staf & ID */}
                      <td className="py-3.5 pl-5 pr-3 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewProfile(member)}
                          className="flex items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                        >
                          <div
                            aria-hidden="true"
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                          >
                            {member.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-extrabold text-slate-900 transition-colors group-hover:text-[#C24615] dark:text-white dark:group-hover:text-orange-300">
                                {member.name}
                              </span>
                              <span
                                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeCls}`}
                              >
                                {isId ? member.statusBadgeId : member.statusBadgeEn}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                              ID #{member.id} • {contactText}
                            </p>
                          </div>
                        </button>
                      </td>

                      {/* Peran / Posisi */}
                      <td className="px-3 py-3.5 align-middle">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {member.position}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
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
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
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
          <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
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
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                    >
                      <div
                        aria-hidden="true"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                      >
                        {member.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                            {member.name}
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeCls}`}
                          >
                            {isId ? member.statusBadgeId : member.statusBadgeEn}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                          ID #{member.id} • {member.position}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-staff-action-trigger="true"
                      onClick={(e) => handleToggleMenu(member, e)}
                      aria-label={`${isId ? 'Aksi staf' : 'Staff actions'}: ${member.name}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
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
          <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-600 tabular-nums dark:text-slate-300">
              {isId ? 'Menampilkan' : 'Showing'}{' '}
              <span className="font-bold text-slate-900 dark:text-white">
                {startIndex}-{endIndex}
              </span>{' '}
              {isId ? 'dari' : 'of'}{' '}
              <span className="font-bold text-slate-900 dark:text-white">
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
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Sebelumnya' : 'Prev'}</span>
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span
                      key={item}
                      className="px-1.5 text-xs font-bold text-slate-400"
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
                        ? 'bg-[#C24615] text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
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
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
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
