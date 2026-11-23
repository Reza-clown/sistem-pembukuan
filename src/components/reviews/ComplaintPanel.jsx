import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Loader2,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_SOP_CONTENT,
  COMPLAINT_STATUSES,
} from '../../constants/reviewData';
import { formatWibDateTime } from '../../utils/dateFormatter';
import {
  getComplaintCategoryLabel,
  getComplaintPriorityMeta,
  getComplaintStatusMeta,
} from '../../utils/sentimentFormatter';

export function ComplaintSopCard({ onOpenComplaints, openComplaintsCount, lang = 'ID', copy }) {
  const isId = lang === 'ID';
  const steps = isId
    ? COMPLAINT_SOP_CONTENT.quickStepsId.slice(0, 3)
    : COMPLAINT_SOP_CONTENT.quickStepsEn.slice(0, 3);

  return (
    <section
      aria-labelledby="complaint-sop-heading"
      className="rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-primary-subtle)] p-5 shadow-xs transition-colors dark:border-[var(--app-border)] dark:bg-[var(--app-surface-secondary)]"
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
        >
          <ShieldAlert className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h2
              id="complaint-sop-heading"
              className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
            >
              {copy.sopTitle}
            </h2>
            {openComplaintsCount > 0 && (
              <span className="rounded-full bg-[var(--app-danger-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--app-danger-text)] tabular-nums">
                {openComplaintsCount} {isId ? 'Aktif' : 'Open'}
              </span>
            )}
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-[var(--app-text-secondary)]">
            {copy.sopDesc}
          </p>

          <ol className="mt-3 space-y-2">
            {steps.map((step, index) => (
              <li key={index} className="flex items-start gap-2 text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--app-primary-light)] text-[10px] font-extrabold text-[var(--app-primary-accent)]">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <div className="mt-3.5">
            <button
              type="button"
              onClick={onOpenComplaints}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--app-primary-accent)] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <span>{copy.sopButton}</span>
              <span aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ComplaintManagementModal({
  initialTab = 'tickets',
  initialReview = null,
  complaints = [],
  staffList = [],
  onCreateComplaint,
  onAssignStaff,
  onUpdateStatus,
  onAddNote,
  canManage,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [tab, setTab] = useState(initialTab);
  const [showNewForm, setShowNewForm] = useState(Boolean(initialReview));
  const [newForm, setNewForm] = useState({
    reviewId: initialReview?.id || '',
    category: 'kualitas_produk',
    priority: initialReview && Number(initialReview.rating) <= 2 ? 'high' : 'medium',
    assignedStaffId: '',
    summary: initialReview
      ? `Tindak lanjut ulasan ${initialReview.id} (${initialReview.reviewerName}): ${initialReview.reviewText}`
      : '',
    initialNote: '',
  });
  const [noteInputs, setNoteInputs] = useState({});
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');

  const assignableStaff = staffList.filter((s) => s.status !== 'inactive');

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setError('');
    setIsBusy(true);
    try {
      const staff = assignableStaff.find((s) => s.id === newForm.assignedStaffId);
      await onCreateComplaint({
        ...newForm,
        assignedStaffId: staff?.id || null,
        assignedStaffName: staff?.name || null,
      });
      setShowNewForm(false);
      setNewForm({
        reviewId: '',
        category: 'kualitas_produk',
        priority: 'medium',
        assignedStaffId: '',
        summary: '',
        initialNote: '',
      });
    } catch (err) {
      setError(err?.message || 'Gagal membuat tiket komplain.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddInternalNote = async (complaintId) => {
    const text = noteInputs[complaintId] || '';
    if (!text.trim() || isBusy) return;
    setError('');
    setIsBusy(true);
    try {
      await onAddNote(complaintId, text);
      setNoteInputs((p) => ({ ...p, [complaintId]: '' }));
    } catch (err) {
      setError(err?.message || 'Gagal menambahkan catatan.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <InventoryModalShell
      titleId="complaint-sop-modal-title"
      title={
        isId
          ? 'Manajemen Komplain Pelanggan & SOP Gerai'
          : 'Customer Complaint Management & Outlet SOP'
      }
      subtitle={
        isId
          ? 'Tugaskan penanganan keluhan ke staf gerai, pantau SLA 15 menit, dan ikuti standar penanganan resmi.'
          : 'Assign complaint tickets to outlet staff, track 15-minute SLA, and follow official handling SOP.'
      }
      maxWidthClass="max-w-4xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('tickets')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                tab === 'tickets'
                  ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                  : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isId ? 'Daftar Tiket Komplain' : 'Complaint Tickets'} ({complaints.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('sop')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                tab === 'sop'
                  ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                  : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Panduan SOP Lengkap' : 'Full Handling SOP'}</span>
            </button>
          </div>

          {tab === 'tickets' && canManage && (
            <button
              type="button"
              onClick={() => setShowNewForm((p) => !p)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 text-xs font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Tiket Komplain Baru' : 'New Complaint Ticket'}</span>
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Tab 1: Active Complaint Tickets */}
        {tab === 'tickets' && (
          <div className="space-y-4">
            {showNewForm && canManage && (
              <form
                onSubmit={handleCreateTicket}
                className="space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4"
              >
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                  {isId ? 'Buat Tiket Komplain Baru' : 'Create Complaint Ticket'}
                </h4>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="cmp-category"
                      className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                    >
                      {isId ? 'Kategori Keluhan' : 'Category'}
                    </label>
                    <select
                      id="cmp-category"
                      value={newForm.category}
                      onChange={(e) => setNewForm((p) => ({ ...p, category: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                    >
                      {COMPLAINT_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {isId ? c.labelId : c.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="cmp-priority"
                      className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                    >
                      {isId ? 'Prioritas' : 'Priority'}
                    </label>
                    <select
                      id="cmp-priority"
                      value={newForm.priority}
                      onChange={(e) => setNewForm((p) => ({ ...p, priority: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                    >
                      {COMPLAINT_PRIORITIES.map((pr) => (
                        <option key={pr.id} value={pr.id}>
                          {isId ? pr.labelId : pr.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="cmp-assignee"
                      className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                    >
                      {isId ? 'Tugaskan ke Staf' : 'Assign Staff'}
                    </label>
                    <select
                      id="cmp-assignee"
                      value={newForm.assignedStaffId}
                      onChange={(e) => setNewForm((p) => ({ ...p, assignedStaffId: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                    >
                      <option value="">{isId ? '-- Belum Ditugaskan --' : '-- Unassigned --'}</option>
                      {assignableStaff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.position})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cmp-summary"
                    className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Ringkasan Keluhan' : 'Complaint Summary'}
                  </label>
                  <textarea
                    id="cmp-summary"
                    rows={2}
                    required
                    value={newForm.summary}
                    onChange={(e) => setNewForm((p) => ({ ...p, summary: e.target.value }))}
                    placeholder={isId ? 'Jelaskan keluhan pelanggan dan nomor nota bila ada...' : 'Describe customer complaint...'}
                    className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-2.5 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewForm(false)}
                    className="min-h-[38px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
                  >
                    {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    <span>{isId ? 'Simpan Tiket' : 'Save Ticket'}</span>
                  </button>
                </div>
              </form>
            )}

            <ul className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
              {complaints.map((cmp) => {
                const prioMeta = getComplaintPriorityMeta(cmp.priority, lang);
                const statusMeta = getComplaintStatusMeta(cmp.status, lang);

                return (
                  <li
                    key={cmp.id}
                    className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                            {cmp.id}
                          </span>
                          {cmp.reviewId && (
                            <span className="rounded-md bg-[var(--app-card-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-text-secondary)] tabular-nums">
                              {cmp.reviewId}
                            </span>
                          )}
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${prioMeta.classes}`}>
                            {prioMeta.label}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusMeta.classes}`}>
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] font-semibold text-[var(--app-text-muted)]">
                          {getComplaintCategoryLabel(cmp.category, lang)} •{' '}
                          {formatWibDateTime(cmp.createdAt, lang)}
                        </p>
                      </div>

                      {canManage && cmp.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateStatus(
                              cmp.id,
                              'resolved',
                              isId ? 'Diselesaikan sesuai SOP gerai.' : 'Resolved per outlet SOP.',
                            )
                          }
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-3 py-1 text-[11px] font-bold text-[var(--app-success-text)] hover:opacity-90"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isId ? 'Tandai Selesai' : 'Resolve'}</span>
                        </button>
                      )}
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-[var(--app-text-primary)]">
                      {isId ? cmp.summaryId : cmp.summaryEn}
                    </p>

                    {canManage && (
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`assign-${cmp.id}`}
                            className="mb-1 block text-[10px] font-bold text-[var(--app-text-muted)]"
                          >
                            {isId ? 'Petugas Penanggung Jawab' : 'Assigned Staff'}
                          </label>
                          <select
                            id={`assign-${cmp.id}`}
                            value={cmp.assignedStaffId || ''}
                            onChange={(e) => {
                              const st = assignableStaff.find((s) => s.id === e.target.value) || null;
                              onAssignStaff(cmp.id, st);
                            }}
                            className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                          >
                            <option value="">{isId ? '-- Pilih Staf --' : '-- Select Staff --'}</option>
                            {assignableStaff.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({s.roleId})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`status-${cmp.id}`}
                            className="mb-1 block text-[10px] font-bold text-[var(--app-text-muted)]"
                          >
                            {isId ? 'Status Penanganan' : 'Ticket Status'}
                          </label>
                          <select
                            id={`status-${cmp.id}`}
                            value={cmp.status}
                            onChange={(e) => onUpdateStatus(cmp.id, e.target.value, '')}
                            className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                          >
                            {COMPLAINT_STATUSES.map((st) => (
                              <option key={st.id} value={st.id}>
                                {isId ? st.labelId : st.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {/* Internal Notes & History */}
                    {cmp.internalNotes?.length > 0 && (
                      <ul className="mt-3 space-y-1 border-t border-[var(--app-divider)] pt-2.5 text-[11px] text-[var(--app-text-secondary)]">
                        {cmp.internalNotes.slice(0, 3).map((note) => (
                          <li key={note.id}>
                            <strong className="text-[var(--app-text-primary)]">
                              {note.actor}:
                            </strong>{' '}
                            {note.text}{' '}
                            <span className="text-[10px] text-[var(--app-text-muted)] tabular-nums">
                              ({formatWibDateTime(note.at, lang)})
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {canManage && (
                      <div className="mt-2.5 flex gap-2">
                        <input
                          type="text"
                          value={noteInputs[cmp.id] || ''}
                          onChange={(e) =>
                            setNoteInputs((p) => ({ ...p, [cmp.id]: e.target.value }))
                          }
                          placeholder={
                            isId ? 'Tambah catatan internal tindak lanjut...' : 'Add internal follow-up note...'
                          }
                          aria-label={isId ? `Catatan internal ${cmp.id}` : `Note for ${cmp.id}`}
                          className="h-9 flex-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddInternalNote(cmp.id)}
                          className="min-h-[36px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]"
                        >
                          {isId ? 'Catat' : 'Add'}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Tab 2: Complete SOP Guide */}
        {tab === 'sop' && (
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
              <h4 className="font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                {isId ? 'Alur Penanganan 6 Langkah & Kebijakan Gerai' : '6-Step Handling Flow & Outlet Policy'}
              </h4>
              <ol className="mt-3 space-y-2 text-[var(--app-text-secondary)]">
                {(isId ? COMPLAINT_SOP_CONTENT.quickStepsId : COMPLAINT_SOP_CONTENT.quickStepsEn).map(
                  (step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--app-primary-light)] text-[11px] font-extrabold text-[var(--app-primary-accent)]">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ),
                )}
              </ol>
            </div>

            <div>
              <h4 className="mb-2 font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                {isId ? 'Klasifikasi Prioritas, SLA & Eskalasi Supervisor' : 'Priority Matrix, SLA & Escalation'}
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(isId ? COMPLAINT_SOP_CONTENT.classificationsId : COMPLAINT_SOP_CONTENT.classificationsEn).map(
                  (item) => (
                    <div
                      key={item.level}
                      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5"
                    >
                      <p className="font-extrabold text-[var(--app-primary-accent)]">
                        {item.level}
                      </p>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                        {item.criteria}
                      </p>
                      <p className="mt-2 border-t border-[var(--app-divider)] pt-2 text-[11px] font-bold text-[var(--app-text-primary)]">
                        SLA: {item.sla}
                      </p>
                    </div>
                  ),
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </InventoryModalShell>
  );
}
