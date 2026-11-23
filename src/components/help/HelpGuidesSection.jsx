import React from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  RotateCcw,
  ThumbsUp,
  Ticket,
} from 'lucide-react';
import {
  DAILY_CLOSING_CHECKLIST,
  HELP_MODULE_FILTERS,
} from '../../constants/helpCenterData';
import { SettingsSectionCard } from '../settings/SettingsPrimitives';
import InventoryModalShell from '../inventory/InventoryModalShell';

export default function HelpGuidesSection({
  lang = 'ID',
  guides = [],
  moduleFilter,
  onChangeModuleFilter,
  onlyBookmarked,
  onToggleOnlyBookmarked,
  bookmarkedIds = [],
  onToggleBookmark,
  checklistState,
  onToggleChecklistStep,
  onResetChecklist,
  selectedGuide,
  onOpenGuide,
  onCloseGuide,
  feedbackVotes = {},
  onFeedbackVote,
  onNavigateAction,
  onRunBackup,
  onReportIssue,
  onResetGuideFilters,
}) {
  const isId = lang === 'ID';
  const completedCount = DAILY_CLOSING_CHECKLIST.filter((step) =>
    checklistState?.completedIds?.includes(step.id),
  ).length;
  const totalSteps = DAILY_CLOSING_CHECKLIST.length;
  const progressPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  const getModuleLabel = (moduleId) => {
    const found = HELP_MODULE_FILTERS.find((m) => m.id === moduleId);
    if (!found) return moduleId;
    return isId ? found.labelId : found.labelEn;
  };

  const selectedVote = selectedGuide
    ? feedbackVotes[`guide:${selectedGuide.id}`]?.vote
    : null;

  return (
    <div className="space-y-6">
      {/* Daily Shift-Closing Interactive Checklist */}
      <SettingsSectionCard
        id="help-daily-checklist"
        icon={ClipboardCheck}
        title={isId ? 'Checklist Tutup Shift Harian Kasir' : 'Daily Cashier Shift-Closing Checklist'}
        subtitle={
          isId
            ? 'Urutan pemeriksaan harian sebelum kasir shift malam menutup buku kas Gerai Produksi Khas Cepu.'
            : 'Daily verification sequence before the evening cashier closes the Khas Cepu register ledger.'
        }
        rightAction={
          <div className="flex items-center gap-2">
            <span className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {completedCount} / {totalSteps} {isId ? 'selesai' : 'done'}
            </span>
            {completedCount > 0 && (
              <button
                type="button"
                onClick={onResetChecklist}
                aria-label={isId ? 'Ulangi checklist hari ini' : 'Reset daily checklist'}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Ulangi' : 'Reset'}</span>
              </button>
            )}
          </div>
        }
      >
        <div className="mb-4">
          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={isId ? 'Progres checklist harian' : 'Daily checklist progress'}
            className="h-2 w-full overflow-hidden rounded-full bg-[var(--app-surface-secondary)]"
          >
            <div
              className="h-full rounded-full bg-[var(--app-primary)] transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <ul className="space-y-2.5">
          {DAILY_CLOSING_CHECKLIST.map((step) => {
            const checked = checklistState?.completedIds?.includes(step.id);
            const checkboxId = `daily-check-${step.id}`;
            return (
              <li
                key={step.id}
                className={`flex flex-col gap-3 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                  checked
                    ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)]'
                    : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]'
                }`}
              >
                <label
                  htmlFor={checkboxId}
                  className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-start gap-3"
                >
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={Boolean(checked)}
                    onChange={() => onToggleChecklistStep(step.id)}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-[var(--app-border)] accent-[var(--app-primary)]"
                  />
                  <span className="min-w-0">
                    <span
                      className={`block text-xs font-bold ${
                        checked
                          ? 'text-[var(--app-success-text)] line-through'
                          : 'text-[var(--app-text-primary)]'
                      }`}
                    >
                      {isId ? step.labelId : step.labelEn}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--app-text-muted)]">
                      {isId ? step.hintId : step.hintEn}
                    </span>
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() =>
                    step.actionType === 'backup'
                      ? onRunBackup()
                      : onNavigateAction(step.actionRoute)
                  }
                  className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  {step.actionType === 'backup' ? (
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isId ? step.actionLabelId : step.actionLabelEn}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </SettingsSectionCard>

      {/* Operational Guides Library */}
      <SettingsSectionCard
        id="help-guides-library"
        icon={BookOpen}
        title={isId ? 'Panduan Operasional Per Modul' : 'Operational Module Guides'}
        subtitle={
          isId
            ? 'Langkah praktis untuk kasir, rekonsiliasi QRIS, stok resep, dan pengaturan pajak gerai.'
            : 'Step-by-step procedures for cashier shifts, QRIS reconciliation, recipe stock, and tax setup.'
        }
        rightAction={
          <button
            type="button"
            aria-pressed={onlyBookmarked}
            onClick={onToggleOnlyBookmarked}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              onlyBookmarked
                ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isId ? 'Tersimpan' : 'Saved'} ({bookmarkedIds.length})
            </span>
          </button>
        }
      >
        {/* Module filter chips */}
        <div className="mb-5 flex flex-wrap gap-2">
          {HELP_MODULE_FILTERS.map((mod) => {
            const active = moduleFilter === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeModuleFilter(mod.id)}
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                  active
                    ? 'border-[var(--app-primary)] bg-[var(--app-primary)] text-white'
                    : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]'
                }`}
              >
                {isId ? mod.labelId : mod.labelEn}
              </button>
            );
          })}
        </div>

        {guides.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-6 py-10 text-center">
            <p className="text-sm font-bold text-[var(--app-text-primary)]">
              {isId
                ? 'Tidak ada panduan pada filter ini'
                : 'No guides match this filter'}
            </p>
            <p className="mt-1 text-xs text-[var(--app-text-muted)]">
              {onlyBookmarked
                ? isId
                  ? 'Anda belum menandai panduan untuk disimpan atau kata kunci pencarian tidak cocok.'
                  : 'No saved guides match the current filter.'
                : isId
                  ? 'Pilih kategori modul lain atau hapus kata kunci pencarian.'
                  : 'Choose another module category or clear your search query.'}
            </p>
            <button
              type="button"
              onClick={onResetGuideFilters}
              className="mt-4 min-h-[42px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
            >
              {isId ? 'Tampilkan Semua Panduan' : 'Show All Guides'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {guides.map((guide) => {
              const isBookmarked = bookmarkedIds.includes(guide.id);
              const steps = isId ? guide.stepsId : guide.stepsEn;

              return (
                <article
                  key={guide.id}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 transition-colors hover:border-[var(--app-primary-border)]"
                >
                  <div>
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <span className="rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-text-secondary)]">
                        {getModuleLabel(guide.module)}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-[var(--app-text-muted)] tabular-nums">
                          {steps.length} {isId ? 'langkah' : 'steps'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(guide.id)}
                          aria-pressed={isBookmarked}
                          aria-label={
                            isBookmarked
                              ? isId
                                ? 'Hapus dari panduan tersimpan'
                                : 'Remove bookmark'
                              : isId
                                ? 'Simpan panduan ini'
                                : 'Save this guide'
                          }
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                            isBookmarked
                              ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                              : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                          }`}
                        >
                          <Bookmark
                            className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-sm font-extrabold leading-snug text-[var(--app-text-primary)]">
                      {isId ? guide.titleId : guide.titleEn}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--app-text-secondary)]">
                      {isId ? guide.summaryId : guide.summaryEn}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-3">
                    <button
                      type="button"
                      onClick={() => onOpenGuide(guide)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Baca Panduan' : 'Read Guide'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onNavigateAction(guide.actionRoute, guide.actionState)
                      }
                      className="inline-flex min-h-[40px] items-center gap-1 text-xs font-bold text-[var(--app-primary-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      <span>{isId ? guide.actionLabelId : guide.actionLabelEn}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </SettingsSectionCard>

      {/* Guide Reader Modal */}
      {selectedGuide && (
        <InventoryModalShell
          titleId="help-guide-reader-title"
          title={isId ? selectedGuide.titleId : selectedGuide.titleEn}
          subtitle={`${getModuleLabel(selectedGuide.module)} | ${(isId ? selectedGuide.stepsId : selectedGuide.stepsEn).length} ${isId ? 'langkah' : 'steps'}`}
          maxWidthClass="max-w-xl"
          onClose={onCloseGuide}
        >
          <div className="space-y-4 text-xs text-[var(--app-text-secondary)]">
            <p className="leading-relaxed text-[var(--app-text-secondary)]">
              {isId ? selectedGuide.summaryId : selectedGuide.summaryEn}
            </p>

            <ol className="space-y-2.5">
              {(isId ? selectedGuide.stepsId : selectedGuide.stepsEn).map(
                (stepText, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--app-primary)] text-[11px] font-extrabold text-white tabular-nums">
                      {index + 1}
                    </span>
                    <span className="leading-relaxed text-[var(--app-text-primary)]">
                      {stepText}
                    </span>
                  </li>
                ),
              )}
            </ol>

            <div className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3 text-xs leading-relaxed text-[var(--app-warning-text)]">
              <strong className="font-bold">
                {isId ? 'Catatan operasional: ' : 'Operational note: '}
              </strong>
              {isId ? selectedGuide.noteId : selectedGuide.noteEn}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--app-divider)] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-[var(--app-text-muted)]">
                  {isId ? 'Apakah panduan ini membantu?' : 'Was this guide helpful?'}
                </span>
                <button
                  type="button"
                  aria-pressed={selectedVote === 'yes'}
                  onClick={() => onFeedbackVote('guide', selectedGuide.id, 'yes')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                    selectedVote === 'yes'
                      ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                      : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]'
                  }`}
                >
                  {selectedVote === 'yes' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isId ? 'Ya, membantu' : 'Yes, helpful'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseGuide();
                    onReportIssue(
                      isId ? selectedGuide.titleId : selectedGuide.titleEn,
                    );
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                >
                  <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Belum, Buat Tiket' : 'No, Open Ticket'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleBookmark(selectedGuide.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${
                      bookmarkedIds.includes(selectedGuide.id) ? 'fill-current text-[var(--app-primary-accent)]' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {bookmarkedIds.includes(selectedGuide.id)
                      ? isId
                        ? 'Tersimpan'
                        : 'Saved'
                      : isId
                        ? 'Simpan'
                        : 'Save'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseGuide();
                    onNavigateAction(
                      selectedGuide.actionRoute,
                      selectedGuide.actionState,
                    );
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 font-bold text-white hover:bg-[var(--app-primary-hover)]"
                >
                  <span>
                    {isId
                      ? selectedGuide.actionLabelId
                      : selectedGuide.actionLabelEn}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </InventoryModalShell>
      )}
    </div>
  );
}
