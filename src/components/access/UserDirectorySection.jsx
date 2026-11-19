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
    'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200',
  emerald:
    'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-200',
  sky: 'bg-sky-100 text-sky-900 dark:bg-sky-950/80 dark:text-sky-200',
  rose: 'bg-rose-100 text-rose-900 dark:bg-rose-950/80 dark:text-rose-200',
  indigo:
    'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/80 dark:text-indigo-200',
  slate:
    'bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-slate-200',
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
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Filter & Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h2
              id="user-directory-heading"
              className="text-sm font-extrabold text-slate-900 dark:text-white"
            >
              {isId ? 'Daftar Akun Pengguna Sistem' : 'System User Accounts'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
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
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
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
              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-9 pr-9 text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:border-[#C24615] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C24615]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                aria-label={isId ? 'Hapus pencarian pengguna' : 'Clear user search'}
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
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
                className="h-11 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-800 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                className="h-11 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-800 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId ? 'Belum Ada Akun Pengguna Sistem' : 'No System User Accounts Yet'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-600 dark:text-slate-300">
            {isId
              ? 'Tambahkan akun pengguna berbasis email untuk mengatur informasi dasar, role RBAC, dan password akses.'
              : 'Add an email-based user account to configure basic info, RBAC role, and login password.'}
          </p>
          <button
            type="button"
            onClick={onOpenCreateUser}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Tambah User Baru' : 'Add New User'}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId
              ? 'Tidak ada akun pengguna yang sesuai filter'
              : 'No matching user accounts found'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-600 dark:text-slate-300">
            {isId
              ? 'Ubah kata kunci email/nama atau atur ulang filter role dan status akun.'
              : 'Adjust your email/name query or reset role and account status filters.'}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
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
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-bold text-slate-700 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-200">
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
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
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
                          ? 'bg-slate-50/70 opacity-80 dark:bg-slate-900/35'
                          : 'hover:bg-orange-50/30 dark:hover:bg-slate-800/40'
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
                              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                                {user.name}
                              </span>
                              <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                #{user.id}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                              <Mail
                                className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400"
                                aria-hidden="true"
                              />
                              {user.email ? (
                                <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                                  {user.email}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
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
                            <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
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
                                ? 'border-orange-200 bg-orange-50 text-[#C24615] dark:border-orange-500/30 dark:bg-orange-950/60 dark:text-orange-300'
                                : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {getRoleLabel(effectiveRole)}
                          </span>
                          {customDiff.isCustom && (
                            <span className="inline-flex items-center rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-300">
                              {isId ? 'Kustom' : 'Custom'}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] font-medium text-slate-600 tabular-nums dark:text-slate-300">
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
                                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : pwdPolicy.passwordConfigured
                                    ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                    : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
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
                              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                {isId ? 'Wajib ganti' : 'Must change'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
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
                              ? 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${
                              isInactive ? 'bg-slate-500' : 'bg-emerald-600'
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
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 transition-colors hover:border-[#C24615]/50 hover:bg-orange-50/60 hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-orange-400/50 dark:hover:bg-slate-800 dark:hover:text-orange-300"
                          >
                            <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Kelola Akun' : 'Account'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditor(user, 'permissions')}
                            aria-label={`${isId ? 'Atur role dan permissions' : 'Edit role and permissions'}: ${user.name}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 transition-colors hover:border-[#C24615]/50 hover:bg-orange-50/60 hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-orange-400/50 dark:hover:bg-slate-800 dark:hover:text-orange-300"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Role & Izin' : 'Role & Perms'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditor(user, 'password')}
                            aria-label={`${isId ? 'Ganti password akun' : 'Change password'}: ${user.name}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 transition-colors hover:border-[#C24615]/50 hover:bg-orange-50/60 hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-orange-400/50 dark:hover:bg-slate-800 dark:hover:text-orange-300"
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
          <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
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
                          <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                            {user.name}
                          </span>
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            #{user.id}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {user.email || (isId ? 'Email belum diatur' : 'Email missing')}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          {user.position}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                        isInactive
                          ? 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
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
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {getRoleLabel(effectiveRole)} ({enabledCount}/
                      {PERMISSION_CAPABILITIES.length})
                    </span>
                    {customDiff.isCustom && (
                      <span className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 font-bold text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-300">
                        {isId ? 'Izin Kustom' : 'Custom'}
                      </span>
                    )}
                    {pwdPolicy.mustChangeOnNextLogin && (
                      <span className="rounded-lg bg-amber-50 px-2 py-0.5 font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        {isId ? 'Wajib ganti password' : 'Must change password'}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2 xs:grid-cols-3 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => onOpenEditor(user, 'basic')}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Info Dasar' : 'Basic Info'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEditor(user, 'permissions')}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Role & Izin' : 'Role & Perms'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEditor(user, 'password')}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Sebelumnya' : 'Prev'}</span>
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span
                      key={item}
                      className="px-1.5 text-xs font-bold text-slate-500 dark:text-slate-400"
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
                    className={`flex h-10 min-w-[40px] items-center justify-center rounded-xl px-2.5 text-xs font-bold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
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
                onClick={() => onChangePage(safePage + 1)}
                disabled={safePage >= totalPages}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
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
