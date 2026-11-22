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
      className="rounded-2xl border border-[#FDE2CE] bg-[#FFF8F2] p-5 shadow-xs transition-colors dark:border-orange-500/30 dark:bg-[#1C1815]"
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFE7D6] text-[#C24615] dark:bg-orange-950/80 dark:text-orange-300"
        >
          <ShieldAlert className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h2
              id="complaint-sop-heading"
              className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
            >
              {copy.sopTitle}
            </h2>
            {openComplaintsCount > 0 && (
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-800 tabular-nums dark:bg-rose-950/70 dark:text-rose-300">
                {openComplaintsCount} {isId ? 'Aktif' : 'Open'}
              </span>
            )}
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {copy.sopDesc}
          </p>

          <ol className="mt-3 space-y-2">
            {steps.map((step, index) => (
              <li key={index} className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#FFE3D0] text-[10px] font-extrabold text-[#C24615] dark:bg-orange-950 dark:text-orange-300">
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
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#C24615] transition-colors hover:text-[#D9531E] hover:underline focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-orange-300"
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('tickets')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                tab === 'tickets'
                  ? 'bg-[#C24615] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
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
                  ? 'bg-[#C24615] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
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
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#F3C5A8] bg-[#FFF8F2] px-3 text-xs font-bold text-[#C24615] hover:bg-[#FFEFE5] dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-300"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Tiket Komplain Baru' : 'New Complaint Ticket'}</span>
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-200"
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
                className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/40 p-4 dark:border-orange-500/30 dark:bg-orange-950/20"
              >
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                  {isId ? 'Buat Tiket Komplain Baru' : 'Create Complaint Ticket'}
                </h4>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="cmp-category"
                      className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
                    >
                      {isId ? 'Kategori Keluhan' : 'Category'}
                    </label>
                    <select
                      id="cmp-category"
                      value={newForm.category}
                      onChange={(e) => setNewForm((p) => ({ ...p, category: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                      className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
                    >
                      {isId ? 'Prioritas' : 'Priority'}
                    </label>
                    <select
                      id="cmp-priority"
                      value={newForm.priority}
                      onChange={(e) => setNewForm((p) => ({ ...p, priority: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                      className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
                    >
                      {isId ? 'Tugaskan ke Staf' : 'Assign Staff'}
                    </label>
                    <select
                      id="cmp-assignee"
                      value={newForm.assignedStaffId}
                      onChange={(e) => setNewForm((p) => ({ ...p, assignedStaffId: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                    className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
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
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewForm(false)}
                    className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 text-xs font-bold text-white hover:bg-[#D9531E]"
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
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/40"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
                            {cmp.id}
                          </span>
                          {cmp.reviewId && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300">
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
                        <p className="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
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
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isId ? 'Tandai Selesai' : 'Resolve'}</span>
                        </button>
                      )}
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100">
                      {isId ? cmp.summaryId : cmp.summaryEn}
                    </p>

                    {canManage && (
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`assign-${cmp.id}`}
                            className="mb-1 block text-[10px] font-bold text-slate-500 dark:text-slate-400"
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
                            className="h-9 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
                            className="mb-1 block text-[10px] font-bold text-slate-500 dark:text-slate-400"
                          >
                            {isId ? 'Status Penanganan' : 'Ticket Status'}
                          </label>
                          <select
                            id={`status-${cmp.id}`}
                            value={cmp.status}
                            onChange={(e) => onUpdateStatus(cmp.id, e.target.value, '')}
                            className="h-9 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
                      <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300">
                        {cmp.internalNotes.slice(0, 3).map((note) => (
                          <li key={note.id}>
                            <strong className="text-slate-800 dark:text-slate-100">
                              {note.actor}:
                            </strong>{' '}
                            {note.text}{' '}
                            <span className="text-[10px] text-slate-400 tabular-nums">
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
                          className="h-9 flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddInternalNote(cmp.id)}
                          className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
              <h4 className="font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                {isId ? 'Alur Penanganan 6 Langkah & Kebijakan Gerai' : '6-Step Handling Flow & Outlet Policy'}
              </h4>
              <ol className="mt-3 space-y-2 text-slate-700 dark:text-slate-200">
                {(isId ? COMPLAINT_SOP_CONTENT.quickStepsId : COMPLAINT_SOP_CONTENT.quickStepsEn).map(
                  (step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFE3D0] text-[11px] font-extrabold text-[#C24615] dark:bg-orange-950 dark:text-orange-300">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ),
                )}
              </ol>
            </div>

            <div>
              <h4 className="mb-2 font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                {isId ? 'Klasifikasi Prioritas, SLA & Eskalasi Supervisor' : 'Priority Matrix, SLA & Escalation'}
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(isId ? COMPLAINT_SOP_CONTENT.classificationsId : COMPLAINT_SOP_CONTENT.classificationsEn).map(
                  (item) => (
                    <div
                      key={item.level}
                      className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/40"
                    >
                      <p className="font-extrabold text-[#C24615] dark:text-orange-300">
                        {item.level}
                      </p>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.criteria}
                      </p>
                      <p className="mt-2 border-t border-slate-200/70 pt-2 text-[11px] font-bold text-slate-800 dark:border-slate-800 dark:text-slate-100">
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
