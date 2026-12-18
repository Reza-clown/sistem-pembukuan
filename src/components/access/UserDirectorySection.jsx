import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Loader2,
  Mail,
  Plus,
  RotateCcw,
  Search,
  SearchX,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  PERMISSION_CAPABILITIES,
  PERMISSION_ROLES,
} from '../../constants/permissions';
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
  isOwner = false,
  approvingUserId = null,
  onApproveUser = null,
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
      className="surface-card overflow-hidden rounded-2xl"
    >
      {/* Filter & Toolbar */}
      <div className="flex flex-col gap-3 border-b border-[var(--app-divider)] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2.5">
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
              {isId ? 'Daftar Pengguna' : 'User Accounts'}
            </h2>
            <p className="text-xs text-[var(--app-text-muted)] tabular-nums">
              {totalEntries} {isId ? 'akun' : 'accounts'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-initial">
            <label htmlFor="access-user-search" className="sr-only">
              {isId
                ? 'Cari nama atau email pengguna'
                : 'Search user name or email'}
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
              placeholder={isId ? 'Cari nama atau email...' : 'Search name or email...'}
              className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary)]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                aria-label={isId ? 'Hapus pencarian pengguna' : 'Clear user search'}
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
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
                className="h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary)] focus:outline-none"
              >
                <option value="all">
                  {isId ? 'Semua Peran' : 'All Roles'}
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
                className="h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary)] focus:outline-none"
              >
                <option value="all">
                  {isId ? 'Semua Status' : 'All Statuses'}
                </option>
                <option value="active">
                  {isId ? 'Aktif' : 'Active'}
                </option>
                <option value="pending_activation">
                  {isId ? 'Menunggu Aktif' : 'Pending Activation'}
                </option>
                <option value="inactive">
                  {isId ? 'Nonaktif' : 'Inactive'}
                </option>
                <option value="missing_email">
                  {isId ? 'Belum Ada Email' : 'Missing Email'}
                </option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="btn-press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-card-bg)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Empty States */}
      {allUsersCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-bold text-[var(--app-text-primary)]">
            {isId ? 'Belum ada akun pengguna' : 'No user accounts yet'}
          </h3>
          <button
            type="button"
            onClick={onOpenCreateUser}
            className="btn-press mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Tambah User' : 'Add User'}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]">
            <SearchX className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-bold text-[var(--app-text-primary)]">
            {isId ? 'Tidak ada akun yang cocok' : 'No matching accounts'}
          </h3>
          <button
            type="button"
            onClick={onResetFilters}
            className="btn-press mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Reset Filter' : 'Reset Filters'}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[740px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
                  <th scope="col" className="py-3 pl-5 pr-3">
                    {isId ? 'Pengguna' : 'User'}
                  </th>
                  <th scope="col" className="px-3 py-3">
                    {isId ? 'Peran & Izin' : 'Role'}
                  </th>
                  <th scope="col" className="px-3 py-3">
                    {isId ? 'Login Terakhir' : 'Last Login'}
                  </th>
                  <th scope="col" className="px-3 py-3">
                    {isId ? 'Status' : 'Status'}
                  </th>
                  <th scope="col" className="py-3 pl-3 pr-5 text-right">
                    {isId ? 'Aksi' : 'Actions'}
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
                  const isUnverified = user.isEmailVerified === false;
                  const isPendingActivation = isUnverified || isInactive;
                  const isApprovingThis = approvingUserId === user.id;

                  return (
                    <tr
                      key={user.id}
                      className={`transition-colors ${
                        isUnverified
                          ? 'bg-[var(--app-warning-bg)]/35 hover:bg-[var(--app-warning-bg)]/55'
                          : isInactive
                            ? 'bg-[var(--app-surface-secondary)]/60 opacity-80'
                            : 'hover:bg-[var(--app-primary-subtle)]'
                      }`}
                    >
                      {/* Pengguna */}
                      <td className="py-3 pl-5 pr-3 align-middle">
                        <div className="flex items-center gap-3">
                          <div
                            aria-hidden="true"
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                          >
                            {user.initials}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                              {user.name}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1 text-xs">
                              {user.email ? (
                                <>
                                  <Mail
                                    className="h-3 w-3 shrink-0 text-[var(--app-text-muted)]"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate text-[11px] font-medium text-[var(--app-text-secondary)]">
                                    {user.email}
                                  </span>
                                </>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--app-warning-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-warning-text)]">
                                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                  <span>{isId ? 'Email belum diatur' : 'No email'}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Peran & Izin */}
                      <td className="px-3 py-3 align-middle">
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
                            <span className="inline-flex items-center rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-warning-text)]">
                              {isId ? 'Kustom' : 'Custom'}
                            </span>
                          )}
                          <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                            {enabledCount}/{PERMISSION_CAPABILITIES.length}
                          </span>
                        </div>
                      </td>

                      {/* Login Terakhir */}
                      <td className="px-3 py-3 align-middle">
                        <p className="text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
                          {user.lastLoginAt
                            ? formatWibDateTime(user.lastLoginAt, lang)
                            : isId
                              ? 'Belum login'
                              : 'Never'}
                        </p>
                            {(user.hasAuthAccount || pwdPolicy.mustChangeOnNextLogin || !pwdPolicy.passwordConfigured || pwdPolicy.hasSessionDigest) && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {user.hasAuthAccount && (
                              <span className="rounded-md bg-[var(--app-success-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-success-text)]">
                                {isId ? 'Login Aktif' : 'Login Active'}
                              </span>
                            )}
                            {!pwdPolicy.passwordConfigured && (
                              <span className="rounded-md bg-[var(--app-warning-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-warning-text)]">
                                {isId ? 'Belum ada password' : 'Needs password'}
                              </span>
                            )}
                            {!user.hasAuthAccount && pwdPolicy.hasSessionDigest && (
                              <span className="rounded-md bg-[var(--app-success-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-success-text)]">
                                {isId ? 'Password diperbarui' : 'Password updated'}
                              </span>
                            )}
                            {pwdPolicy.mustChangeOnNextLogin && (
                              <span className="rounded-md bg-[var(--app-warning-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-warning-text)]">
                                {isId ? 'Wajib ganti' : 'Must change'}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-3 py-3 align-middle">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${
                            isUnverified
                              ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                              : isInactive
                                ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                                : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${
                              isUnverified
                                ? 'bg-[var(--app-warning-text)]'
                                : isInactive
                                  ? 'bg-[var(--app-text-muted)]'
                                  : 'bg-[var(--app-success)]'
                            }`}
                          />
                          <span>
                            {isUnverified
                              ? isId
                                ? 'Menunggu Aktif'
                                : 'Pending Activation'
                              : isInactive
                                ? isId
                                  ? 'Nonaktif'
                                  : 'Inactive'
                                : isId
                                  ? 'Aktif'
                                  : 'Active'}
                          </span>
                        </span>
                      </td>

                      {/* Compact Actions */}
                      <td className="py-3 pl-3 pr-5 text-right align-middle">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {isOwner && isPendingActivation && onApproveUser && (
                            <button
                              type="button"
                              disabled={Boolean(approvingUserId)}
                              onClick={() => onApproveUser(user)}
                              aria-label={`${isId ? 'Aktifkan akun' : 'Activate account'}: ${user.name}`}
                              className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                            >
                              {isApprovingThis ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>
                                {isApprovingThis
                                  ? isId
                                    ? 'Mengaktifkan...'
                                    : 'Activating...'
                                  : isId
                                    ? 'Aktifkan'
                                    : 'Activate'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenEditor(user, 'basic')}
                            aria-label={`${isId ? 'Kelola akun' : 'Manage account'}: ${user.name}`}
                            className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                          >
                            <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Kelola' : 'Manage'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditor(user, 'password')}
                            title={isId ? 'Ganti Password' : 'Change Password'}
                            aria-label={`${isId ? 'Ganti password' : 'Change password'}: ${user.name}`}
                            className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                          >
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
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
              const enabledCount = PERMISSION_CAPABILITIES.filter(
                (c) => effectivePerms[c.id],
              ).length;
              const isInactive = user.status === 'inactive';
              const isUnverified = user.isEmailVerified === false;
              const isPendingActivation = isUnverified || isInactive;
              const isApprovingThis = approvingUserId === user.id;

              return (
                <li
                  key={user.id}
                  className={`space-y-3 p-4 ${
                    isUnverified ? 'bg-[var(--app-warning-bg)]/35' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        aria-hidden="true"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                      >
                        {user.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[var(--app-text-primary)]">
                          {user.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[var(--app-text-secondary)]">
                          {user.email || (isId ? 'Email belum diatur' : 'No email')}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                        isUnverified
                          ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                          : isInactive
                            ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                            : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                      }`}
                    >
                      {isUnverified
                        ? isId
                          ? 'Menunggu Aktif'
                          : 'Pending Activation'
                        : isInactive
                          ? isId
                            ? 'Nonaktif'
                            : 'Inactive'
                          : isId
                            ? 'Aktif'
                            : 'Active'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-0.5 font-bold text-[var(--app-text-secondary)]">
                      {getRoleLabel(effectiveRole)} ({enabledCount}/
                      {PERMISSION_CAPABILITIES.length})
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {isOwner && isPendingActivation && onApproveUser && (
                        <button
                          type="button"
                          disabled={Boolean(approvingUserId)}
                          onClick={() => onApproveUser(user)}
                          className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3 text-xs font-bold text-white shadow-xs hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isApprovingThis ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {isApprovingThis
                              ? isId
                                ? 'Mengaktifkan...'
                                : 'Activating...'
                              : isId
                                ? 'Aktifkan'
                                : 'Activate'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenEditor(user, 'basic')}
                        className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
                      >
                        <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isId ? 'Kelola' : 'Manage'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditor(user, 'password')}
                        aria-label={`${isId ? 'Ganti password' : 'Change password'}: ${user.name}`}
                        className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                      >
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Pagination */}
          <div className="flex flex-col gap-3 border-t border-[var(--app-divider)] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--app-text-muted)] tabular-nums">
              {startIndex}–{endIndex} {isId ? 'dari' : 'of'} {totalEntries}
            </p>

            <nav
              aria-label={isId ? 'Navigasi halaman pengguna' : 'User pagination'}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => onChangePage(safePage - 1)}
                disabled={safePage <= 1}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Prev' : 'Prev'}</span>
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
                    className={`flex h-9 min-w-[36px] items-center justify-center rounded-xl px-2 text-xs font-bold tabular-nums transition-colors ${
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
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] disabled:opacity-40"
              >
                <span>{isId ? 'Next' : 'Next'}</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </nav>
          </div>
        </>
      )}
    </section>
  );
}
