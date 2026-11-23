import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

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

export default function ReviewPagination({
  page,
  pageSize,
  totalEntries,
  totalPages,
  onChangePage,
  onChangePageSize,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const fmtNum = (n) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(Number(n) || 0);

  const startIndex = totalEntries === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(totalEntries, page * pageSize);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <div className="flex flex-col gap-3 border-t border-[var(--app-divider)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs text-[var(--app-text-secondary)] tabular-nums">
          {isId ? 'Menampilkan' : 'Showing'}{' '}
          <span className="font-bold text-[var(--app-text-primary)]">
            {fmtNum(startIndex)}-{fmtNum(endIndex)}
          </span>{' '}
          {isId ? 'dari' : 'of'}{' '}
          <span className="font-bold text-[var(--app-text-primary)]">
            {fmtNum(totalEntries)}
          </span>{' '}
          {isId ? 'ulasan' : 'reviews'}
        </p>

        <div className="flex items-center gap-1.5">
          <label
            htmlFor="review-page-size"
            className="text-[11px] font-medium text-[var(--app-text-muted)]"
          >
            {isId ? 'Baris:' : 'Rows:'}
          </label>
          <select
            id="review-page-size"
            value={pageSize}
            onChange={(e) => onChangePageSize(Number(e.target.value))}
            className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-bold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          >
            {[7, 10, 25, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <nav
        aria-label={isId ? 'Navigasi halaman ulasan' : 'Review pagination'}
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
              <span
                key={item}
                className="px-1.5 text-xs font-bold text-[var(--app-text-muted)]"
              >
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
                  : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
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
  );
}
