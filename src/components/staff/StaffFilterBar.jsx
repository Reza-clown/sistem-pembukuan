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
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 shadow-xs transition-colors sm:p-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Search Staff */}
        <div className="relative flex-1 min-w-0 xl:max-w-lg">
          <label htmlFor="staff-search-input" className="sr-only">
            {copy.searchPlaceholder}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
          />
          <input
            id="staff-search-input"
            type="search"
            value={searchQuery}
            onChange={(event) => onChangeSearch(event.target.value)}
            placeholder={copy.searchPlaceholder}
            className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-10 pr-9 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15 sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label={isId ? 'Hapus pencarian staf' : 'Clear staff search'}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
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
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="staff-role-select"
              value={roleFilter}
              onChange={(event) => onChangeRoleFilter(event.target.value)}
              className="h-11 w-full min-w-[175px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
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
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="staff-status-select"
              value={statusFilter}
              onChange={(event) => onChangeStatusFilter(event.target.value)}
              className="h-11 w-full min-w-[155px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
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
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="staff-sort-select"
              value={sortBy}
              onChange={(event) => onChangeSortBy(event.target.value)}
              className="h-11 w-full min-w-[190px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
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
            className={`flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              hasActiveFilters
                ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)] hover:opacity-90'
                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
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
