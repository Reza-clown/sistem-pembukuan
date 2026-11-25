import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, MoreHorizontal } from 'lucide-react';
import { formatRupiah } from '../../services/dashboardService';

const AVATAR_TONES = {
  sky: 'border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
  emerald:
    'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  indigo:
    'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]',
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
      className="flex h-full flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-6 shadow-2xs transition-colors"
    >
      <div>
        <div className="mb-5 flex items-center justify-between gap-2">
          <h2
            id="best-staff-heading"
            className="text-base font-bold text-[var(--app-text-primary)] sm:text-lg"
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
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="anim-pop-in absolute right-0 top-[calc(100%+4px)] z-30 w-48 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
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
                        ? 'bg-[var(--app-primary-light)] font-semibold text-[var(--app-primary-accent)]'
                        : 'text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]'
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
                      className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--app-card-bg)] bg-[var(--app-primary)] text-[10px] font-bold text-white"
                    >
                      {person.rank}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--app-text-primary)]">
                      {person.name}
                    </p>
                    <p className="truncate text-xs text-[var(--app-text-secondary)]">
                      {person.transactions} {trxUnit} • {roleLabel}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectStaff(person)}
                  aria-label={`${copy.viewStaffBtn} ${person.name}`}
                  className="min-h-[34px] shrink-0 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  {copy.viewStaffBtn}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Incentive Bonus Card */}
      <div className="mt-5 rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-primary-subtle)] p-4 dark:border-[var(--app-border)] dark:bg-[var(--app-surface-secondary)]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--app-text-primary)]">
              {copy.incentiveTitle}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
              {copy.incentiveTargetPrefix} {targetPercent}%
            </p>
          </div>
          <p className="shrink-0 text-sm font-extrabold text-[var(--app-primary-accent)] tabular-nums">
            {formatRupiah(bonusAmount)}
          </p>
        </div>

        <div
          role="progressbar"
          aria-valuenow={targetPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={copy.incentiveTitle}
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--app-surface-secondary)]"
        >
          <div
            style={{ width: `${Math.min(100, targetPercent)}%` }}
            className="h-full rounded-full bg-[var(--app-primary)] transition-[width] duration-500 ease-out"
          />
        </div>
      </div>
    </section>
  );
}
