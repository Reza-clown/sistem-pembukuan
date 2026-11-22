import { getWibDateKey } from './transactionValidation';
import { toRupiahInt } from './paymentCalculator';

export const RECONCILIATION_STATUSES = [
  'matched',
  'partially_matched',
  'unmatched',
  'duplicate',
  'requires_review',
];

const DAY_MS = 24 * 60 * 60 * 1000;

function normalizeRef(value) {
  return String(value ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function extractRefTokens(...values) {
  const tokens = new Set();
  for (const value of values) {
    const raw = String(value ?? '');
    if (!raw) continue;
    for (const part of raw.split(/[\s|,;/]+/)) {
      const token = normalizeRef(part);
      if (token.length >= 6) tokens.add(token);
    }
    const whole = normalizeRef(raw);
    if (whole.length >= 6 && whole.length <= 40) tokens.add(whole);
  }
  return tokens;
}

function hasReferenceOverlap(mutationTokens, candidateRefs) {
  for (const ref of candidateRefs) {
    const normalized = normalizeRef(ref);
    if (normalized.length < 6) continue;
    for (const token of mutationTokens) {
      if (token === normalized || token.includes(normalized)) return true;
    }
  }
  return false;
}

/**
 * Builds comparable "internal" records for one bank account: settlements
 * credited to it, plus POS ledger transactions booked to its POS account id.
 */
export function buildInternalCandidates(account, settlements = [], transactions = []) {
  const posIds = new Set(account?.posAccountIds || []);
  const fromSettlements = settlements
    .filter(
      (s) =>
        s.destinationAccountId === account?.id &&
        ['success', 'processing', 'unknown'].includes(s.status),
    )
    .map((s) => ({
      key: `settlement:${s.id}`,
      type: 'settlement',
      id: s.id,
      direction: 'credit',
      amount: toRupiahInt(s.netAmount),
      at: s.executedAt || s.scheduledAt,
      refs: [s.id, s.providerReference].filter(Boolean),
      providerReference: s.providerReference || null,
      label: s.sourceAccountName || s.id,
    }));

  const fromTransactions = transactions
    .filter(
      (t) =>
        t.status !== 'cancelled' &&
        t.paymentMethod === 'non_cash' &&
        posIds.has(t.paymentAccountId),
    )
    .map((t) => ({
      key: `transaction:${t.id}`,
      type: 'transaction',
      id: t.id,
      direction: t.type === 'expense' ? 'debit' : 'credit',
      amount: toRupiahInt(t.amount),
      at: t.transactionDate || t.createdAt,
      refs: [t.id, t.receiptNumber, t.paymentReference].filter(Boolean),
      providerReference: t.paymentReference || null,
      label: t.description || t.id,
    }));

  return [...fromSettlements, ...fromTransactions];
}

/**
 * Transparent matching. A match needs a shared reference; amount and date
 * alone only produce a suggestion that an auditor has to confirm.
 * Results already verified by a person are kept untouched.
 */
export function matchBankMutations({
  account,
  mutations = [],
  settlements = [],
  transactions = [],
  existingResults = [],
  nowIso,
}) {
  const verifiedByMutation = new Map(
    existingResults
      .filter((r) => r.verifiedBy)
      .map((r) => [r.mutationId, r]),
  );
  const usedCandidates = new Set(
    [...verifiedByMutation.values()]
      .map((r) => r.candidateKey)
      .filter(Boolean),
  );
  const candidates = buildInternalCandidates(account, settlements, transactions);
  const seenSignatures = new Map();
  const ordered = [...mutations]
    .filter((m) => m.accountId === account?.id)
    .sort((a, b) => new Date(a.postedAt) - new Date(b.postedAt));

  const results = [];
  for (const mutation of ordered) {
    const kept = verifiedByMutation.get(mutation.id);
    if (kept) {
      results.push(kept);
      continue;
    }

    const bankAmount = toRupiahInt(mutation.amount);
    const base = {
      id: `REC-${mutation.id}`,
      mutationId: mutation.id,
      accountId: mutation.accountId,
      direction: mutation.direction,
      bankAmount,
      bankReference: mutation.reference || null,
      postedAt: mutation.postedAt,
      candidateKey: null,
      candidateType: null,
      candidateId: null,
      internalTransactionId: null,
      settlementId: null,
      providerReference: null,
      internalAmount: null,
      difference: null,
      candidateCount: 0,
      suggestedKeys: [],
      verifiedBy: null,
      verifiedAt: null,
      note: '',
      updatedAt: nowIso,
    };

    const signature = [
      mutation.direction,
      bankAmount,
      normalizeRef(mutation.reference),
      getWibDateKey(mutation.postedAt),
    ].join('|');
    if (normalizeRef(mutation.reference) && seenSignatures.has(signature)) {
      results.push({
        ...base,
        status: 'duplicate',
        rule: 'duplicate_signature',
        note: `Sama dengan ${seenSignatures.get(signature)} (arah, nominal, referensi, tanggal).`,
      });
      continue;
    }
    seenSignatures.set(signature, mutation.id);

    const tokens = extractRefTokens(mutation.reference, mutation.description);
    const pool = candidates.filter(
      (c) => c.direction === mutation.direction && !usedCandidates.has(c.key),
    );
    const byReference = pool.filter((c) => hasReferenceOverlap(tokens, c.refs));

    const attach = (candidate) => ({
      candidateKey: candidate.key,
      candidateType: candidate.type,
      candidateId: candidate.id,
      internalTransactionId: candidate.type === 'transaction' ? candidate.id : null,
      settlementId: candidate.type === 'settlement' ? candidate.id : null,
      providerReference: candidate.providerReference,
      internalAmount: candidate.amount,
      difference: bankAmount - candidate.amount,
    });

    if (byReference.length > 0) {
      const exact = byReference.find((c) => c.amount === bankAmount) || byReference[0];
      usedCandidates.add(exact.key);
      const linked = attach(exact);
      results.push({
        ...base,
        ...linked,
        candidateCount: byReference.length,
        status: linked.difference === 0 ? 'matched' : 'partially_matched',
        rule: linked.difference === 0 ? 'reference_and_amount' : 'reference_amount_differs',
      });
      continue;
    }

    const postedMs = new Date(mutation.postedAt).getTime();
    const byAmountDate = pool.filter(
      (c) =>
        c.amount === bankAmount &&
        Math.abs(new Date(c.at).getTime() - postedMs) <= 2 * DAY_MS,
    );
    if (byAmountDate.length > 0) {
      results.push({
        ...base,
        status: 'requires_review',
        rule: byAmountDate.length === 1 ? 'amount_date_single' : 'amount_date_multiple',
        candidateCount: byAmountDate.length,
        suggestedKeys: byAmountDate.map((c) => c.key),
        internalAmount: byAmountDate.length === 1 ? byAmountDate[0].amount : null,
      });
      continue;
    }

    results.push({ ...base, status: 'unmatched', rule: 'no_candidate' });
  }

  return { results, candidates };
}

export function summarizeReconciliation(results = []) {
  const counts = Object.fromEntries(RECONCILIATION_STATUSES.map((s) => [s, 0]));
  let totalDifference = 0;
  let unmatchedAmount = 0;
  for (const r of results) {
    counts[r.status] = (counts[r.status] || 0) + 1;
    if (r.status === 'matched' || r.status === 'partially_matched') {
      totalDifference += toRupiahInt(r.difference);
    }
    if (r.status === 'unmatched' || r.status === 'requires_review') {
      unmatchedAmount += toRupiahInt(r.bankAmount);
    }
  }
  return { counts, total: results.length, totalDifference, unmatchedAmount };
}

function splitCsvLine(line, delimiter) {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseRupiahAmount(raw) {
  let text = String(raw ?? '').trim();
  if (!text) return null;
  const negative = /^-|^\(.*\)$|DB$|D$/i.test(text.replace(/\s/g, ''));
  text = text.replace(/[()]/g, '').replace(/rp/gi, '').replace(/\s/g, '');
  text = text.replace(/(CR|DB|K|D)$/i, '');
  text = text.replace(/[.,]\d{2}$/, '');
  const digits = text.replace(/\D/g, '');
  if (!digits) return null;
  const value = Number.parseInt(digits, 10);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}

function parseStatementDate(raw) {
  const text = String(raw ?? '').trim();
  let match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(text);
  if (match) {
    const [, y, m, d, hh = '00', mm = '00'] = match;
    return `${y}-${m}-${d}T${hh}:${mm}:00+07:00`;
  }
  match = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{2}):(\d{2}))?/.exec(text);
  if (match) {
    const [, d, m, y, hh = '00', mm = '00'] = match;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${hh}:${mm}:00+07:00`;
  }
  return null;
}

const HEADER_ALIASES = {
  date: ['tanggal', 'date', 'tgl', 'posting date', 'tanggal transaksi'],
  description: ['keterangan', 'description', 'deskripsi', 'uraian', 'remark'],
  reference: ['referensi', 'reference', 'ref', 'no referensi', 'nomor referensi'],
  debit: ['debit', 'mutasi debit', 'db'],
  credit: ['kredit', 'credit', 'mutasi kredit', 'cr'],
  amount: ['nominal', 'amount', 'jumlah', 'mutasi'],
};

/**
 * Parses a bank statement CSV. Supported headers (case-insensitive):
 * Tanggal, Keterangan, Referensi, and either Debit/Kredit or a signed Nominal.
 */
export function parseStatementCsv(text) {
  const lines = String(text ?? '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { rows: [], errors: ['File kosong atau hanya berisi header.'] };
  }
  const delimiter =
    (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
  const headers = splitCsvLine(lines[0], delimiter).map((h) => h.toLowerCase().trim());
  const indexOf = (key) => headers.findIndex((h) => HEADER_ALIASES[key].includes(h));
  const idx = {
    date: indexOf('date'),
    description: indexOf('description'),
    reference: indexOf('reference'),
    debit: indexOf('debit'),
    credit: indexOf('credit'),
    amount: indexOf('amount'),
  };

  const errors = [];
  if (idx.date < 0) errors.push('Kolom Tanggal tidak ditemukan.');
  if (idx.amount < 0 && idx.debit < 0 && idx.credit < 0) {
    errors.push('Kolom Nominal atau Debit/Kredit tidak ditemukan.');
  }
  if (errors.length) return { rows: [], errors };

  const rows = [];
  lines.slice(1).forEach((line, i) => {
    const cells = splitCsvLine(line, delimiter);
    const lineNo = i + 2;
    const postedAt = parseStatementDate(cells[idx.date]);
    if (!postedAt) {
      errors.push(`Baris ${lineNo}: format tanggal tidak dikenali.`);
      return;
    }
    let signed = null;
    if (idx.amount >= 0 && cells[idx.amount]) {
      signed = parseRupiahAmount(cells[idx.amount]);
    } else {
      const debit = idx.debit >= 0 ? parseRupiahAmount(cells[idx.debit]) : null;
      const credit = idx.credit >= 0 ? parseRupiahAmount(cells[idx.credit]) : null;
      if (credit) signed = Math.abs(credit);
      else if (debit) signed = -Math.abs(debit);
    }
    if (!signed) {
      errors.push(`Baris ${lineNo}: nominal kosong atau tidak valid.`);
      return;
    }
    rows.push({
      lineNo,
      postedAt,
      description: String(cells[idx.description] ?? '').slice(0, 160),
      reference: String(cells[idx.reference] ?? '').slice(0, 60),
      direction: signed < 0 ? 'debit' : 'credit',
      amount: Math.abs(signed),
    });
  });
  return { rows, errors };
}
