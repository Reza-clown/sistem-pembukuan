import React, { useMemo, useState } from 'react';
import { History, RotateCcw, Search, X } from 'lucide-react';
import { formatWibDateTime } from '../../utils/dateFormatter';

const CATEGORY_META = {
  all: { labelId: 'Semua Aktivitas', labelEn: 'All Activity' },
  user: { labelId: 'Akun User', labelEn: 'User Accounts' },
  permission: { labelId: 'Role & Izin', labelEn: 'Role & Permissions' },
  role: { labelId: 'Matriks Role', labelEn: 'Role Matrix' },
  password: { labelId: 'Password', labelEn: 'Password' },
  status: { labelId: 'Status Akun', labelEn: 'Account Status' },
};

function getBadgeStyle(category) {
  if (category === 'password') {
    return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-300';
  }
  if (category === 'user' || category === 'status') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300';
  }
  return 'border-orange-200 bg-orange-50 text-[#C24615] dark:border-orange-500/30 dark:bg-orange-950/60 dark:text-orange-300';
}

export default function SecurityAuditSection({ logs, lang }) {
  const isId = lang === 'ID';
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((entry) => {
      const cat = entry.category || 'permission';
      if (categoryFilter === 'permission') {
        if (cat !== 'permission' && cat !== 'role') return false;
      } else if (categoryFilter === 'user') {
        if (cat !== 'user' && cat !== 'status') return false;
      } else if (categoryFilter !== 'all' && cat !== categoryFilter) {
        return false;
      }

      if (q) {
        const text = `${entry.actor || ''} ${entry.target || ''} ${entry.summaryId || ''} ${entry.summaryEn || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [logs, categoryFilter, searchQuery]);

  const filterChips = [
    { id: 'all', label: isId ? 'Semua' : 'All' },
    { id: 'user', label: isId ? 'Akun User' : 'User Accounts' },
    { id: 'permission', label: isId ? 'Role & Izin' : 'Role & Permissions' },
    { id: 'password', label: 'Password' },
  ];

  const hasFilters = categoryFilter !== 'all' || searchQuery.trim().length > 0;

  return (
    <section
      aria-labelledby="security-audit-heading"
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-[#151B28]"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2
            id="security-audit-heading"
            className="text-sm font-extrabold text-slate-900 dark:text-white"
          >
            {isId ? 'Audit Trail Keamanan & Akses' : 'Security & Access Audit Trail'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            {isId
              ? 'Catatan kronologis pembuatan user, perubahan role/izin, dan pembaruan password akun.'
              : 'Chronological log of user provisioning, role/permission updates, and account password changes.'}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="audit-log-search" className="sr-only">
            {isId ? 'Cari log audit keamanan' : 'Search security audit logs'}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
          />
          <input
            id="audit-log-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isId ? 'Cari aktor, target, atau aktivitas...' : 'Search actor, target, or activity...'
            }
            className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-9 pr-9 text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:border-[#C24615] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C24615]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={isId ? 'Hapus pencarian audit' : 'Clear audit search'}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/40 sm:px-5">
        {filterChips.map((chip) => {
          const active = categoryFilter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={active}
              onClick={() => setCategoryFilter(chip.id)}
              className={`min-h-[40px] rounded-xl px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                active
                  ? 'bg-[#C24615] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {chip.label}
            </button>
          );
        })}

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('all');
              setSearchQuery('');
            }}
            className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Reset Filter' : 'Reset'}</span>
          </button>
        )}
      </div>

      {/* Audit List */}
      {filteredLogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <History className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {isId ? 'Belum ada catatan audit pada filter ini' : 'No audit records match this filter'}
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {isId
              ? 'Ubah kategori atau kata kunci pencarian untuk melihat aktivitas keamanan lainnya.'
              : 'Change the category or search query to inspect other security events.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setSearchQuery('');
              }}
              className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Reset Filter' : 'Reset Filters'}</span>
            </button>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 p-4 sm:p-5 dark:divide-slate-800">
          {filteredLogs.map((log) => {
            const cat = log.category || 'permission';
            const meta = CATEGORY_META[cat] || CATEGORY_META.permission;
            return (
              <li
                key={log.id}
                className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    aria-hidden="true"
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
                  >
                    <History className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${getBadgeStyle(
                          cat,
                        )}`}
                      >
                        {isId ? meta.labelId : meta.labelEn}
                      </span>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {isId ? log.summaryId : log.summaryEn}
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {isId ? 'Oleh' : 'By'}{' '}
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {log.actor}
                      </span>{' '}
                      | {isId ? 'Target:' : 'Target:'} {log.target}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 pl-11 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-400 sm:pl-0">
                  {formatWibDateTime(log.at, lang)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
