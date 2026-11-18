import React from 'react';
import {
  ArrowUpDown,
  Filter,
  RotateCcw,
  Search,
  UserCog,
  X,
} from 'lucide-react';
import { STAFF_ROLES } from '../../constants/staffData';

export default function StaffFilterBar({
  searchQuery,
  onChangeSearch,
  roleFilter,
  onChangeRoleFilter,
  statusFilter,
  onChangeStatusFilter,
  sortBy,
  onChangeSortBy,
  onResetFilters,
  hasActiveFilters,
  lang,
  copy,
}) {
  const isId = lang === 'ID';

  const statusOptions = [
    { id: 'all', label: `${copy.statusFilterPrefix} ${copy.statusFilterAll}` },
    { id: 'active', label: isId ? 'Aktif' : 'Active' },
    { id: 'on_duty', label: isId ? 'Sedang Bertugas' : 'On Duty' },
    { id: 'off', label: isId ? 'Libur / Off' : 'Off Duty' },
    { id: 'excused', label: isId ? 'Izin' : 'Excused' },
    { id: 'leave', label: isId ? 'Cuti' : 'On Leave' },
    { id: 'inactive', label: isId ? 'Nonaktif' : 'Inactive' },
  ];

  const sortOptions = [
    {
      id: 'perf_desc',
      label: isId ? 'Urutan: Performa Tertinggi' : 'Sort: Highest Performance',
    },
    {
      id: 'perf_asc',
      label: isId ? 'Urutan: Performa Terendah' : 'Sort: Lowest Performance',
    },
    { id: 'name_asc', label: isId ? 'Nama A - Z' : 'Name A - Z' },
    { id: 'name_desc', label: isId ? 'Nama Z - A' : 'Name Z - A' },
    {
      id: 'activity_desc',
      label: isId ? 'Aktivitas Terbanyak' : 'Most Active',
    },
    {
      id: 'incentive_desc',
      label: isId ? 'Insentif Tertinggi' : 'Highest Incentive',
    },
  ];

  return (
    <section
      aria-label={isId ? 'Toolbar Pencarian & Filter Staf' : 'Staff Search & Filter Toolbar'}
      className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28] sm:p-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Search Staff */}
        <div className="relative flex-1 min-w-0 xl:max-w-lg">
          <label htmlFor="staff-search-input" className="sr-only">
            {copy.searchPlaceholder}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            id="staff-search-input"
            type="search"
            value={searchQuery}
            onChange={(event) => onChangeSearch(event.target.value)}
            placeholder={copy.searchPlaceholder}
            className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-9 text-xs font-medium text-slate-800 placeholder:text-slate-400 transition-colors focus:border-[#C24615] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-orange-400 dark:focus:bg-slate-900 sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label={isId ? 'Hapus pencarian staf' : 'Clear staff search'}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Role Filter */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="staff-role-select" className="sr-only">
              {isId ? 'Filter peran staf' : 'Filter staff role'}
            </label>
            <UserCog
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="staff-role-select"
              value={roleFilter}
              onChange={(event) => onChangeRoleFilter(event.target.value)}
              className="h-11 w-full min-w-[175px] rounded-xl border border-slate-200 bg-white pl-9 pr-7 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              <option value="all">
                {copy.roleFilterPrefix} {copy.roleFilterAll}
              </option>
              {STAFF_ROLES.map((role) => (
                <option key={role.id} value={role.id}>
                  {isId ? role.labelId : role.labelEn}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="staff-status-select" className="sr-only">
              {isId ? 'Filter status staf' : 'Filter staff status'}
            </label>
            <Filter
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="staff-status-select"
              value={statusFilter}
              onChange={(event) => onChangeStatusFilter(event.target.value)}
              className="h-11 w-full min-w-[155px] rounded-xl border border-slate-200 bg-white pl-9 pr-7 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              {statusOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Order */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="staff-sort-select" className="sr-only">
              {isId ? 'Urutan data staf' : 'Sort staff'}
            </label>
            <ArrowUpDown
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="staff-sort-select"
              value={sortBy}
              onChange={(event) => onChangeSortBy(event.target.value)}
              className="h-11 w-full min-w-[190px] rounded-xl border border-slate-200 bg-white pl-9 pr-7 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              {sortOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
          <button
            type="button"
            onClick={onResetFilters}
            aria-label={copy.resetFilter}
            title={copy.resetFilter}
            className={`flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
              hasActiveFilters
                ? 'border-[#F3C5A8] bg-[#FFF8F2] text-[#C24615] hover:bg-[#FFEFE5] dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-950/70'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{copy.resetFilter}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
