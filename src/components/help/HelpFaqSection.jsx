import React from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  ThumbsUp,
  Ticket,
} from 'lucide-react';
import { HELP_MODULE_FILTERS } from '../../constants/helpCenterData';
import { SettingsSectionCard } from '../settings/SettingsPrimitives';

export default function HelpFaqSection({
  lang = 'ID',
  faqs = [],
  moduleFilter,
  onChangeModuleFilter,
  expandedFaqIds = [],
  onToggleFaq,
  onExpandAll,
  onCollapseAll,
  feedbackVotes = {},
  onFeedbackVote,
  onNavigateAction,
  onRunBackup,
  onOpenDiagnostics,
  onReportIssue,
  onResetFilters,
}) {
  const isId = lang === 'ID';
  const allExpanded =
    faqs.length > 0 && faqs.every((item) => expandedFaqIds.includes(item.id));

  const getModuleLabel = (moduleId) => {
    const found = HELP_MODULE_FILTERS.find((m) => m.id === moduleId);
    return found ? (isId ? found.labelId : found.labelEn) : moduleId;
  };

  return (
    <SettingsSectionCard
      id="help-faq-section"
      icon={HelpCircle}
      title={isId ? 'Pertanyaan Umum Operasional (FAQ)' : 'Operational Frequently Asked Questions'}
      subtitle={
        isId
          ? 'Jawaban terverifikasi atas kendala harian kasir, stok resep, pajak PB1, dan sinkronisasi QRIS Gerai Khas Cepu.'
          : 'Verified answers for cashier workflows, recipe stock, PB1 tax, and QRIS sync at Khas Cepu.'
      }
      rightAction={
        faqs.length > 0 && (
          <button
            type="button"
            onClick={allExpanded ? onCollapseAll : onExpandAll}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {allExpanded
              ? isId
                ? 'Tutup Semua'
                : 'Collapse All'
              : isId
                ? 'Buka Semua'
                : 'Expand All'}
          </button>
        )
      }
    >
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

      {faqs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-[#F8FAFC] px-6 py-10 text-center dark:border-slate-700 dark:bg-[#0F1420]">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {isId
              ? 'Tidak ada pertanyaan yang cocok dengan pencarian Anda'
              : 'No FAQ items match your search'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Reset filter modul atau ajukan pertanyaan langsung melalui tiket bantuan.'
              : 'Reset module filters or open a support ticket with your question.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {isId ? 'Reset Filter FAQ' : 'Reset FAQ Filters'}
            </button>
            <button
              type="button"
              onClick={() => onReportIssue('')}
              className="min-h-[42px] rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
            >
              {isId ? 'Tanya Admin lewat Tiket' : 'Ask Admin via Ticket'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {faqs.map((faq) => {
            const isExpanded = expandedFaqIds.includes(faq.id);
            const panelId = `faq-panel-${faq.id}`;
            const vote = feedbackVotes[`faq:${faq.id}`]?.vote;

            return (
              <div
                key={faq.id}
                className={`overflow-hidden rounded-2xl border transition-colors ${
                  isExpanded
                    ? 'border-[#C24615]/60 bg-white dark:border-orange-500/50 dark:bg-[#131926]'
                    : 'border-slate-200/90 bg-[#F8FAFC] dark:border-slate-800 dark:bg-[#0F1420]'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  aria-controls={panelId}
                  onClick={() => onToggleFaq(faq.id)}
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-100/70 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#C24615] dark:hover:bg-slate-800/60"
                >
                  <div className="min-w-0 flex-1">
                    <span className="mb-1 inline-block text-[11px] font-bold text-[#C24615] dark:text-orange-300">
                      {getModuleLabel(faq.module)}
                    </span>
                    <span className="block text-sm font-bold leading-snug text-slate-900 dark:text-white">
                      {isId ? faq.questionId : faq.questionEn}
                    </span>
                  </div>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 dark:text-slate-400 ${
                      isExpanded ? 'rotate-180 text-[#C24615] dark:text-orange-300' : ''
                    }`}
                  />
                </button>

                {isExpanded && (
                  <div
                    id={panelId}
                    className="border-t border-slate-100 px-4 py-4 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-200"
                  >
                    <p>{isId ? faq.answerId : faq.answerEn}</p>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-pressed={vote === 'yes'}
                          onClick={() => onFeedbackVote('faq', faq.id, 'yes')}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold transition-colors ${
                            vote === 'yes'
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {vote === 'yes' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{isId ? 'Membantu' : 'Helpful'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onReportIssue(isId ? faq.questionId : faq.questionEn)
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isId ? 'Laporkan Kendala' : 'Report Issue'}</span>
                        </button>
                      </div>

                      {(faq.actionRoute || faq.actionType) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (faq.actionType === 'backup') {
                              onRunBackup();
                            } else if (faq.actionType === 'diagnostics') {
                              onOpenDiagnostics();
                            } else {
                              onNavigateAction(faq.actionRoute, faq.actionState);
                            }
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#121621] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
                        >
                          <span>{isId ? faq.actionLabelId : faq.actionLabelEn}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </SettingsSectionCard>
  );
}
