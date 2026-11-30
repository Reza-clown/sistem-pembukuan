const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const VALID_CATEGORIES = new Set([
  'pos_cashier',
  'bank_transfer',
  'inventory_recipe',
  'finance_reports',
  'account_access',
]);

const VALID_PRIORITIES = new Set(['normal', 'high', 'urgent']);

export function validateSupportTicketForm(form = {}, lang = 'ID') {
  const isId = lang === 'ID';
  const errors = {};

  if (!VALID_CATEGORIES.has(form.category)) {
    errors.category = isId
      ? 'Pilih kategori kendala yang sesuai.'
      : 'Select a valid issue category.';
  }

  if (!VALID_PRIORITIES.has(form.priority)) {
    errors.priority = isId
      ? 'Pilih tingkat prioritas tiket.'
      : 'Select a valid ticket priority.';
  }

  const subject = String(form.subject ?? '').trim();
  if (subject.length < 5 || subject.length > 120) {
    errors.subject = isId
      ? 'Judul kendala wajib diisi antara 5 hingga 120 karakter.'
      : 'Ticket subject must be between 5 and 120 characters.';
  }

  const description = String(form.description ?? '').trim();
  if (description.length < 15 || description.length > 1500) {
    errors.description = isId
      ? 'Kronologi atau detail kendala wajib diisi minimal 15 karakter (maksimal 1500).'
      : 'Issue details must be between 15 and 1500 characters.';
  }

  const reporterName = String(form.reporterName ?? '').trim();
  if (reporterName.length < 2) {
    errors.reporterName = isId
      ? 'Nama pelapor wajib diisi minimal 2 karakter.'
      : 'Reporter name must be at least 2 characters.';
  }

  const reporterEmail = String(form.reporterEmail ?? '').trim();
  if (!EMAIL_REGEX.test(reporterEmail)) {
    errors.reporterEmail = isId
      ? 'Masukkan alamat email aktif yang valid untuk menerima balasan admin.'
      : 'Enter a valid email address for admin follow-up.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateTicketReply(message, lang = 'ID') {
  const isId = lang === 'ID';
  const clean = String(message ?? '').trim();
  if (clean.length < 3 || clean.length > 1000) {
    return {
      isValid: false,
      error: isId
        ? 'Balasan minimal 3 karakter dan maksimal 1000 karakter.'
        : 'Reply must be between 3 and 1000 characters.',
    };
  }
  return { isValid: true, error: '' };
}

export function filterHelpGuides(
  guides = [],
  { query = '', moduleFilter = 'all', bookmarkedIds = [], onlyBookmarked = false, lang = 'ID' } = {},
) {
  const q = String(query ?? '').trim().toLowerCase();
  const bookmarkSet = new Set(bookmarkedIds);

  return guides.filter((guide) => {
    if (moduleFilter !== 'all' && guide.module !== moduleFilter) return false;
    if (onlyBookmarked && !bookmarkSet.has(guide.id)) return false;
    if (!q) return true;

    const title = (lang === 'ID' ? guide.titleId : guide.titleEn).toLowerCase();
    const summary = (lang === 'ID' ? guide.summaryId : guide.summaryEn).toLowerCase();
    const note = (lang === 'ID' ? guide.noteId : guide.noteEn).toLowerCase();
    const steps = (lang === 'ID' ? guide.stepsId : guide.stepsEn).join(' ').toLowerCase();

    return (
      title.includes(q) ||
      summary.includes(q) ||
      note.includes(q) ||
      steps.includes(q)
    );
  });
}

export function filterHelpFaqs(
  faqs = [],
  { query = '', moduleFilter = 'all', lang = 'ID' } = {},
) {
  const q = String(query ?? '').trim().toLowerCase();

  return faqs.filter((faq) => {
    if (moduleFilter !== 'all' && faq.module !== moduleFilter) return false;
    if (!q) return true;

    const question = (lang === 'ID' ? faq.questionId : faq.questionEn).toLowerCase();
    const answer = (lang === 'ID' ? faq.answerId : faq.answerEn).toLowerCase();
    return question.includes(q) || answer.includes(q);
  });
}

export function filterSupportTickets(
  tickets = [],
  { query = '', statusFilter = 'all' } = {},
) {
  const q = String(query ?? '').trim().toLowerCase();

  return tickets.filter((ticket) => {
    if (statusFilter !== 'all' && ticket.status !== statusFilter) return false;
    if (!q) return true;

    const haystack = [
      ticket.id,
      ticket.subject,
      ticket.description,
      ticket.referenceLabel,
      ticket.reporterName,
      ticket.category,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

export function formatDiagnosticPlainText(report, lang = 'ID') {
  if (!report || !Array.isArray(report.checks)) return '';
  const isId = lang === 'ID';
  const env = report.environment || {};
  const lines = [
    isId
      ? `Diagnostik Gerai Pumpkinut (${env.outletCode || 'CPU-01'}) - ${report.checkedAt || '-'}`
      : `Pumpkinut Outlet Diagnostics (${env.outletCode || 'CPU-01'}) - ${report.checkedAt || '-'}`,
    isId
      ? `Ringkasan: ${report.summary?.okCount || 0} Normal, ${report.summary?.warnCount || 0} Perhatian, ${report.summary?.errorCount || 0} Gangguan`
      : `Summary: ${report.summary?.okCount || 0} Healthy, ${report.summary?.warnCount || 0} Attention, ${report.summary?.errorCount || 0} Error`,
    '',
  ];

  for (const check of report.checks) {
    lines.push(`[${String(check.status || 'ok').toUpperCase()}] ${check.title}: ${check.detail}`);
  }

  lines.push('');
  lines.push(
    isId
      ? `Lingkungan Lokal: ${env.moduleCount || 0} modul (${env.storageKb || 0} KB), Tema ${env.darkMode ? 'Gelap' : 'Terang'}, Bahasa ${env.lang || 'ID'}`
      : `Local Environment: ${env.moduleCount || 0} modules (${env.storageKb || 0} KB), Theme ${env.darkMode ? 'Dark' : 'Light'}, Language ${env.lang || 'EN'}`,
  );
  return lines.join('\n');
}
