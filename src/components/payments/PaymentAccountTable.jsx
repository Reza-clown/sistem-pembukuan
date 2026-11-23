import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  CreditCard,
  Eye,
  FileSpreadsheet,
  History,
  Landmark,
  MoreVertical,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  RotateCcw,
  SearchX,
  Settings2,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { formatRateBps } from '../../utils/paymentCalculator';
import { isBankAccount } from '../../utils/settlementCalculator';
import ReviewPagination from '../reviews/ReviewPagination';

function ChannelBrandBadge({ account }) {
  const provider = String(account.provider || '').toLowerCase();
  let tone = 'bg-[var(--app-primary-light)] text-[var(--app-primary-accent)] border-[var(--app-primary-border)]';
  let content = <QrCode className="h-4 w-4" aria-hidden="true" />;

  if (provider.includes('bca') && isBankAccount(account)) {
    tone = 'bg-[var(--app-info-bg)] text-[var(--app-info-text)] border-[var(--app-info-border)]';
    content = <span className="text-[11px] font-extrabold tracking-tight">BCA</span>;
  } else if (provider.includes('mandiri')) {
    tone = 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)] border-[var(--app-warning-border)]';
    content = <span className="text-[10px] font-extrabold tracking-tight">MNDR</span>;
  } else if (provider.includes('gopay')) {
    tone = 'bg-[var(--app-success-bg)] text-[var(--app-success-text)] border-[var(--app-success-border)]';
    content = <span className="text-[10px] font-extrabold tracking-tight">GOPAY</span>;
  } else if (isBankAccount(account)) {
    tone = 'bg-[var(--app-info-bg)] text-[var(--app-info-text)] border-[var(--app-info-border)]';
    content = <Landmark className="h-4 w-4" aria-hidden="true" />;
  } else if (account.accountType === 'ewallet') {
    tone = 'bg-[var(--app-success-bg)] text-[var(--app-success-text)] border-[var(--app-success-border)]';
    content = <Wallet className="h-4 w-4" aria-hidden="true" />;
  } else if (account.accountType === 'payment_gateway') {
    tone = 'bg-[var(--app-info-bg)] text-[var(--app-info-text)] border-[var(--app-info-border)]';
    content = <CreditCard className="h-4 w-4" aria-hidden="true" />;
  }

  return (
    <div
      aria-hidden="true"
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${tone}`}
    >
      {content}
    </div>
  );
}

function StatusPill({ account, lang }) {
  const isId = lang === 'ID';
  const statusMap = {
    active: {
      cls: 'bg-[var(--app-success-bg)] text-[var(--app-success-text)] border-[var(--app-success-border)]',
      label: isId ? account.statusBadgeId || 'Aktif / Siaga' : account.statusBadgeEn || 'Active',
    },
    connected: {
      cls: 'bg-[var(--app-info-bg)] text-[var(--app-info-text)] border-[var(--app-info-border)]',
      label: isId ? account.statusBadgeId || 'API Terhubung' : account.statusBadgeEn || 'Connected',
    },
    pending_verification: {
      cls: 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)] border-[var(--app-warning-border)]',
      label: isId ? 'Menunggu Verifikasi' : 'Pending Verification',
    },
    disrupted: {
      cls: 'bg-[var(--app-danger-bg)] text-[var(--app-danger-text)] border-[var(--app-danger-border)]',
      label: isId ? 'Gangguan' : 'Disrupted',
    },
    inactive: {
      cls: 'bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] border-[var(--app-border)]',
      label: isId ? 'Nonaktif' : 'Inactive',
    },
  };
  const cfg = statusMap[account.status] || statusMap.pending_verification;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

function RoleTag({ account, lang }) {
  const isId = lang === 'ID';
  const label = isId ? account.roleBadgeId : account.roleBadgeEn;
  if (!label) return null;
  const toneCls =
    account.badgeTone === 'sky'
      ? 'bg-[var(--app-info-bg)] text-[var(--app-info-text)]'
      : account.badgeTone === 'amber'
        ? 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
        : account.badgeTone === 'teal'
          ? 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
          : 'bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]';

  return (
    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${toneCls}`}>
      {label}
    </span>
  );
}

function AccountActionMenu({
  menuState,
  onClose,
  onViewDetail,
  onSyncChannel,
  onViewMutations,
  onViewSettlements,
  onEditSettings,
  onTestConnection,
  onToggleStatus,
  canManage,
  lang,
}) {
  const isId = lang === 'ID';
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuState) return undefined;
    const handleOutside = (event) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target) &&
        !event.target.closest('[data-payment-action-trigger="true"]')
      ) {
        onClose();
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    const handleScrollOrResize = () => onClose();

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [menuState, onClose]);

  if (!menuState) return null;
  const { account, top, right } = menuState;
  const isInactive = account.status === 'inactive';

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={isId ? `Aksi saluran ${account.accountName}` : `Actions for ${account.accountName}`}
      style={{ position: 'fixed', top: `${top}px`, right: `${right}px` }}
      className="z-50 w-56 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewDetail(account);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
      >
        <Eye className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
        <span>{isId ? 'Lihat Detail' : 'View Detail'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onSyncChannel(account);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
      >
        <RefreshCw className="h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
        <span>{isId ? 'Sinkronisasi' : 'Sync Now'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewMutations(account);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
      >
        <FileSpreadsheet className="h-4 w-4 text-[var(--app-info-text)]" aria-hidden="true" />
        <span>{isId ? 'Lihat Mutasi' : 'View Mutations'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewSettlements(account);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
      >
        <History className="h-4 w-4 text-[var(--app-success-text)]" aria-hidden="true" />
        <span>{isId ? 'Lihat Settlement' : 'View Settlements'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onTestConnection(account);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
      >
        <Activity className="h-4 w-4 text-[var(--app-warning-text)]" aria-hidden="true" />
        <span>{isId ? 'Uji Koneksi' : 'Test Connection'}</span>
      </button>

      {canManage && (
        <>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onEditSettings(account);
            }}
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
          >
            <Settings2 className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
            <span>{isId ? 'Edit Pengaturan' : 'Edit Settings'}</span>
          </button>

          <div className="mt-1 border-t border-[var(--app-divider)] pt-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onClose();
                onToggleStatus(account);
              }}
              className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold ${
                isInactive
                  ? 'text-[var(--app-success-text)] hover:bg-[var(--app-success-bg)]'
                  : 'text-[var(--app-danger-text)] hover:bg-[var(--app-danger-bg)]'
              }`}
            >
              <Power className="h-4 w-4" aria-hidden="true" />
              <span>
                {isInactive
                  ? isId
                    ? 'Aktifkan Akun'
                    : 'Activate Account'
                  : isId
                    ? 'Nonaktifkan Akun'
                    : 'Deactivate Account'}
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function PaymentAccountTable({
  rows,
  allAccountsCount,
  activeChannelCount,
  totalEntries,
  page,
  pageSize,
  totalPages,
  onChangePage,
  onChangePageSize,
  onViewDetail,
  onSyncChannel,
  onViewMutations,
  onViewSettlements,
  onEditSettings,
  onTestConnection,
  onToggleStatus,
  onClearFilters,
  onOpenAddIntegration,
  canManage,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [menuState, setMenuState] = useState(null);

  const handleToggleMenu = (account, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState((prev) => {
      if (prev && prev.account.id === account.id) return null;
      const estimatedHeight = 290;
      const openUpward =
        rect.bottom + estimatedHeight > window.innerHeight - 16 &&
        rect.top > estimatedHeight;
      return {
        account,
        top: openUpward ? rect.top - estimatedHeight - 4 : rect.bottom + 6,
        right: Math.max(16, window.innerWidth - rect.right),
      };
    });
  };

  return (
    <section
      aria-label={copy.tableTitle}
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-xs transition-colors"
    >
      {/* Card Header */}
      <div className="border-b border-[var(--app-divider)] px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
            >
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-extrabold text-[var(--app-text-primary)] sm:text-base">
                  {copy.tableTitle}
                </h2>
                <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-text-secondary)] tabular-nums">
                  {activeChannelCount} {isId ? 'Kanal Aktif' : 'Active Channels'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                {copy.tableSubtitle}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-success-text)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--app-success-text)]" aria-hidden="true" />
            <span>
              {isId ? 'API Gateway: Simulasi Siap' : 'API Gateway: Simulation Ready'}
            </span>
          </span>
        </div>
      </div>

      {/* Empty States */}
      {allAccountsCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <Landmark className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-extrabold text-[var(--app-text-primary)]">
            {copy.emptyTitle}
          </h3>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--app-text-muted)]">
            {copy.emptySubtitle}
          </p>
          {canManage && (
            <button
              type="button"
              onClick={onOpenAddIntegration}
              className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{isId ? 'Hubungkan Akun' : 'Connect Account'}</span>
            </button>
          )}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)]">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-extrabold text-[var(--app-text-primary)]">
            {isId ? 'Tidak Ada Saluran yang Cocok' : 'No Matching Channels'}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-[var(--app-text-muted)]">
            {isId
              ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh saluran pembayaran.'
              : 'Adjust your search keyword or reset filters to view all payment channels.'}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetFilters}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
                  <th className="px-5 py-3">{copy.colChannel}</th>
                  <th className="px-4 py-3">{copy.colCategory}</th>
                  <th className="px-4 py-3 text-right">{copy.colBalance}</th>
                  <th className="px-4 py-3">{copy.colSettlement}</th>
                  <th className="px-4 py-3">{copy.colStatus}</th>
                  <th className="px-4 py-3 text-right">{copy.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-divider)]">
                {rows.map((acc) => {
                  const isBank = isBankAccount(acc);
                  const identifierText = isBank
                    ? `${acc.maskedAccountNumber || '-'} • a.n ${acc.accountHolder || 'PT Pumpkinit'}`
                    : `MID: ${acc.maskedMerchantId || acc.merchantId || '-'}`;
                  const catLabel = isId ? acc.categoryLabelId : acc.categoryLabelEn;
                  const idLabel = isId ? acc.identityLabelId : acc.identityLabelEn;
                  const actLabel = isId
                    ? acc.activityToday?.labelId
                    : acc.activityToday?.labelEn;
                  const settlementMain = isBank
                    ? actLabel
                    : `${acc.settlement?.schedule || 'H+0'} (${acc.settlement?.time || '23:00'} WIB)`;
                  const settlementSub = isBank
                    ? isId
                      ? acc.activityToday?.subLabelId
                      : acc.activityToday?.subLabelEn
                    : isId
                      ? `${acc.settlement?.destinationLabelId || ''} • MDR ${formatRateBps(acc.fees?.mdrRateBps || 0, lang)}`
                      : `${acc.settlement?.destinationLabelEn || ''} • MDR ${formatRateBps(acc.fees?.mdrRateBps || 0, lang)}`;

                  return (
                    <tr
                      key={acc.id}
                      className="transition-colors hover:bg-[var(--app-surface-secondary)]"
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="flex items-start gap-3">
                          <ChannelBrandBadge account={acc} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onViewDetail(acc)}
                                className="text-left text-xs font-extrabold text-[var(--app-text-primary)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                              >
                                {acc.accountName}
                              </button>
                              <RoleTag account={acc} lang={lang} />
                            </div>
                            <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                              {identifierText}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <p className="text-xs font-bold text-[var(--app-text-primary)]">
                          {catLabel}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                          {idLabel}
                        </p>
                      </td>

                      <td className="px-4 py-4 align-top text-right">
                        <p className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                          {formatRupiah(acc.balance?.available || 0, true)}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-[var(--app-success-text)] tabular-nums">
                          {isBank
                            ? isId
                              ? 'Saldo Buku (Simulasi)'
                              : 'Book Balance (Sim)'
                            : actLabel}
                        </p>
                        {!isBank && (acc.balance?.pending || 0) > 0 && (
                          <p className="mt-0.5 text-[10px] text-[var(--app-warning-text)] tabular-nums">
                            +{formatRupiah(acc.balance.pending, true)} pending
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <p className="text-xs font-bold text-[var(--app-text-primary)] tabular-nums">
                          {settlementMain}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                          {settlementSub}
                        </p>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <StatusPill account={acc} lang={lang} />
                      </td>

                      <td className="px-4 py-4 align-top text-right">
                        <button
                          type="button"
                          data-payment-action-trigger="true"
                          onClick={(e) => handleToggleMenu(acc, e)}
                          aria-label={isId ? `Menu aksi ${acc.accountName}` : `Actions for ${acc.accountName}`}
                          aria-expanded={menuState?.account?.id === acc.id}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-card-bg)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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

          {/* Mobile Card Layout */}
          <div className="divide-y divide-[var(--app-divider)] md:hidden">
            {rows.map((acc) => {
              const isBank = isBankAccount(acc);
              return (
                <article key={acc.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0">
                      <ChannelBrandBadge account={acc} />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onViewDetail(acc)}
                          className="text-left text-xs font-extrabold text-[var(--app-text-primary)]"
                        >
                          {acc.accountName}
                        </button>
                        <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                          {isBank
                            ? acc.maskedAccountNumber || '-'
                            : acc.maskedMerchantId || acc.merchantId || '-'}
                        </p>
                      </div>
                    </div>
                    <StatusPill account={acc} lang={lang} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-xs">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-[var(--app-text-muted)]">
                        {copy.colBalance}
                      </p>
                      <p className="mt-0.5 font-extrabold text-[var(--app-text-primary)] tabular-nums">
                        {formatRupiah(acc.balance?.available || 0, true)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-[var(--app-text-muted)]">
                        {isBank ? 'Mutasi' : 'Settlement'}
                      </p>
                      <p className="mt-0.5 font-bold text-[var(--app-text-secondary)] tabular-nums">
                        {isBank
                          ? isId
                            ? acc.activityToday?.labelId
                            : acc.activityToday?.labelEn
                          : `${acc.settlement?.schedule || 'H+0'} (${acc.settlement?.time || '23:00'})`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDetail(acc)}
                      className="min-h-[40px] flex-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]"
                    >
                      {isId ? 'Lihat Detail' : 'View Detail'}
                    </button>
                    <button
                      type="button"
                      data-payment-action-trigger="true"
                      onClick={(e) => handleToggleMenu(acc, e)}
                      aria-label={isId ? `Aksi lain ${acc.accountName}` : `More actions for ${acc.accountName}`}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]"
                    >
                      <MoreVertical className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <ReviewPagination
            page={page}
            pageSize={pageSize}
            totalEntries={totalEntries}
            totalPages={totalPages}
            onChangePage={onChangePage}
            onChangePageSize={onChangePageSize}
            lang={lang}
          />
        </>
      )}

      <AccountActionMenu
        menuState={menuState}
        onClose={() => setMenuState(null)}
        onViewDetail={onViewDetail}
        onSyncChannel={onSyncChannel}
        onViewMutations={onViewMutations}
        onViewSettlements={onViewSettlements}
        onEditSettings={onEditSettings}
        onTestConnection={onTestConnection}
        onToggleStatus={onToggleStatus}
        canManage={canManage}
        lang={lang}
      />
    </section>
  );
}
