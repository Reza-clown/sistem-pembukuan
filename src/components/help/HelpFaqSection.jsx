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
          ? 'Jawaban terverifikasi atas kendala harian kasir, stok resep, pajak PB1, dan pencatatan transfer bank Gerai Khas Cepu.'
          : 'Verified answers for cashier workflows, recipe stock, PB1 tax, and bank transfer bookkeeping at Khas Cepu.'
      }
      rightAction={
        faqs.length > 0 && (
          <button
            type="button"
            onClick={allExpanded ? onCollapseAll : onExpandAll}
            className="min-h-[40px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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

      {faqs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-6 py-10 text-center">
          <p className="text-sm font-bold text-[var(--app-text-primary)]">
            {isId
              ? 'Tidak ada pertanyaan yang cocok dengan pencarian Anda'
              : 'No FAQ items match your search'}
          </p>
          <p className="mt-1 text-xs text-[var(--app-text-muted)]">
            {isId
              ? 'Reset filter modul atau ajukan pertanyaan langsung melalui tiket bantuan.'
              : 'Reset module filters or open a support ticket with your question.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
            >
              {isId ? 'Reset Filter FAQ' : 'Reset FAQ Filters'}
            </button>
            <button
              type="button"
              onClick={() => onReportIssue('')}
              className="min-h-[42px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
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
                    ? 'border-[var(--app-primary-border)] bg-[var(--app-card-bg)]'
                    : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  aria-controls={panelId}
                  onClick={() => onToggleFaq(faq.id)}
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--app-primary-accent)]"
                >
                  <div className="min-w-0 flex-1">
                    <span className="mb-1 inline-block text-[11px] font-bold text-[var(--app-primary-accent)]">
                      {getModuleLabel(faq.module)}
                    </span>
                    <span className="block text-sm font-bold leading-snug text-[var(--app-text-primary)]">
                      {isId ? faq.questionId : faq.questionEn}
                    </span>
                  </div>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 text-[var(--app-text-muted)] transition-transform duration-150 ${
                      isExpanded ? 'rotate-180 text-[var(--app-primary-accent)]' : ''
                    }`}
                  />
                </button>

                {isExpanded && (
                  <div
                    id={panelId}
                    className="border-t border-[var(--app-divider)] px-4 py-4 text-xs leading-relaxed text-[var(--app-text-secondary)]"
                  >
                    <p>{isId ? faq.answerId : faq.answerEn}</p>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--app-divider)] pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-pressed={vote === 'yes'}
                          onClick={() => onFeedbackVote('faq', faq.id, 'yes')}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold transition-colors ${
                            vote === 'yes'
                              ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                              : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]'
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
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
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
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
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
