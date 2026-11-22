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
  let tone = 'bg-orange-50 text-[#C24615] border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/60';
  let content = <QrCode className="h-4 w-4" aria-hidden="true" />;

  if (provider.includes('bca') && isBankAccount(account)) {
    tone = 'bg-sky-600 text-white border-sky-700';
    content = <span className="text-[11px] font-extrabold tracking-tight">BCA</span>;
  } else if (provider.includes('mandiri')) {
    tone = 'bg-amber-500 text-slate-950 border-amber-600';
    content = <span className="text-[10px] font-extrabold tracking-tight">MNDR</span>;
  } else if (provider.includes('gopay')) {
    tone = 'bg-teal-600 text-white border-teal-700';
    content = <span className="text-[10px] font-extrabold tracking-tight">GOPAY</span>;
  } else if (isBankAccount(account)) {
    tone = 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60';
    content = <Landmark className="h-4 w-4" aria-hidden="true" />;
  } else if (account.accountType === 'ewallet') {
    tone = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60';
    content = <Wallet className="h-4 w-4" aria-hidden="true" />;
  } else if (account.accountType === 'payment_gateway') {
    tone = 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60';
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
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
      label: isId ? account.statusBadgeId || 'Aktif / Siaga' : account.statusBadgeEn || 'Active',
    },
    connected: {
      cls: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60',
      label: isId ? account.statusBadgeId || 'API Terhubung' : account.statusBadgeEn || 'Connected',
    },
    pending_verification: {
      cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
      label: isId ? 'Menunggu Verifikasi' : 'Pending Verification',
    },
    disrupted: {
      cls: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
      label: isId ? 'Gangguan' : 'Disrupted',
    },
    inactive: {
      cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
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
      ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
      : account.badgeTone === 'amber'
        ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
        : account.badgeTone === 'teal'
          ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
          : 'bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300';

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
      className="z-50 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewDetail(account);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Eye className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <span>{isId ? 'Lihat Detail' : 'View Detail'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onSyncChannel(account);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <RefreshCw className="h-4 w-4 text-[#C24615] dark:text-orange-400" aria-hidden="true" />
        <span>{isId ? 'Sinkronisasi' : 'Sync Now'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewMutations(account);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <FileSpreadsheet className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <span>{isId ? 'Lihat Mutasi' : 'View Mutations'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewSettlements(account);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <History className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <span>{isId ? 'Lihat Settlement' : 'View Settlements'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onTestConnection(account);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Activity className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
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
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Settings2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>{isId ? 'Edit Pengaturan' : 'Edit Settings'}</span>
          </button>

          <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onClose();
                onToggleStatus(account);
              }}
              className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold ${
                isInactive
                  ? 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50'
                  : 'text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50'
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
      className="rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Card Header */}
      <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
            >
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
                  {copy.tableTitle}
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-200">
                  {activeChannelCount} {isId ? 'Kanal Aktif' : 'Active Channels'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {copy.tableSubtitle}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
            <span>
              {isId ? 'API Gateway: Simulasi Siap' : 'API Gateway: Simulation Ready'}
            </span>
          </span>
        </div>
      </div>

      {/* Empty States */}
      {allAccountsCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300">
            <Landmark className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            {copy.emptyTitle}
          </h3>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {copy.emptySubtitle}
          </p>
          {canManage && (
            <button
              type="button"
              onClick={onOpenAddIntegration}
              className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{isId ? 'Hubungkan Akun' : 'Connect Account'}</span>
            </button>
          )}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {isId ? 'Tidak Ada Saluran yang Cocok' : 'No Matching Channels'}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh saluran pembayaran.'
              : 'Adjust your search keyword or reset filters to view all payment channels.'}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
                  <th className="px-5 py-3">{copy.colChannel}</th>
                  <th className="px-4 py-3">{copy.colCategory}</th>
                  <th className="px-4 py-3 text-right">{copy.colBalance}</th>
                  <th className="px-4 py-3">{copy.colSettlement}</th>
                  <th className="px-4 py-3">{copy.colStatus}</th>
                  <th className="px-4 py-3 text-right">{copy.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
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
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="flex items-start gap-3">
                          <ChannelBrandBadge account={acc} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onViewDetail(acc)}
                                className="text-left text-xs font-extrabold text-slate-900 hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-white dark:hover:text-orange-300"
                              >
                                {acc.accountName}
                              </button>
                              <RoleTag account={acc} lang={lang} />
                            </div>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                              {identifierText}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          {catLabel}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {idLabel}
                        </p>
                      </td>

                      <td className="px-4 py-4 align-top text-right">
                        <p className="text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
                          {formatRupiah(acc.balance?.available || 0, true)}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                          {isBank
                            ? isId
                              ? 'Saldo Buku (Simulasi)'
                              : 'Book Balance (Sim)'
                            : actLabel}
                        </p>
                        {!isBank && (acc.balance?.pending || 0) > 0 && (
                          <p className="mt-0.5 text-[10px] text-amber-700 tabular-nums dark:text-amber-300">
                            +{formatRupiah(acc.balance.pending, true)} pending
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <p className="text-xs font-bold text-slate-800 tabular-nums dark:text-slate-100">
                          {settlementMain}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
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
          <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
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
                          className="text-left text-xs font-extrabold text-slate-900 dark:text-white"
                        >
                          {acc.accountName}
                        </button>
                        <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {isBank
                            ? acc.maskedAccountNumber || '-'
                            : acc.maskedMerchantId || acc.merchantId || '-'}
                        </p>
                      </div>
                    </div>
                    <StatusPill account={acc} lang={lang} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900/60">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                        {copy.colBalance}
                      </p>
                      <p className="mt-0.5 font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatRupiah(acc.balance?.available || 0, true)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                        {isBank ? 'Mutasi' : 'Settlement'}
                      </p>
                      <p className="mt-0.5 font-bold text-slate-700 tabular-nums dark:text-slate-200">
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
                      className="min-h-[40px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {isId ? 'Lihat Detail' : 'View Detail'}
                    </button>
                    <button
                      type="button"
                      data-payment-action-trigger="true"
                      onClick={(e) => handleToggleMenu(acc, e)}
                      aria-label={isId ? `Aksi lain ${acc.accountName}` : `More actions for ${acc.accountName}`}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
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
