import {
  INITIAL_COMPLAINTS,
  REVIEW_API_ENDPOINTS,
} from '../constants/reviewData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { sanitizeReviewText } from '../utils/sentimentFormatter';
import { addSharedNotification } from './transactionService';

const COMPLAINTS_STORAGE_KEY = 'pumpkinut_complaints_v1';
const COMPLAINTS_SEED_KEY = 'pumpkinut_complaints_seed_v1';

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors.
  }
}

export function getComplaints() {
  const stored = readJsonStorage(COMPLAINTS_STORAGE_KEY, null);
  let seedVer = null;
  try {
    seedVer = window.localStorage.getItem(COMPLAINTS_SEED_KEY);
  } catch {
    seedVer = null;
  }

  if (!Array.isArray(stored) || stored.length === 0 || seedVer !== 'v1') {
    writeJsonStorage(COMPLAINTS_STORAGE_KEY, INITIAL_COMPLAINTS);
    try {
      window.localStorage.setItem(COMPLAINTS_SEED_KEY, 'v1');
    } catch {
      // Ignore storage error.
    }
    return INITIAL_COMPLAINTS;
  }

  return stored;
}

function saveComplaints(nextList) {
  writeJsonStorage(COMPLAINTS_STORAGE_KEY, nextList);
  return nextList;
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
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const cleanSummary = sanitizeReviewText(payload.summary);
  if (!cleanSummary || cleanSummary.length < 5) {
    throw new Error('Ringkasan keluhan wajib diisi minimal 5 karakter.');
  }

  const current = getComplaints();
  const nowIso = getCurrentIsoNowWib();
  const created = {
    id: generateComplaintId(current),
    reviewId: payload.reviewId || null,
    outletId: payload.outletId || 'OUTLET-001',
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
    createdAt: nowIso,
    resolvedAt: null,
  };

  const nextList = [created, ...current];
  saveComplaints(nextList);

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
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 140));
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

  const updated = {
    ...target,
    assignedStaffId: staffMember?.id || null,
    assignedStaffName: staffMember?.name || null,
    status: target.status === 'new' && staffMember ? 'in_progress' : target.status,
    internalNotes: [noteEntry, ...(target.internalNotes || [])],
  };

  const nextList = current.map((c) => (c.id === complaintId ? updated : c));
  saveComplaints(nextList);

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
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 140));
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

  const updated = {
    ...target,
    status: nextStatus,
    resolvedAt: nextStatus === 'resolved' ? nowIso : null,
    internalNotes: [noteEntry, ...(target.internalNotes || [])],
  };

  const nextList = current.map((c) => (c.id === complaintId ? updated : c));
  saveComplaints(nextList);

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
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 120));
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
  const updated = {
    ...target,
    internalNotes: [
      {
        id: `NOTE-CMP-${Date.now()}`,
        at: nowIso,
        actor: actorName,
        text: cleanNote,
      },
      ...(target.internalNotes || []),
    ],
  };

  const nextList = current.map((c) => (c.id === complaintId ? updated : c));
  saveComplaints(nextList);

  return {
    complaint: updated,
    complaints: nextList,
    endpoint: REVIEW_API_ENDPOINTS.COMPLAINTS_UPDATE,
  };
}
