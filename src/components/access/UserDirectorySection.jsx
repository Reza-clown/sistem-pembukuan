import React from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Mail,
  Plus,
  RotateCcw,
  Search,
  SearchX,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  PERMISSION_CAPABILITIES,
  PERMISSION_ROLES,
} from '../../constants/staffData';
import {
  getStaffEffectivePermissions,
  getUserPasswordPolicyState,
  hasCustomPermissionOverrides,
  resolvePermissionRoleForStaff,
} from '../../services/permissionService';
import { formatWibDateTime } from '../../utils/dateFormatter';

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

export default function UserDirectorySection({
  users,
  allUsersCount,
  page,
  pageSize,
  onChangePage,
  searchQuery,
  onChangeSearch,
  roleFilter,
  onChangeRoleFilter,
  statusFilter,
  onChangeStatusFilter,
  hasActiveFilters,
  onResetFilters,
  onOpenEditor,
  onOpenCreateUser,
  lang,
}) {
  const isId = lang === 'ID';
  const totalEntries = users.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = users.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const startIndex = totalEntries === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(totalEntries, safePage * pageSize);
  const pageNumbers = getPageNumbers(safePage, totalPages);

  const getRoleLabel = (roleId) => {
    const found = PERMISSION_ROLES.find((r) => r.id === roleId);
    if (!found) return roleId;
    return isId ? found.labelId : found.labelEn;
  };

  return (
    <section
      aria-labelledby="user-directory-heading"
      className="overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-xs"
    >
      {/* Filter & Toolbar */}
      <div className="flex flex-col gap-3 border-b border-[var(--app-divider)] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h2
              id="user-directory-heading"
              className="text-sm font-extrabold text-[var(--app-text-primary)]"
            >
              {isId ? 'Daftar Akun Pengguna Sistem' : 'System User Accounts'}
            </h2>
            <p className="text-xs text-[var(--app-text-secondary)]">
              {isId
                ? `${totalEntries} akun ditampilkan dari total ${allUsersCount} pengguna terdaftar`
                : `Showing ${totalEntries} of ${allUsersCount} registered accounts`}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-[220px] flex-1 sm:w-64 sm:flex-initial">
            <label htmlFor="access-user-search" className="sr-only">
              {isId
                ? 'Cari nama, email, ID, atau jabatan pengguna'
                : 'Search user name, email, ID, or position'}
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <input
              id="access-user-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder={
                isId
                  ? 'Cari email, nama, atau ID...'
                  : 'Search email, name, or ID...'
              }
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-9 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                aria-label={isId ? 'Hapus pencarian pengguna' : 'Clear user search'}
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div>
              <label htmlFor="access-role-filter" className="sr-only">
                {isId ? 'Filter role pengguna' : 'Filter by role'}
              </label>
              <select
                id="access-role-filter"
                value={roleFilter}
                onChange={(e) => onChangeRoleFilter(e.target.value)}
                className="h-11 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
              >
                <option value="all">
                  {isId ? 'Semua Role' : 'All Roles'}
                </option>
                {PERMISSION_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isId ? r.labelId : r.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="access-status-filter" className="sr-only">
                {isId ? 'Filter status akun' : 'Filter by account status'}
              </label>
              <select
                id="access-status-filter"
                value={statusFilter}
                onChange={(e) => onChangeStatusFilter(e.target.value)}
                className="h-11 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20"
              >
                <option value="all">
                  {isId ? 'Semua Status' : 'All Statuses'}
                </option>
                <option value="active">
                  {isId ? 'Akun Aktif' : 'Active Accounts'}
                </option>
                <option value="inactive">
                  {isId ? 'Akun Nonaktif' : 'Inactive Accounts'}
                </option>
                <option value="missing_email">
                  {isId ? 'Email Belum Diatur' : 'Missing Email'}
                </option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Reset' : 'Reset'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Empty States */}
      {allUsersCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId ? 'Belum Ada Akun Pengguna Sistem' : 'No System User Accounts Yet'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Tambahkan akun pengguna berbasis email untuk mengatur informasi dasar, role RBAC, dan password akses.'
              : 'Add an email-based user account to configure basic info, RBAC role, and login password.'}
          </p>
          <button
            type="button"
            onClick={onOpenCreateUser}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Tambah User Baru' : 'Add New User'}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId
              ? 'Tidak ada akun pengguna yang sesuai filter'
              : 'No matching user accounts found'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Ubah kata kunci email/nama atau atur ulang filter role dan status akun.'
              : 'Adjust your email/name query or reset role and account status filters.'}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Reset Filter' : 'Reset Filters'}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-xs font-bold text-[var(--app-text-secondary)]">
                  <th scope="col" className="py-3.5 pl-5 pr-3">
                    {isId ? 'Pengguna & Email' : 'User & Email'}
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    {isId ? 'Role & Izin' : 'Role & Permissions'}
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    {isId ? 'Keamanan & Login' : 'Security & Login'}
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    {isId ? 'Status' : 'Status'}
                  </th>
                  <th scope="col" className="py-3.5 pl-3 pr-5 text-right">
                    {isId ? 'Pengaturan' : 'Settings'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-divider)]">
                {paginatedUsers.map((user) => {
                  const avatarCls =
                    AVATAR_STYLES[user.avatarTone] || AVATAR_STYLES.slate;
                  const effectiveRole = resolvePermissionRoleForStaff(user);
                  const effectivePerms = getStaffEffectivePermissions(user);
                  const customDiff = hasCustomPermissionOverrides(user);
                  const enabledCount = PERMISSION_CAPABILITIES.filter(
                    (c) => effectivePerms[c.id],
                  ).length;
                  const pwdPolicy = getUserPasswordPolicyState(user);
                  const isInactive = user.status === 'inactive';

                  return (
                    <tr
                      key={user.id}
                      className={`transition-colors ${
                        isInactive
                          ? 'bg-[var(--app-surface-secondary)] opacity-80'
                          : 'hover:bg-[var(--app-primary-subtle)]'
                      }`}
                    >
                      {/* Pengguna & Email */}
                      <td className="py-3.5 pl-5 pr-3 align-middle">
                        <div className="flex items-center gap-3">
                          <div
                            aria-hidden="true"
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                          >
                            {user.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-extrabold text-[var(--app-text-primary)]">
                                {user.name}
                              </span>
                              <span className="rounded-md border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--app-text-secondary)] tabular-nums">
                                #{user.id}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                              <Mail
                                className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
                                aria-hidden="true"
                              />
                              {user.email ? (
                                <span className="truncate font-semibold text-[var(--app-text-secondary)]">
                                  {user.email}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--app-warning-bg)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--app-warning-text)]">
                                  <AlertTriangle
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {isId ? 'Email belum diatur' : 'Email missing'}
                                  </span>
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                              {user.position}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Role & Izin */}
                      <td className="px-3 py-3.5 align-middle">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                              effectiveRole === 'owner'
                                ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                            }`}
                          >
                            {getRoleLabel(effectiveRole)}
                          </span>
                          {customDiff.isCustom && (
                            <span className="inline-flex items-center rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-warning-text)]">
                              {isId ? 'Kustom' : 'Custom'}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                          {enabledCount}/{PERMISSION_CAPABILITIES.length}{' '}
                          {isId ? 'izin aktif' : 'active permissions'}
                        </p>
                      </td>

                      {/* Keamanan & Login */}
                      <td className="px-3 py-3.5 align-middle">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                pwdPolicy.hasSessionDigest
                                  ? 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                                  : pwdPolicy.passwordConfigured
                                    ? 'bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                                    : 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                              }`}
                            >
                              {pwdPolicy.hasSessionDigest
                                ? isId
                                  ? 'Password diperbarui (sesi)'
                                  : 'Password updated (session)'
                                : pwdPolicy.passwordConfigured
                                  ? isId
                                    ? 'Password aktif'
                                    : 'Password active'
                                  : isId
                                    ? 'Perlu atur password'
                                    : 'Needs password'}
                            </span>
                            {pwdPolicy.mustChangeOnNextLogin && (
                              <span className="rounded-md bg-[var(--app-warning-bg)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--app-warning-text)]">
                                {isId ? 'Wajib ganti' : 'Must change'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--app-text-muted)] tabular-nums">
                            {isId ? 'Login:' : 'Login:'}{' '}
                            {user.lastLoginAt
                              ? formatWibDateTime(user.lastLoginAt, lang)
                              : isId
                                ? 'Belum pernah'
                                : 'Never'}
                          </p>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-3 py-3.5 align-middle">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                            isInactive
                              ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                              : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${
                              isInactive ? 'bg-[var(--app-text-muted)]' : 'bg-[var(--app-success)]'
                            }`}
                          />
                          <span>
                            {isInactive
                              ? isId
                                ? 'Nonaktif'
                                : 'Inactive'
                              : isId
                                ? 'Aktif'
                                : 'Active'}
                          </span>
                        </span>
                      </td>

                      {/* Pengaturan Inline Buttons */}
                      <td className="py-3.5 pl-3 pr-5 text-right align-middle">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenEditor(user, 'basic')}
                            aria-label={`${isId ? 'Kelola akun' : 'Manage account'}: ${user.name}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                          >
                            <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Kelola Akun' : 'Account'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditor(user, 'permissions')}
                            aria-label={`${isId ? 'Atur role dan permissions' : 'Edit role and permissions'}: ${user.name}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Role & Izin' : 'Role & Perms'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditor(user, 'password')}
                            aria-label={`${isId ? 'Ganti password akun' : 'Change password'}: ${user.name}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                          >
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Password' : 'Password'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <ul className="divide-y divide-[var(--app-divider)] md:hidden">
            {paginatedUsers.map((user) => {
              const avatarCls =
                AVATAR_STYLES[user.avatarTone] || AVATAR_STYLES.slate;
              const effectiveRole = resolvePermissionRoleForStaff(user);
              const effectivePerms = getStaffEffectivePermissions(user);
              const customDiff = hasCustomPermissionOverrides(user);
              const enabledCount = PERMISSION_CAPABILITIES.filter(
                (c) => effectivePerms[c.id],
              ).length;
              const pwdPolicy = getUserPasswordPolicyState(user);
              const isInactive = user.status === 'inactive';

              return (
                <li key={user.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        aria-hidden="true"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                      >
                        {user.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-[var(--app-text-primary)]">
                            {user.name}
                          </span>
                          <span className="rounded-md border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--app-text-secondary)] tabular-nums">
                            #{user.id}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold text-[var(--app-text-secondary)]">
                          {user.email || (isId ? 'Email belum diatur' : 'Email missing')}
                        </p>
                        <p className="text-[11px] text-[var(--app-text-muted)]">
                          {user.position}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                        isInactive
                          ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                          : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                      }`}
                    >
                      {isInactive
                        ? isId
                          ? 'Nonaktif'
                          : 'Inactive'
                        : isId
                          ? 'Aktif'
                          : 'Active'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-0.5 font-bold text-[var(--app-text-secondary)]">
                      {getRoleLabel(effectiveRole)} ({enabledCount}/
                      {PERMISSION_CAPABILITIES.length})
                    </span>
                    {customDiff.isCustom && (
                      <span className="rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2 py-0.5 font-bold text-[var(--app-warning-text)]">
                        {isId ? 'Izin Kustom' : 'Custom'}
                      </span>
                    )}
                    {pwdPolicy.mustChangeOnNextLogin && (
                      <span className="rounded-lg bg-[var(--app-warning-bg)] px-2 py-0.5 font-bold text-[var(--app-warning-text)]">
                        {isId ? 'Wajib ganti password' : 'Must change password'}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2 xs:grid-cols-3 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => onOpenEditor(user, 'basic')}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Info Dasar' : 'Basic Info'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEditor(user, 'permissions')}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Role & Izin' : 'Role & Perms'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEditor(user, 'password')}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Password' : 'Password'}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Pagination */}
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
              {isId ? 'akun pengguna' : 'user accounts'}
            </p>

            <nav
              aria-label={isId ? 'Navigasi halaman pengguna' : 'User pagination'}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => onChangePage(safePage - 1)}
                disabled={safePage <= 1}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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
                const isActivePage = item === safePage;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onChangePage(item)}
                    aria-current={isActivePage ? 'page' : undefined}
                    className={`flex h-10 min-w-[40px] items-center justify-center rounded-xl px-2.5 text-xs font-bold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                      isActivePage
                        ? 'bg-[var(--app-primary)] text-white shadow-xs'
                        : 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onChangePage(safePage + 1)}
                disabled={safePage >= totalPages}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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
