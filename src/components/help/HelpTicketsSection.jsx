import React, { useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Mail,
  MessageSquare,
  Send,
  Ticket,
} from 'lucide-react';
import {
  TICKET_CATEGORIES,
  TICKET_FIELD_ID_MAP,
  TICKET_PRIORITIES,
  TICKET_STATUS_META,
} from '../../constants/helpCenterData';
import { formatWibDateTime } from '../../utils/dateFormatter';
import { validateTicketReply } from '../../utils/helpCenterValidation';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  FieldError,
  SettingsErrorSummary,
  SettingsSectionCard,
} from '../settings/SettingsPrimitives';

const STATUS_FILTERS = [
  { id: 'all', labelId: 'Semua', labelEn: 'All' },
  { id: 'open', labelId: 'Menunggu Admin', labelEn: 'Open' },
  { id: 'in_progress', labelId: 'Diproses', labelEn: 'In Progress' },
  { id: 'resolved', labelId: 'Selesai', labelEn: 'Resolved' },
];

function getStatusBadgeClass(status) {
  if (status === 'resolved') {
    return 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]';
  }
  if (status === 'in_progress') {
    return 'border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]';
  }
  return 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]';
}

export default function HelpTicketsSection({
  lang = 'ID',
  copy,
  outletProfile,
  ticketForm,
  ticketErrors = {},
  isSubmittingTicket,
  errorSummaryRef,
  subjectInputRef,
  referenceOptions = [],
  onChangeTicketField,
  onSubmitTicket,
  tickets = [],
  statusFilter,
  onChangeStatusFilter,
  selectedTicket,
  onOpenTicket,
  onCloseTicket,
  onAddReply,
  onUpdateTicketStatus,
  onCopyText,
  onNavigateContactAdmin,
}) {
  const isId = lang === 'ID';
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [isReplying, setIsReplying] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
        : 'border-[var(--app-border)] focus:border-[var(--app-primary-accent)] focus:ring-[var(--app-primary-accent)]/15'
    }`;

  const getCategoryLabel = (catId) => {
    const found = TICKET_CATEGORIES.find((c) => c.id === catId);
    return found ? (isId ? found.labelId : found.labelEn) : catId;
  };

  const handleReplySubmit = async (event) => {
    event.preventDefault();
    if (!selectedTicket || isReplying) return;
    const check = validateTicketReply(replyText, lang);
    if (!check.isValid) {
      setReplyError(check.error);
      return;
    }
    setReplyError('');
    setIsReplying(true);
    try {
      await onAddReply(selectedTicket.id, replyText);
      setReplyText('');
    } catch (err) {
      setReplyError(err?.message || 'Gagal mengirim balasan.');
    } finally {
      setIsReplying(false);
    }
  };

  const handleToggleStatus = async (nextStatus) => {
    if (!selectedTicket || isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    try {
      await onUpdateTicketStatus(selectedTicket.id, nextStatus);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left 5 cols: Create Support Ticket Form */}
        <div className="lg:col-span-5">
          <SettingsSectionCard
            id="help-create-ticket-card"
            icon={Send}
            title={isId ? 'Buat Tiket Bantuan Admin' : 'Create Admin Support Ticket'}
            subtitle={
              isId
                ? 'Sertakan modul, referensi transaksi/transfer bank, dan ringkasan diagnostik agar admin lebih cepat menindaklanjuti.'
                : 'Include module category, transaction or bank reference, and live diagnostic details.'
            }
          >
            <SettingsErrorSummary
              summaryRef={errorSummaryRef}
              title={
                isId
                  ? 'Periksa kembali kolom berikut sebelum mengirim tiket:'
                  : 'Review the fields below before submitting:'
              }
              errors={ticketErrors}
              fieldIdMap={TICKET_FIELD_ID_MAP}
            />

            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                onSubmitTicket();
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="help-ticket-category"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Kategori Kendala' : 'Issue Category'}{' '}
                  <span className="text-[var(--app-danger-text)]">*</span>
                </label>
                <select
                  id="help-ticket-category"
                  value={ticketForm.category}
                  onChange={(e) => onChangeTicketField('category', e.target.value)}
                  aria-describedby={
                    ticketErrors.category ? 'err-ticket-category' : undefined
                  }
                  className={inputClass(Boolean(ticketErrors.category))}
                >
                  {TICKET_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {isId ? cat.labelId : cat.labelEn}
                    </option>
                  ))}
                </select>
                <FieldError
                  id="err-ticket-category"
                  message={ticketErrors.category}
                />
              </div>

              <div>
                <label
                  htmlFor="help-ticket-priority"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Prioritas' : 'Priority'}{' '}
                  <span className="text-[var(--app-danger-text)]">*</span>
                </label>
                <select
                  id="help-ticket-priority"
                  value={ticketForm.priority}
                  onChange={(e) => onChangeTicketField('priority', e.target.value)}
                  aria-describedby={
                    ticketErrors.priority ? 'err-ticket-priority' : undefined
                  }
                  className={inputClass(Boolean(ticketErrors.priority))}
                >
                  {TICKET_PRIORITIES.map((pri) => (
                    <option key={pri.id} value={pri.id}>
                      {isId ? pri.labelId : pri.labelEn}
                    </option>
                  ))}
                </select>
                <FieldError
                  id="err-ticket-priority"
                  message={ticketErrors.priority}
                />
              </div>

              <div>
                <label
                  htmlFor="help-ticket-subject"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Judul Kendala' : 'Ticket Subject'}{' '}
                  <span className="text-[var(--app-danger-text)]">*</span>
                </label>
                <input
                  ref={subjectInputRef}
                  id="help-ticket-subject"
                  type="text"
                  value={ticketForm.subject}
                  onChange={(e) => onChangeTicketField('subject', e.target.value)}
                  placeholder={
                    isId
                      ? 'Contoh: Konfirmasi transfer BCA shift malam'
                      : 'Example: Evening shift BCA transfer confirmation'
                  }
                  aria-invalid={Boolean(ticketErrors.subject)}
                  aria-describedby={
                    ticketErrors.subject ? 'err-ticket-subject' : undefined
                  }
                  className={inputClass(Boolean(ticketErrors.subject))}
                />
                <FieldError
                  id="err-ticket-subject"
                  message={ticketErrors.subject}
                />
              </div>

              <div>
                <label
                  htmlFor="help-ticket-reference"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId
                    ? 'Referensi Transaksi / Kanal (Opsional)'
                    : 'Transaction / Channel Reference (Optional)'}
                </label>
                <select
                  id="help-ticket-reference"
                  value={ticketForm.referenceLabel}
                  onChange={(e) =>
                    onChangeTicketField('referenceLabel', e.target.value)
                  }
                  className={inputClass(false)}
                >
                  {referenceOptions.map((opt) => (
                    <option key={opt.value || 'none'} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="help-ticket-description"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Detail Kronologi Kendala' : 'Issue Details'}{' '}
                  <span className="text-[var(--app-danger-text)]">*</span>
                </label>
                <textarea
                  id="help-ticket-description"
                  rows={4}
                  value={ticketForm.description}
                  onChange={(e) => onChangeTicketField('description', e.target.value)}
                  placeholder={
                    isId
                      ? 'Jelaskan waktu kejadian, langkah yang sudah dicoba, dan pesan error jika ada...'
                      : 'Describe when it occurred, steps already attempted, and any error message...'
                  }
                  aria-invalid={Boolean(ticketErrors.description)}
                  aria-describedby={
                    ticketErrors.description ? 'err-ticket-description' : undefined
                  }
                  className={`w-full rounded-xl border bg-[var(--app-input-bg)] p-3 text-sm font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
                    ticketErrors.description
                      ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
                      : 'border-[var(--app-border)] focus:border-[var(--app-primary-accent)] focus:ring-[var(--app-primary-accent)]/15'
                  }`}
                />
                <FieldError
                  id="err-ticket-description"
                  message={ticketErrors.description}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="help-ticket-reporter-name"
                    className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Nama Pelapor' : 'Reporter Name'}{' '}
                    <span className="text-[var(--app-danger-text)]">*</span>
                  </label>
                  <input
                    id="help-ticket-reporter-name"
                    type="text"
                    value={ticketForm.reporterName}
                    onChange={(e) =>
                      onChangeTicketField('reporterName', e.target.value)
                    }
                    aria-invalid={Boolean(ticketErrors.reporterName)}
                    aria-describedby={
                      ticketErrors.reporterName ? 'err-ticket-reporter-name' : undefined
                    }
                    className={inputClass(Boolean(ticketErrors.reporterName))}
                  />
                  <FieldError
                    id="err-ticket-reporter-name"
                    message={ticketErrors.reporterName}
                  />
                </div>

                <div>
                  <label
                    htmlFor="help-ticket-reporter-email"
                    className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Email Balasan' : 'Reply Email'}{' '}
                    <span className="text-[var(--app-danger-text)]">*</span>
                  </label>
                  <input
                    id="help-ticket-reporter-email"
                    type="email"
                    value={ticketForm.reporterEmail}
                    onChange={(e) =>
                      onChangeTicketField('reporterEmail', e.target.value)
                    }
                    placeholder="email@domain.com"
                    aria-invalid={Boolean(ticketErrors.reporterEmail)}
                    aria-describedby={
                      ticketErrors.reporterEmail ? 'err-ticket-reporter-email' : undefined
                    }
                    className={inputClass(Boolean(ticketErrors.reporterEmail))}
                  />
                  <FieldError
                    id="err-ticket-reporter-email"
                    message={ticketErrors.reporterEmail}
                  />
                </div>
              </div>

              <label
                htmlFor="help-ticket-attach-diag"
                className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2.5"
              >
                <input
                  id="help-ticket-attach-diag"
                  type="checkbox"
                  checked={Boolean(ticketForm.attachDiagnostics)}
                  onChange={(e) =>
                    onChangeTicketField('attachDiagnostics', e.target.checked)
                  }
                  className="h-4 w-4 rounded border-[var(--app-border)] accent-[var(--app-primary)]"
                />
                <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                  {isId
                    ? 'Lampirkan ringkasan diagnostik gerai saat ini'
                    : 'Attach live outlet diagnostic snapshot'}
                </span>
              </label>

              <button
                type="submit"
                disabled={isSubmittingTicket}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
              >
                {isSubmittingTicket ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {isSubmittingTicket
                    ? isId
                      ? 'Mengirim Tiket...'
                      : 'Submitting Ticket...'
                    : isId
                      ? 'Kirim Tiket Bantuan'
                      : 'Submit Support Ticket'}
                </span>
              </button>
            </form>
          </SettingsSectionCard>
        </div>

        {/* Right 7 cols: Ticket History + Official Channels */}
        <div className="space-y-6 lg:col-span-7">
          <SettingsSectionCard
            id="help-ticket-history-card"
            icon={Ticket}
            title={isId ? 'Daftar Tiket & Riwayat Bantuan' : 'Support Ticket Tracker'}
            subtitle={
              isId
                ? 'Pantau progres kendala yang dilaporkan dari Pusat Bantuan maupun halaman Hubungi Admin.'
                : 'Track support requests submitted from the Help Center or Contact Admin page.'
            }
          >
            <div className="mb-4 flex flex-wrap gap-2">
              {STATUS_FILTERS.map((opt) => {
                const active = statusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeStatusFilter(opt.id)}
                    className={`min-h-[38px] rounded-xl border px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                      active
                        ? 'border-[var(--app-primary)] bg-[var(--app-primary)] text-white'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]'
                    }`}
                  >
                    {isId ? opt.labelId : opt.labelEn}
                  </button>
                );
              })}
            </div>

            {tickets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-5 py-10 text-center">
                <p className="text-sm font-bold text-[var(--app-text-primary)]">
                  {isId ? 'Tidak ada tiket pada status ini' : 'No tickets match this filter'}
                </p>
                <p className="mt-1 text-xs text-[var(--app-text-muted)]">
                  {isId
                    ? 'Pilih status Semua untuk melihat tiket lain atau buat tiket baru melalui formulir di samping.'
                    : 'Switch filter to All or submit a new support ticket using the form.'}
                </p>
                {statusFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => onChangeStatusFilter('all')}
                    className="mt-4 min-h-[40px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                  >
                    {isId ? 'Tampilkan Semua Tiket' : 'Show All Tickets'}
                  </button>
                )}
              </div>
            ) : (
              <ul className="space-y-3">
                {tickets.map((ticket) => {
                  const statusMeta =
                    TICKET_STATUS_META[ticket.status] || TICKET_STATUS_META.open;
                  return (
                    <li key={ticket.id}>
                      <button
                        type="button"
                        onClick={() => onOpenTicket(ticket)}
                        className="w-full rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[var(--app-primary-accent)] tabular-nums">
                              {ticket.id}
                            </span>
                            <span
                              className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${getStatusBadgeClass(
                                ticket.status,
                              )}`}
                            >
                              {isId ? statusMeta.labelId : statusMeta.labelEn}
                            </span>
                            {ticket.isDemoSeed && (
                              <span className="rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--app-text-secondary)]">
                                {copy.sampleTicketNotice}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-[var(--app-text-muted)] tabular-nums">
                            {formatWibDateTime(ticket.updatedAt || ticket.createdAt, lang)}
                          </span>
                        </div>

                        <p className="mt-2 text-sm font-extrabold text-[var(--app-text-primary)]">
                          {ticket.subject}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--app-text-muted)]">
                          <span>{getCategoryLabel(ticket.category)}</span>
                          <span>
                            {isId ? 'Pelapor: ' : 'Reporter: '}
                            {ticket.reporterName}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="h-3 w-3" aria-hidden="true" />
                            <span>
                              {(ticket.messages || []).length}{' '}
                              {isId ? 'pesan' : 'messages'}
                            </span>
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </SettingsSectionCard>

          {/* Official Outlet Support Channels */}
          <SettingsSectionCard
            id="help-official-channels"
            icon={Mail}
            title={isId ? 'Saluran Kontak Resmi & Identitas Gerai' : 'Official Support Channels & Outlet ID'}
            subtitle={
              isId
                ? 'Gunakan identitas gerai di bawah ini saat menghubungi admin pusat melalui email atau halaman kontak tanpa login.'
                : 'Reference this outlet identifier when contacting central admin via email or the pre-login contact form.'
            }
          >
            <div className="flex flex-col gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                  {outletProfile?.displayName || 'Gerai Produksi Khas Cepu'} (
                  {outletProfile?.code || 'CPU-01'})
                </p>
                <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">
                  {outletProfile?.address ||
                    'Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kabupaten Blora'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onCopyText(
                    `${outletProfile?.displayName || 'Gerai Produksi Khas Cepu'} (${outletProfile?.code || 'CPU-01'}) - ${outletProfile?.email || 'arif.firdaus@pumpkinutfood.id'}`,
                    isId
                      ? 'Identitas gerai berhasil disalin ke clipboard.'
                      : 'Outlet identity copied to clipboard.',
                  )
                }
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Salin ID Gerai' : 'Copy Outlet ID'}</span>
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <a
                href={`mailto:support@pumpkinutfood.id?subject=${encodeURIComponent(
                  `[Bantuan ${outletProfile?.code || 'CPU-01'}] `,
                )}`}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>support@pumpkinutfood.id</span>
              </a>

              <button
                type="button"
                onClick={onNavigateContactAdmin}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
              >
                <span>{isId ? 'Buka Formulir Kontak Publik' : 'Open Public Contact Form'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </SettingsSectionCard>
        </div>
      </div>

      {/* Ticket Detail & Conversation Modal */}
      {selectedTicket && (
        <InventoryModalShell
          titleId="help-ticket-detail-title"
          title={selectedTicket.subject}
          subtitle={`${selectedTicket.id} | ${getCategoryLabel(selectedTicket.category)}`}
          maxWidthClass="max-w-2xl"
          onClose={() => {
            setReplyText('');
            setReplyError('');
            onCloseTicket();
          }}
        >
          <div className="space-y-4 text-xs text-[var(--app-text-secondary)]">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${getStatusBadgeClass(
                    selectedTicket.status,
                  )}`}
                >
                  {isId
                    ? TICKET_STATUS_META[selectedTicket.status]?.labelId
                    : TICKET_STATUS_META[selectedTicket.status]?.labelEn}
                </span>
                {selectedTicket.referenceLabel && (
                  <span className="rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-text-secondary)]">
                    {selectedTicket.referenceLabel}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  onCopyText(
                    selectedTicket.id,
                    isId
                      ? `ID tiket ${selectedTicket.id} disalin.`
                      : `Ticket ID ${selectedTicket.id} copied.`,
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Salin ID' : 'Copy ID'}</span>
              </button>
            </div>

            {selectedTicket.diagnosticSummary && (
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                <p className="mb-1 text-[11px] font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Lampiran Diagnostik Gerai' : 'Attached Outlet Diagnostics'}
                </p>
                <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                  {selectedTicket.diagnosticSummary}
                </pre>
              </div>
            )}

            {/* Message thread */}
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {(selectedTicket.messages || []).map((msg) => {
                const isAdmin = msg.senderRole === 'admin';
                const isSystem = msg.senderRole === 'system';
                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl border p-3 ${
                      isSystem
                        ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                        : isAdmin
                          ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)]'
                          : 'border-[var(--app-border)] bg-[var(--app-card-bg)]'
                    }`}
                  >
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[var(--app-text-primary)]">
                        {msg.senderName}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] text-[var(--app-text-muted)] tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>{formatWibDateTime(msg.at, lang)}</span>
                      </span>
                    </div>
                    <p className="leading-relaxed text-[var(--app-text-secondary)]">
                      {msg.text}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Follow-up reply form */}
            <form onSubmit={handleReplySubmit} className="space-y-2.5 border-t border-[var(--app-divider)] pt-3">
              <label
                htmlFor="help-ticket-reply-input"
                className="block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Tambahkan Catatan / Balasan Lanjutan' : 'Add Follow-up Reply'}
              </label>
              <textarea
                id="help-ticket-reply-input"
                rows={3}
                value={replyText}
                onChange={(e) => {
                  setReplyText(e.target.value);
                  if (replyError) setReplyError('');
                }}
                placeholder={
                  isId
                    ? 'Tulis informasi tambahan atau pembaruan kondisi di kasir...'
                    : 'Write follow-up notes or current status update...'
                }
                aria-invalid={Boolean(replyError)}
                aria-describedby={replyError ? 'err-ticket-reply' : undefined}
                className={`w-full rounded-xl border bg-[var(--app-input-bg)] p-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none focus:ring-2 ${
                  replyError
                    ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
                    : 'border-[var(--app-border)] focus:border-[var(--app-primary-accent)] focus:ring-[var(--app-primary-accent)]/15'
                }`}
              />
              <FieldError id="err-ticket-reply" message={replyError} />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={isUpdatingStatus}
                  onClick={() =>
                    handleToggleStatus(
                      selectedTicket.status === 'resolved' ? 'open' : 'resolved',
                    )
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {selectedTicket.status === 'resolved'
                      ? isId
                        ? 'Buka Kembali Tiket'
                        : 'Reopen Ticket'
                      : isId
                        ? 'Tandai Selesai'
                        : 'Mark Resolved'}
                  </span>
                </button>

                <button
                  type="submit"
                  disabled={isReplying}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                >
                  {isReplying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isId ? 'Kirim Balasan' : 'Send Reply'}</span>
                </button>
              </div>
            </form>
          </div>
        </InventoryModalShell>
      )}
    </div>
  );
}
