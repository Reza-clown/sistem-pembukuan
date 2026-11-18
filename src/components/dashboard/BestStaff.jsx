import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, MoreHorizontal } from 'lucide-react';
import { formatRupiah } from '../../services/dashboardService';

const AVATAR_TONES = {
  sky: 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60',
  emerald:
    'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
  indigo:
    'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60',
};

export default function BestStaff({
  lang,
  copy,
  staff,
  incentive,
  onInspectStaff,
}) {
  const [sortBy, setSortBy] = useState('default');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const displayedStaff = useMemo(() => {
    const list = [...staff];
    if (sortBy === 'transactions') {
      return list.sort((a, b) => b.transactions - a.transactions);
    }
    return list.sort((a, b) => a.rank - b.rank);
  }, [staff, sortBy]);

  const targetPercent = incentive?.targetPercent ?? 92;
  const bonusAmount = incentive?.bonusAmount ?? 450000;

  return (
    <section
      aria-labelledby="best-staff-heading"
      className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28] sm:p-6"
    >
      <div>
        {/* Card Header */}
        <div className="mb-5 flex items-center justify-between gap-2">
          <h2
            id="best-staff-heading"
            className="text-base font-bold text-slate-900 dark:text-white sm:text-lg"
          >
            {copy.bestStaffTitle}
          </h2>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label={
                lang === 'ID' ? 'Opsi daftar staf' : 'Staff list options'
              }
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-[calc(100%+4px)] z-30 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
              >
                {[
                  {
                    id: 'default',
                    label: lang === 'ID' ? 'Urutan Peringkat' : 'Rank Order',
                  },
                  {
                    id: 'transactions',
                    label:
                      lang === 'ID'
                        ? 'Transaksi Terbanyak'
                        : 'Most Transactions',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSortBy(opt.id);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full min-h-[36px] items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      sortBy === opt.id
                        ? 'bg-orange-50 font-semibold text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {sortBy === opt.id && (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Staff List */}
        <ul className="space-y-3.5">
          {displayedStaff.map((person) => {
            const roleLabel = lang === 'ID' ? person.roleId : person.roleEn;
            const trxUnit = lang === 'ID' ? 'Transaksi' : 'Orders';
            const avatarTone = AVATAR_TONES[person.tone] || AVATAR_TONES.sky;

            return (
              <li
                key={person.id}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative shrink-0">
                    <div
                      aria-hidden="true"
                      className={`flex h-11 w-11 items-center justify-center rounded-full border text-xs font-bold ${avatarTone}`}
                    >
                      {person.initials}
                    </div>
                    <span
                      aria-label={`Rank ${person.rank}`}
                      className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-[#121621] text-[10px] font-bold text-white dark:border-slate-800 dark:bg-[#C24615]"
                    >
                      {person.rank}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {person.name}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {person.transactions} {trxUnit} • {roleLabel}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectStaff(person)}
                  aria-label={`${copy.viewStaffBtn} ${person.name}`}
                  className="min-h-[36px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold text-sky-700 transition-colors hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:text-sky-300 dark:hover:bg-sky-950/50"
                >
                  {copy.viewStaffBtn}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Incentive Bonus Card */}
      <div className="mt-5 rounded-2xl border border-[#FDE2CE] bg-[#FFF4EB] p-4 dark:border-orange-900/50 dark:bg-orange-950/35">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              {copy.incentiveTitle}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {copy.incentiveTargetPrefix} {targetPercent}%
            </p>
          </div>
          <p className="shrink-0 text-sm font-extrabold text-[#C24615] tabular-nums dark:text-orange-300">
            {formatRupiah(bonusAmount)}
          </p>
        </div>

        <div
          role="progressbar"
          aria-valuenow={targetPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={copy.incentiveTitle}
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-orange-200/80 dark:bg-orange-950"
        >
          <div
            style={{ width: `${Math.min(100, targetPercent)}%` }}
            className="h-full rounded-full bg-gradient-to-r from-[#F4722B] to-[#D9531E]"
          />
        </div>
      </div>
    </section>
  );
}
