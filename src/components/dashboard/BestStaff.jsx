import React, { useMemo } from 'react';
import { ArrowRight, Clock, ShieldCheck, Users } from 'lucide-react';
import { getStaffMembers } from '../../services/staffService';
import { getActiveCashierShiftState } from '../../services/shiftService';
import { getRecentTransactions } from '../../services/transactionService';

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
  onNavigateStaffPage,
}) {
  const isId = lang === 'ID';

  const safeStaff = useMemo(
    () => (Array.isArray(staff) ? staff : staff ? [staff] : []),
    [staff],
  );

  const summary = useMemo(() => {
    const members = getStaffMembers();
    const activeMembers = members.filter((m) => m.status !== 'inactive');
    const onDutyCount = activeMembers.filter(
      (m) => m.operationalStatus === 'on_duty' || m.operationalStatus === 'active_pos',
    ).length;
    const shiftState = getActiveCashierShiftState(getRecentTransactions());
    const shiftTransactions = safeStaff.reduce(
      (sum, item) => sum + (Number(item.transactions) || 0),
      0,
    );

    return {
      totalActive: activeMembers.length,
      onDutyCount: onDutyCount || safeStaff.length,
      drawerCode: shiftState?.drawerCode || 'Laci #01',
      cashierName:
        shiftState?.cashierName ||
        safeStaff[0]?.name ||
        (isId ? 'Belum Ditentukan' : 'Unassigned'),
      isShiftOpened: shiftState?.isShiftOpened !== false,
      totalTransactions:
        (shiftState?.totalTransactionCount || 0) > 0
          ? shiftState.totalTransactionCount
          : shiftTransactions,
      targetPercent: incentive?.targetPercent ?? 92,
    };
  }, [safeStaff, incentive, isId]);

  return (
    <section
      aria-labelledby="best-staff-heading"
      className="surface-card flex h-full flex-col justify-between rounded-2xl p-5 sm:p-6"
    >
      <div>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="best-staff-heading"
            className="text-base font-bold text-[var(--app-text-primary)] sm:text-lg"
          >
            {isId ? 'Performa Staf' : 'Staff Performance'}
          </h2>

          {onNavigateStaffPage && (
            <button
              type="button"
              onClick={onNavigateStaffPage}
              className="btn-press inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <span>{isId ? 'Staf & Shift' : 'Team'}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* 4 Concise Staff Metrics */}
        <dl className="mb-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
              <Users className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
              <span>{isId ? 'Staf Aktif' : 'Active Staff'}</span>
            </dt>
            <dd className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {summary.onDutyCount} / {summary.totalActive}{' '}
              <span className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {isId ? 'siaga' : 'on duty'}
              </span>
            </dd>
          </div>

          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
              <Clock className="h-3.5 w-3.5 text-[var(--app-success-text)]" aria-hidden="true" />
              <span>{isId ? 'Shift Berjalan' : 'Active Shift'}</span>
            </dt>
            <dd className="mt-1 truncate text-sm font-extrabold text-[var(--app-text-primary)]">
              {summary.isShiftOpened
                ? summary.drawerCode
                : isId
                  ? 'Belum Buka'
                  : 'Closed'}
            </dd>
          </div>

          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
            <dt className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {isId ? 'Total Transaksi' : 'Transactions'}
            </dt>
            <dd className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {summary.totalTransactions}{' '}
              <span className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {isId ? 'nota' : 'orders'}
              </span>
            </dd>
          </div>

          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--app-info-text)]" aria-hidden="true" />
              <span>{isId ? 'Target Tim' : 'Team Target'}</span>
            </dt>
            <dd className="mt-1 text-sm font-extrabold text-[var(--app-success-text)] tabular-nums">
              {summary.targetPercent}%{' '}
              <span className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {isId ? 'tercapai' : 'met'}
              </span>
            </dd>
          </div>
        </dl>

        {/* Compact Top Shift Staff List */}
        <ul className="space-y-2.5">
          {safeStaff.slice(0, 3).map((person) => {
            const roleLabel = isId ? person.roleId : person.roleEn;
            const trxUnit = isId ? 'Transaksi' : 'Orders';
            const avatarTone = AVATAR_TONES[person.tone] || AVATAR_TONES.sky;

            return (
              <li
                key={person.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${avatarTone}`}
                  >
                    {person.initials}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[var(--app-text-primary)] sm:text-sm">
                      {person.name}
                    </p>
                    <p className="truncate text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                      {roleLabel} • {person.transactions} {trxUnit}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectStaff(person)}
                  aria-label={`${copy.viewStaffBtn} ${person.name}`}
                  className="btn-press min-h-[32px] shrink-0 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-1 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  {copy.viewStaffBtn}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
