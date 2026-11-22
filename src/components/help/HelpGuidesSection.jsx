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
            <span className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-extrabold text-slate-800 tabular-nums dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100">
              {completedCount} / {totalSteps} {isId ? 'selesai' : 'done'}
            </span>
            {completedCount > 0 && (
              <button
                type="button"
                onClick={onResetChecklist}
                aria-label={isId ? 'Ulangi checklist hari ini' : 'Reset daily checklist'}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          >
            <div
              className="h-full rounded-full bg-[#C24615] transition-[width] duration-200"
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
                    ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-800/60 dark:bg-emerald-950/25'
                    : 'border-slate-200/80 bg-[#F8FAFC] dark:border-slate-800 dark:bg-[#0F1420]'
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
                    className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-[#C24615] focus:ring-[#C24615]"
                  />
                  <span className="min-w-0">
                    <span
                      className={`block text-xs font-bold ${
                        checked
                          ? 'text-emerald-900 line-through dark:text-emerald-200'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {isId ? step.labelId : step.labelEn}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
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
                  className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:border-[#C24615]/60 hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-orange-300"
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
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
              onlyBookmarked
                ? 'border-[#C24615] bg-orange-50 text-[#C24615] dark:border-orange-400 dark:bg-orange-950/50 dark:text-orange-300'
                : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-200'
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
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                  active
                    ? 'border-[#C24615] bg-[#C24615] text-white'
                    : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {isId ? mod.labelId : mod.labelEn}
              </button>
            );
          })}
        </div>

        {guides.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-[#F8FAFC] px-6 py-10 text-center dark:border-slate-700 dark:bg-[#0F1420]">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {isId
                ? 'Tidak ada panduan pada filter ini'
                : 'No guides match this filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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
              className="mt-4 min-h-[42px] rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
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
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-[#0F1420] dark:hover:border-slate-700"
                >
                  <div>
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {getModuleLabel(guide.module)}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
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
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                            isBookmarked
                              ? 'border-[#C24615] bg-orange-50 text-[#C24615] dark:border-orange-400 dark:bg-orange-950/50 dark:text-orange-300'
                              : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          <Bookmark
                            className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-sm font-extrabold leading-snug text-slate-900 dark:text-white">
                      {isId ? guide.titleId : guide.titleEn}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {isId ? guide.summaryId : guide.summaryEn}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onOpenGuide(guide)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#121621] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#1E2436] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Baca Panduan' : 'Read Guide'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onNavigateAction(guide.actionRoute, guide.actionState)
                      }
                      className="inline-flex min-h-[40px] items-center gap-1 text-xs font-bold text-[#C24615] hover:underline focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-orange-300"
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
          <div className="space-y-4 text-xs text-slate-700 dark:text-slate-200">
            <p className="leading-relaxed text-slate-600 dark:text-slate-300">
              {isId ? selectedGuide.summaryId : selectedGuide.summaryEn}
            </p>

            <ol className="space-y-2.5">
              {(isId ? selectedGuide.stepsId : selectedGuide.stepsEn).map(
                (stepText, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 dark:border-slate-800 dark:bg-[#0F1420]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#C24615] text-[11px] font-extrabold text-white tabular-nums">
                      {index + 1}
                    </span>
                    <span className="leading-relaxed text-slate-800 dark:text-slate-100">
                      {stepText}
                    </span>
                  </li>
                ),
              )}
            </ol>

            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
              <strong className="font-bold">
                {isId ? 'Catatan operasional: ' : 'Operational note: '}
              </strong>
              {isId ? selectedGuide.noteId : selectedGuide.noteEn}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {isId ? 'Apakah panduan ini membantu?' : 'Was this guide helpful?'}
                </span>
                <button
                  type="button"
                  aria-pressed={selectedVote === 'yes'}
                  onClick={() => onFeedbackVote('guide', selectedGuide.id, 'yes')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                    selectedVote === 'yes'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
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
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Belum, Buat Tiket' : 'No, Open Ticket'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleBookmark(selectedGuide.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${
                      bookmarkedIds.includes(selectedGuide.id) ? 'fill-current text-[#C24615]' : ''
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
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 font-bold text-white hover:bg-[#D9531E]"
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
