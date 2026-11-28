import { REVIEW_API_ENDPOINTS } from '../constants/reviewData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapComplaintFromDb,
  mapComplaintToDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { sanitizeReviewText } from '../utils/sentimentFormatter';
import { addSharedNotification } from './transactionService';

export function getComplaints() {
  return Array.isArray(dbState.complaints) ? dbState.complaints : [];
}

export async function fetchComplaints() {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('complaints')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memuat daftar tiket komplain pelanggan dari database.',
        'Failed to load customer complaint tickets from database.',
      ),
    );
  }

  dbState.complaints = (data || []).map(mapComplaintFromDb);
  emitDataSync('complaints');
  return getComplaints();
}

function generateComplaintId(existing) {
  let maxNum = 2;
  for (const item of existing) {
    const m = /^CMP-(\d+)$/i.exec(String(item.id || ''));
    if (m) maxNum = Math.max(maxNum, Number.parseInt(m[1], 10));
  }
  return `CMP-${String(maxNum + 1).padStart(3, '0')}`;
}

export async function createComplaint(
  payload,
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const cleanSummary = sanitizeReviewText(payload.summary);
  if (!cleanSummary || cleanSummary.length < 5) {
    throw new Error('Ringkasan keluhan wajib diisi minimal 5 karakter.');
  }

  const current = getComplaints();
  const nowIso = getCurrentIsoNowWib();
  const draft = {
    id: generateComplaintId(current),
    reviewId: payload.reviewId || null,
    outletId: payload.outletId || dbState.activeOutletId || 'OUTLET-001',
    category: payload.category || 'kualitas_produk',
    priority: payload.priority || 'medium',
    assignedStaffId: payload.assignedStaffId || null,
    assignedStaffName: payload.assignedStaffName || null,
    status: payload.assignedStaffId ? 'in_progress' : 'new',
    summaryId: cleanSummary,
    summaryEn: cleanSummary,
    internalNotes: [
      {
        id: `NOTE-CMP-${Date.now()}`,
        at: nowIso,
        actor: actorName,
        text: payload.initialNote
          ? sanitizeReviewText(payload.initialNote)
          : `Tiket keluhan dibuat oleh ${actorName}.`,
      },
    ],
    resolvedAt: null,
  };

  const { data, error } = await client
    .from('complaints')
    .insert(mapComplaintToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan tiket komplain pelanggan ke database.',
        'Failed to create customer complaint ticket in database.',
      ),
    );
  }

  const created = mapComplaintFromDb(data);
  const nextList = [created, ...current];
  dbState.complaints = nextList;
  emitDataSync('complaints');

  addSharedNotification({
    id: `notif-cmp-${created.id}`,
    titleId: `Tiket Komplain Baru: ${created.id}`,
    titleEn: `New Complaint Ticket: ${created.id}`,
    descId: created.summaryId,
    descEn: created.summaryEn,
    timeId: 'Baru saja',
    timeEn: 'Just now',
    unread: true,
    type: created.priority === 'critical' || created.priority === 'high' ? 'warning' : 'info',
  });

  return {
    complaint: created,
    complaints: nextList,
    endpoint: REVIEW_API_ENDPOINTS.COMPLAINTS_CREATE,
  };
}

export async function assignComplaintStaff(
  complaintId,
  staffMember,
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const current = getComplaints();
  const target = current.find((c) => c.id === complaintId);
  if (!target) {
    throw new Error('Tiket komplain tidak ditemukan.');
  }

  const nowIso = getCurrentIsoNowWib();
  const noteEntry = {
    id: `NOTE-CMP-${Date.now()}`,
    at: nowIso,
    actor: actorName,
    text: staffMember
      ? `Ditugaskan ke ${staffMember.name} (${staffMember.position || staffMember.roleId}).`
      : 'Penugasan staf dilepas.',
  };

  const nextStatus = target.status === 'new' && staffMember ? 'in_progress' : target.status;
  const nextNotes = [noteEntry, ...(target.internalNotes || [])];

  const { data, error } = await client
    .from('complaints')
    .update({
      assigned_staff_id: staffMember?.id || null,
      assigned_staff_name: staffMember?.name || null,
      status: nextStatus,
      internal_notes: nextNotes,
    })
    .eq('id', complaintId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menugaskan PIC komplain di database.',
        'Failed to assign complaint PIC in database.',
      ),
    );
  }

  const updated = mapComplaintFromDb(data);
  const nextList = current.map((c) => (c.id === complaintId ? updated : c));
  dbState.complaints = nextList;
  emitDataSync('complaints');

  return {
    complaint: updated,
    complaints: nextList,
    endpoint: REVIEW_API_ENDPOINTS.COMPLAINTS_ASSIGN,
  };
}

export async function updateComplaintStatus(
  complaintId,
  nextStatus,
  noteText = '',
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const current = getComplaints();
  const target = current.find((c) => c.id === complaintId);
  if (!target) {
    throw new Error('Tiket komplain tidak ditemukan.');
  }

  const nowIso = getCurrentIsoNowWib();
  const cleanNote = sanitizeReviewText(noteText);
  const noteEntry = {
    id: `NOTE-CMP-${Date.now()}`,
    at: nowIso,
    actor: actorName,
    text: cleanNote
      ? `Status diubah ke "${nextStatus}": ${cleanNote}`
      : `Status komplain diubah menjadi "${nextStatus}".`,
  };

  const nextNotes = [noteEntry, ...(target.internalNotes || [])];
  const resolvedAt = nextStatus === 'resolved' ? nowIso : null;

  const { data, error } = await client
    .from('complaints')
    .update({
      status: nextStatus,
      resolved_at: resolvedAt,
      internal_notes: nextNotes,
    })
    .eq('id', complaintId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui status tiket komplain di database.',
        'Failed to update complaint ticket status in database.',
      ),
    );
  }

  const updated = mapComplaintFromDb(data);
  const nextList = current.map((c) => (c.id === complaintId ? updated : c));
  dbState.complaints = nextList;
  emitDataSync('complaints');

  return {
    complaint: updated,
    complaints: nextList,
    endpoint:
      nextStatus === 'resolved'
        ? REVIEW_API_ENDPOINTS.COMPLAINTS_RESOLVE
        : REVIEW_API_ENDPOINTS.COMPLAINTS_UPDATE,
  };
}

export async function addComplaintInternalNote(
  complaintId,
  noteText,
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const cleanNote = sanitizeReviewText(noteText);
  if (!cleanNote || cleanNote.length < 3) {
    throw new Error('Catatan tindak lanjut minimal 3 karakter.');
  }

  const current = getComplaints();
  const target = current.find((c) => c.id === complaintId);
  if (!target) {
    throw new Error('Tiket komplain tidak ditemukan.');
  }

  const nowIso = getCurrentIsoNowWib();
  const nextNotes = [
    {
      id: `NOTE-CMP-${Date.now()}`,
      at: nowIso,
      actor: actorName,
      text: cleanNote,
    },
    ...(target.internalNotes || []),
  ];

  const { data, error } = await client
    .from('complaints')
    .update({ internal_notes: nextNotes })
    .eq('id', complaintId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menambahkan catatan internal komplain di database.',
        'Failed to add internal complaint note in database.',
      ),
    );
  }

  const updated = mapComplaintFromDb(data);
  const nextList = current.map((c) => (c.id === complaintId ? updated : c));
  dbState.complaints = nextList;
  emitDataSync('complaints');

  return {
    complaint: updated,
    complaints: nextList,
    endpoint: REVIEW_API_ENDPOINTS.COMPLAINTS_UPDATE,
  };
}
