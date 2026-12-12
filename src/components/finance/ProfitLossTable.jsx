import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  History,
  MoreVertical,
  RotateCcw,
  SearchX,
  TrendingUp,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { getCategoryIcon } from '../../utils/categoryIcons';

const AVATAR_STYLES = {
  amber: 'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
  emerald: 'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  sky: 'border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
  rose: 'border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
  indigo: 'border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]',
  slate: 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]',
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
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (currentPage < totalPages - 2) pages.push('ellipsis-end');
  pages.push(totalPages);
  return pages;
}

function ProfitLossStatementView({
  summary,
  expenseAccounts = [],
  onReturnToLedger,
  lang,
}) {
  const isId = lang === 'ID';
  const fmtPct = (n, d = 1) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    }).format(Number.isFinite(Number(n)) ? Number(n) : 0);

  const netRevenue = Number(summary.netRevenue) || 0;
  const totalExpense = Number(summary.totalOpex ?? 0) || 0;
  const profit = netRevenue - totalExpense;
  const expenseRatioPct =
    netRevenue > 0 ? Math.round((totalExpense / netRevenue) * 1000) / 10 : 0;
  const profitMarginPct =
    netRevenue > 0 ? Math.round((profit / netRevenue) * 1000) / 10 : 0;
  const isProfitPositive = profit >= 0;

  const lines = [
    {
      step: '1',
      label: isId ? 'Total Pendapatan' : 'Total Revenue',
      value: netRevenue,
      isSubtotal: true,
      note: isId
        ? `${summary.completedOrdersCount || 0} transaksi selesai`
        : `${summary.completedOrdersCount || 0} completed transactions`,
    },
    {
      step: '2',
      label: isId ? 'Pengeluaran' : 'Expenses',
      value: -totalExpense,
      isExpense: true,
      note: isId
        ? `${summary.expenseOrdersCount || 0} transaksi (${fmtPct(expenseRatioPct, 1)}% dari pendapatan)`
        : `${summary.expenseOrdersCount || 0} entries (${fmtPct(expenseRatioPct, 1)}% of revenue)`,
    },
    {
      step: '3',
      label: 'Profit',
      value: profit,
      isHighlight: true,
      isProfitPositive,
      note: `Margin ${fmtPct(profitMarginPct, 1)}%`,
    },
  ];

  return (
    <div className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-[var(--app-text-primary)]">
            {isId ? 'Ringkasan Profit' : 'Profit Summary'}
          </h3>
          <p className="text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Total Pendapatan dikurangi Pengeluaran (otomatis).'
              : 'Total Revenue minus Expenses (automatic).'}
          </p>
        </div>
        <button
          type="button"
          onClick={onReturnToLedger}
          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
        >
          {isId ? 'Kembali ke Tabel' : 'Back to Table'}
        </button>
      </div>

      <div className="divide-y divide-[var(--app-divider)] rounded-2xl border border-[var(--app-border)]">
        {lines.map((row) => (
          <div key={row.step}>
            <div
              className={`flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                row.isHighlight
                  ? row.isProfitPositive
                    ? 'bg-[var(--app-success-bg)]'
                    : 'bg-[var(--app-danger-bg)]'
                  : row.isSubtotal
                    ? 'bg-[var(--app-surface-secondary)]'
                    : ''
              }`}
            >
              <div>
                <p
                  className={`text-xs ${
                    row.isHighlight || row.isSubtotal
                      ? 'font-extrabold text-[var(--app-text-primary)]'
                      : 'font-semibold text-[var(--app-text-primary)]'
                  }`}
                >
                  {row.step}. {row.label}
                </p>
                <p className="text-[11px] text-[var(--app-text-secondary)]">{row.note}</p>
              </div>
              <span
                className={`text-sm font-extrabold tabular-nums ${
                  row.value < 0
                    ? 'text-[var(--app-danger-text)]'
                    : row.isHighlight
                      ? row.isProfitPositive
                        ? 'text-[var(--app-success-text)]'
                        : 'text-[var(--app-danger-text)]'
                      : 'text-[var(--app-text-primary)]'
                }`}
              >
                {row.value < 0
                  ? `-${formatRupiah(Math.abs(row.value), true)}`
                  : `${row.value > 0 && row.isHighlight ? '+' : ''}${formatRupiah(row.value, true)}`}
              </span>
            </div>

            {row.isExpense && expenseAccounts.length > 0 && (
              <div className="border-t border-[var(--app-divider)] bg-[var(--app-surface-secondary)]/50 px-4 py-2.5">
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {expenseAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[var(--app-card-bg)] px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="truncate font-medium text-[var(--app-text-secondary)]">
                        {isId ? acc.nameId : acc.nameEn}
                      </span>
                      <span className="shrink-0 font-bold text-[var(--app-danger-text)] tabular-nums">
                        {formatRupiah(acc.amount, true)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ProfitLossTable({
  rows,
  expenseAccounts = [],
  allAccountsCount,
  totalEntries,
  page,
  pageSize,
  totalPages,
  onChangePage,
  activeViewMode, // 'ledger' | 'pnl_statement'
  onChangeViewMode,
  summary,
  onViewDetail,
  onViewSourceTransactions,
  onViewHistory,
  onEditCategory,
  onExportAccountDetail,
  onClearFilters,
  onNavigatePos,
  canAdjust,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [menuState, setMenuState] = useState(null);

  useEffect(() => {
    if (!menuState) return undefined;
    const handleClickOutside = (e) => {
      if (!e.target.closest('[data-finance-menu-root="true"]')) {
        setMenuState(null);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuState(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuState]);

  const handleToggleMenu = (account, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState((prev) => {
      if (prev && prev.account.id === account.id) return null;
      const estimatedHeight = 230;
      const openUpward =
        rect.bottom + estimatedHeight > window.innerHeight - 16 &&
        rect.top > estimatedHeight;
      return {
        account,
        top: openUpward ? Math.max(12, rect.top - estimatedHeight) : rect.bottom + 4,
        right: Math.max(12, window.innerWidth - rect.right),
      };
    });
  };

  const startIndex = totalEntries === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(totalEntries, page * pageSize);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <section
      aria-labelledby="financial-table-heading"
      className="surface-card overflow-hidden rounded-2xl transition-colors"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <h2
            id="financial-table-heading"
            className="text-sm font-bold text-[var(--app-text-primary)]"
          >
            {copy.tableTitle}
          </h2>
          <span className="rounded-full bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
            {totalEntries} {isId ? 'pos' : 'items'}
          </span>
        </div>
      </div>

      {/* Switchable Profit Summary View */}
      {activeViewMode === 'pnl_statement' ? (
        <ProfitLossStatementView
          summary={summary}
          expenseAccounts={expenseAccounts}
          onReturnToLedger={() => onChangeViewMode('ledger')}
          lang={lang}
        />
      ) : allAccountsCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <TrendingUp className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId ? 'Belum Ada Data Keuangan' : 'No Financial Data Yet'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Data laporan akan muncul setelah transaksi dan aktivitas operasional tercatat.'
              : 'Financial reports will appear once transactions and operational activities are recorded.'}
          </p>
          <button
            type="button"
            onClick={onNavigatePos}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)]"
          >
            <span>{isId ? 'Catat Transaksi Sekarang' : 'Record Transaction'}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId ? 'Tidak ditemukan data sesuai filter.' : 'No matching accounts found.'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Ubah kata kunci pencarian, tab kategori, atau status rekonsiliasi.'
              : 'Adjust your search keyword, category tab, or reconciliation status filter.'}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetFilter}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                  <th scope="col" className="whitespace-nowrap py-3.5 pl-5 pr-3">
                    {copy.colAccount}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-center">
                    {copy.colTransactions}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right">
                    {copy.colAmount}
                  </th>
                  <th scope="col" className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right">
                    {copy.colAction}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--app-divider)]">
                {rows.map((acc) => {
                  const avatarCls = AVATAR_STYLES[acc.avatarTone] || AVATAR_STYLES.slate;
                  const isIncome = acc.accountType === 'income';
                  const RowIcon = getCategoryIcon(acc.nameId || acc.categoryName, acc.accountType);
                  const formattedValue = `${isIncome ? '+ ' : '- '}${formatRupiah(
                    acc.amount,
                    true,
                  )}`;

                  return (
                    <tr
                      key={acc.id}
                      className="group transition-colors hover:bg-[var(--app-primary-subtle)]"
                    >
                      {/* Nama Pos Keuangan + Ikon Warna Indikator */}
                      <td className="py-3.5 pl-5 pr-3 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(acc)}
                          className="flex items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                        >
                          <div
                            aria-hidden="true"
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${avatarCls}`}
                          >
                            <RowIcon className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <span className="text-xs font-bold text-[var(--app-text-primary)] transition-colors group-hover:text-[var(--app-primary-accent)] sm:text-sm">
                            {isId ? acc.nameId : acc.nameEn}
                          </span>
                        </button>
                      </td>

                      {/* Jumlah Transaksi */}
                      <td className="whitespace-nowrap px-3 py-3.5 text-center align-middle">
                        <span className="text-xs font-semibold text-[var(--app-text-secondary)] tabular-nums">
                          {isId ? acc.frequencyLabelId : acc.frequencyLabelEn}
                        </span>
                      </td>

                      {/* Nominal Total */}
                      <td className="whitespace-nowrap px-3 py-3.5 text-right align-middle">
                        <span
                          className={`text-xs font-extrabold tabular-nums sm:text-sm ${
                            isIncome
                              ? 'text-[var(--app-success-text)]'
                              : 'text-[var(--app-danger-text)]'
                          }`}
                        >
                          {formattedValue}
                        </span>
                      </td>

                      {/* Aksi */}
                      <td className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right align-middle">
                        <button
                          type="button"
                          data-finance-menu-root="true"
                          onClick={(e) => handleToggleMenu(acc, e)}
                          aria-expanded={menuState?.account.id === acc.id}
                          aria-haspopup="menu"
                          aria-label={`${isId ? 'Aksi pos' : 'Account actions'}: ${
                            isId ? acc.nameId : acc.nameEn
                          }`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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

          {/* Mobile Card List */}
          <ul className="divide-y divide-[var(--app-divider)] md:hidden">
            {rows.map((acc) => {
              const avatarCls = AVATAR_STYLES[acc.avatarTone] || AVATAR_STYLES.slate;
              const isIncome = acc.accountType === 'income';
              const RowIcon = getCategoryIcon(acc.nameId || acc.categoryName, acc.accountType);
              const formattedValue = `${isIncome ? '+ ' : '- '}${formatRupiah(
                acc.amount,
                true,
              )}`;

              return (
                <li key={acc.id} className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onViewDetail(acc)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      <div
                        aria-hidden="true"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${avatarCls}`}
                      >
                        <RowIcon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[var(--app-text-primary)]">
                          {isId ? acc.nameId : acc.nameEn}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
                          {isId ? acc.frequencyLabelId : acc.frequencyLabelEn}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`text-sm font-extrabold tabular-nums ${
                          isIncome
                            ? 'text-[var(--app-success-text)]'
                            : 'text-[var(--app-danger-text)]'
                        }`}
                      >
                        {formattedValue}
                      </span>
                      <button
                        type="button"
                        data-finance-menu-root="true"
                        onClick={(e) => handleToggleMenu(acc, e)}
                        aria-label={`${isId ? 'Aksi pos' : 'Account actions'}: ${
                          isId ? acc.nameId : acc.nameEn
                        }`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                      >
                        <MoreVertical className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Floating Row Action Menu */}
          {menuState && (
            <div
              data-finance-menu-root="true"
              role="menu"
              aria-label={isId ? 'Menu aksi pos keuangan' : 'Account actions menu'}
              style={{ top: `${menuState.top}px`, right: `${menuState.right}px` }}
              className="fixed z-50 w-56 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onViewDetail(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
              >
                <Eye className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span>{isId ? 'Lihat Detail Pos' : 'View Account Detail'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onViewSourceTransactions(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span>{isId ? 'Lihat Transaksi Sumber' : 'View Source Transactions'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onViewHistory(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
              >
                <History className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span>{isId ? 'Lihat Riwayat & Audit' : 'View Audit History'}</span>
              </button>
              {canAdjust && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onEditCategory(menuState.account);
                    setMenuState(null);
                  }}
                  className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
                >
                  <Edit3 className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                  <span>{isId ? 'Edit Kategori / Koreksi' : 'Edit Category / Adjust'}</span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onExportAccountDetail(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-light)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Unduh Rincian Pos' : 'Download Account Detail'}</span>
              </button>
            </div>
          )}

          {/* Pagination Footer */}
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
              {isId ? 'pos akun' : 'accounts'}
            </p>

            <nav
              aria-label={isId ? 'Navigasi halaman daftar akun' : 'Financial accounts pagination'}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => onChangePage(page - 1)}
                disabled={page <= 1}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-text-primary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Sebelumnya' : 'Prev'}</span>
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span key={item} className="px-1.5 text-xs font-bold text-[var(--app-text-muted)]">
                      ...
                    </span>
                  );
                }
                const isActivePage = item === page;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onChangePage(item)}
                    aria-current={isActivePage ? 'page' : undefined}
                    className={`flex h-9 min-w-[36px] items-center justify-center rounded-xl px-2.5 text-xs font-bold tabular-nums transition-colors ${
                      isActivePage
                        ? 'bg-[var(--app-primary)] text-white shadow-xs hover:bg-[var(--app-primary-hover)]'
                        : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onChangePage(page + 1)}
                disabled={page >= totalPages}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-text-primary)] disabled:opacity-40"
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

export default React.memo(ProfitLossTable);
