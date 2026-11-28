import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import SingleOutletBadge from '../components/layout/SingleOutletBadge';
import ReviewSummaryCards from '../components/reviews/ReviewSummaryCards';
import ReviewChannelTabs from '../components/reviews/ReviewChannelTabs';
import ReviewFilterBar from '../components/reviews/ReviewFilterBar';
import ReviewTable from '../components/reviews/ReviewTable';
import ReviewDetailDrawer from '../components/reviews/ReviewDetailDrawer';
import ReviewResponseModal from '../components/reviews/ReviewResponseModal';
import WebhookStatusCard from '../components/reviews/WebhookStatusCard';
import IntegrationModal from '../components/reviews/IntegrationModal';
import WebhookLogViewer from '../components/reviews/WebhookLogViewer';
import TopReviewedProducts from '../components/reviews/TopReviewedProducts';
import ComplaintManagementModal, {
  ComplaintSopCard,
} from '../components/reviews/ComplaintPanel';
import ReviewExportModal from '../components/reviews/ReviewExportModal';
import { DASHBOARD_COPY } from '../constants/dashboardData';
import { REVIEW_COPY } from '../constants/reviewData';
import { getProducts, PRODUCTS_UPDATED_EVENT } from '../services/productService';
import { getStaffMembers, getOutlets } from '../services/staffService';
import { getStaffEffectivePermissions } from '../services/permissionService';
import {
  getRecentTransactions,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '../services/transactionService';
import {
  createManualReview,
  exportReviewsReport,
  fetchReviews,
  getReviews,
  importReviewsFromCsv,
  saveReviewResponse,
  updateReviewAction,
} from '../services/reviewService';
import {
  analyzeAllUnanalyzedReviews,
  analyzeReviewById,
} from '../services/sentimentService';
import {
  createReviewIntegration,
  getReviewIntegrations,
  toggleReviewIntegration,
} from '../services/reviewIntegrationService';
import {
  getWebhookLogs,
  ingestSimulatedWebhookEvent,
  runWebhookHealthCheck,
} from '../services/webhookService';
import {
  addComplaintInternalNote,
  assignComplaintStaff,
  createComplaint,
  getComplaints,
  updateComplaintStatus,
} from '../services/complaintService';
import {
  calculateProductSatisfactionHighlights,
  calculateReviewKpis,
  filterReviews,
  getReviewPeriodOptions,
  resolvePeriodDateBounds,
  isReviewInDateBounds,
  sortReviews,
} from '../utils/reviewFilters';
import { getTodayWibKey } from '../utils/dateFormatter';
import { useAuth } from '../context/authStore';
import { getActiveActorName } from '../utils/userIdentity';

function ReviewsPageSkeleton({ label }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-36 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5"
          >
            <div className="h-3 w-28 rounded bg-[var(--app-surface-secondary)]" />
            <div className="mt-4 h-7 w-32 rounded bg-[var(--app-surface-secondary)]" />
            <div className="mt-3 h-3.5 w-36 rounded bg-[var(--app-surface-secondary)]" />
          </div>
        ))}
      </div>

      <div className="h-12 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3" />
      <div className="h-24 animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-[520px] animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 lg:col-span-8" />
        <div className="space-y-5 lg:col-span-4">
          <div className="h-[240px] animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5" />
          <div className="h-[200px] animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5" />
          <div className="h-[190px] animate-pulse rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5" />
        </div>
      </div>
    </div>
  );
}

function FooterInfoDialog({ title, body, closeLabel, onClose }) {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reviews-footer-info-title"
    >
      <div
        className="fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3">
          <h3
            id="reviews-footer-info-title"
            className="text-base font-extrabold text-[var(--app-text-primary)]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-[var(--app-text-secondary)]">
          {body}
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function UlasanKepuasanPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const isId = lang === 'ID';
  const shellCopy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const copy = REVIEW_COPY[lang] || REVIEW_COPY.ID;

  const [uiState, setUiState] = useState('ready');
  const [topbarSearch, setTopbarSearch] = useState('');
  const [notifications, setNotifications] = useState(() =>
    getSharedNotifications(),
  );
  const [referenceDate] = useState(() => new Date());

  const { session, userIdentity, permissions: authPermissions } = useAuth();
  // Core data & context
  const [outlets] = useState(() => getOutlets());
  const activeOutletId = session?.outletId || outlets[0]?.id || 'OUTLET-001';
  const [staffList] = useState(() => getStaffMembers());
  const [products, setProducts] = useState(() => getProducts());
  const [transactions] = useState(() => getRecentTransactions());

  const [reviews, setReviews] = useState(() => getReviews());
  const [integrations, setIntegrations] = useState(() =>
    getReviewIntegrations(),
  );
  const [webhookLogs, setWebhookLogs] = useState(() => getWebhookLogs());
  const [complaints, setComplaints] = useState(() => getComplaints());

  // Tabs, filters, sort & pagination
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [period, setPeriod] = useState('month');
  const [customStartDate, setCustomStartDate] = useState(() => getTodayWibKey());
  const [customEndDate, setCustomEndDate] = useState(() => getTodayWibKey());
  const [channelFilter, setChannelFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [sentimentFilter, setSentimentFilter] = useState('all');
  const [responseStatusFilter, setResponseStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(7);

  // Modals, drawers & feedback
  const [detailReviewId, setDetailReviewId] = useState(null);
  const [replyReview, setReplyReview] = useState(null);
  const [integrationModalTab, setIntegrationModalTab] = useState(null);
  const [webhookLogOpen, setWebhookLogOpen] = useState(false);
  const [complaintModalState, setComplaintModalState] = useState(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [footerInfoTopic, setFooterInfoTopic] = useState(null);
  const [isAnalyzingBatch, setIsAnalyzingBatch] = useState(false);
  const [toastState, setToastState] = useState(null);

  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, variant = 'success') => {
    setToastState({ message, variant });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, 4800);
  }, []);

  useEffect(() => {
    const syncProducts = (event) => {
      setProducts(Array.isArray(event?.detail) ? event.detail : getProducts());
    };
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
    return () => {
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const topbarMenus = useMemo(
    () =>
      products.map((p) => ({
        id: p.id,
        name: p.name,
        sku: `#${p.sku}`,
        price: p.sellingPrice,
        iconKey: p.iconKey,
        rawProduct: p,
      })),
    [products],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const actorStaff = useMemo(
    () =>
      staffList.find(
        (m) =>
          (session?.userId && m.id === session.userId) ||
          (session?.authUserId && m.authUserId === session.authUserId) ||
          (session?.email && m.email?.toLowerCase() === session.email.toLowerCase()),
      ) ||
      staffList.find((m) => m.role === 'owner') ||
      staffList[0],
    [staffList, session],
  );
  const actorName = userIdentity?.name || actorStaff?.name || getActiveActorName();
  const actorPermissions = useMemo(
    () => authPermissions || getStaffEffectivePermissions(actorStaff),
    [authPermissions, actorStaff],
  );
  const canExport = Boolean(actorPermissions.export);
  const canUpdate = Boolean(actorPermissions.update);
  const canArchive = Boolean(actorPermissions.archive);
  const canManageIntegrations = Boolean(
    actorPermissions.create || actorPermissions.staff_management,
  );

  const outletsMap = useMemo(
    () => Object.fromEntries(outlets.map((o) => [o.id, o])),
    [outlets],
  );
  const activeOutlet = outletsMap[activeOutletId] || outlets[0];

  const isEmptySimulation = uiState === 'empty';
  const effectiveReviews = useMemo(
    () => (isEmptySimulation ? [] : reviews),
    [isEmptySimulation, reviews],
  );
  const effectiveIntegrations = useMemo(
    () => (isEmptySimulation ? [] : integrations),
    [isEmptySimulation, integrations],
  );
  const effectiveComplaints = useMemo(
    () => (isEmptySimulation ? [] : complaints),
    [isEmptySimulation, complaints],
  );

  const periodOptions = useMemo(
    () => getReviewPeriodOptions(lang, referenceDate),
    [lang, referenceDate],
  );
  const activePeriodMeta = useMemo(
    () => periodOptions.find((p) => p.id === period) || periodOptions[0],
    [periodOptions, period],
  );

  const kpis = useMemo(
    () =>
      calculateReviewKpis(
        effectiveReviews,
        period,
        customStartDate,
        customEndDate,
        effectiveIntegrations,
        referenceDate,
      ),
    [
      effectiveReviews,
      period,
      customStartDate,
      customEndDate,
      effectiveIntegrations,
      referenceDate,
    ],
  );

  // Channel tab counts match active period + active non-archived reviews
  const tabCounts = useMemo(() => {
    const { startKey, endKey } = resolvePeriodDateBounds(
      period,
      customStartDate,
      customEndDate,
      referenceDate,
    );
    const scoped = effectiveReviews.filter(
      (r) =>
        !r.isArchived &&
        r.outletId === activeOutletId &&
        isReviewInDateBounds(r, startKey, endKey),
    );
    return {
      all: scoped.length,
      google_maps: scoped.filter((r) => r.platform === 'google_maps').length,
      gofood: scoped.filter((r) => r.platform === 'gofood').length,
      grabfood: scoped.filter((r) => r.platform === 'grabfood').length,
      shopeefood: scoped.filter((r) => r.platform === 'shopeefood').length,
      manual_import: scoped.filter((r) => r.platform === 'manual_import').length,
    };
  }, [
    effectiveReviews,
    period,
    customStartDate,
    customEndDate,
    referenceDate,
    activeOutletId,
  ]);

  const filteredReviews = useMemo(
    () =>
      filterReviews(
        effectiveReviews.filter((r) => r.outletId === activeOutletId),
        {
          activeTab,
          channelFilter,
          ratingFilter,
          sentimentFilter,
          responseStatusFilter,
          period,
          customStartDate,
          customEndDate,
          searchQuery: debouncedSearch,
        },
        outletsMap,
        referenceDate,
      ),
    [
      effectiveReviews,
      activeOutletId,
      activeTab,
      channelFilter,
      ratingFilter,
      sentimentFilter,
      responseStatusFilter,
      period,
      customStartDate,
      customEndDate,
      debouncedSearch,
      outletsMap,
      referenceDate,
    ],
  );

  const sortedReviews = useMemo(
    () => sortReviews(filteredReviews, sortBy),
    [filteredReviews, sortBy],
  );

  const totalPages = Math.max(1, Math.ceil(sortedReviews.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedReviews = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedReviews.slice(start, start + pageSize);
  }, [sortedReviews, safePage, pageSize]);

  const productHighlights = useMemo(() => {
    const { startKey, endKey } = resolvePeriodDateBounds(
      period,
      customStartDate,
      customEndDate,
      referenceDate,
    );
    const periodScoped = effectiveReviews.filter((r) =>
      isReviewInDateBounds(r, startKey, endKey),
    );
    return calculateProductSatisfactionHighlights(periodScoped, products);
  }, [effectiveReviews, period, customStartDate, customEndDate, referenceDate, products]);

  const openComplaintsCount = useMemo(
    () => effectiveComplaints.filter((c) => c.status !== 'resolved').length,
    [effectiveComplaints],
  );

  const detailReview = useMemo(
    () => reviews.find((r) => r.id === detailReviewId) || null,
    [reviews, detailReviewId],
  );

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      activeTab !== 'all' ||
      period !== 'month' ||
      channelFilter !== 'all' ||
      ratingFilter !== 'all' ||
      sentimentFilter !== 'all' ||
      responseStatusFilter !== 'all' ||
      sortBy !== 'newest',
  );

  const handleResetFilters = () => {
    setActiveTab('all');
    setSearchQuery('');
    setDebouncedSearch('');
    setPeriod('month');
    setCustomStartDate(getTodayWibKey());
    setCustomEndDate(getTodayWibKey());
    setChannelFilter('all');
    setRatingFilter('all');
    setSentimentFilter('all');
    setResponseStatusFilter('all');
    setSortBy('newest');
    setPage(1);
  };

  const reloadReviewsData = useCallback(async () => {
    setUiState('loading');
    try {
      const res = await fetchReviews({ period, outletId: activeOutletId });
      setReviews(res.reviews);
      setIntegrations(getReviewIntegrations());
      setWebhookLogs(getWebhookLogs());
      setComplaints(getComplaints());
      setNotifications(getSharedNotifications());
      setUiState('ready');
    } catch {
      setUiState('error');
    }
  }, [period, activeOutletId]);

  const handleBatchAnalyze = async () => {
    if (isAnalyzingBatch) return;
    setIsAnalyzingBatch(true);
    try {
      const res = await analyzeAllUnanalyzedReviews(actorStaff?.name);
      setReviews(res.reviews);
      showToast(
        isId
          ? `Analisis Demo selesai untuk ${res.updatedCount} ulasan.`
          : `Demo analysis completed for ${res.updatedCount} reviews.`,
      );
    } finally {
      setIsAnalyzingBatch(false);
    }
  };

  const handleAnalyzeSingle = async (reviewId) => {
    const res = await analyzeReviewById(reviewId, actorStaff?.name);
    setReviews(res.reviews);
    showToast(
      isId
        ? 'Analisis sentimen demo diperbarui.'
        : 'Demo sentiment analysis updated.',
    );
  };

  const handleSaveResponse = async (reviewId, { content, mode }) => {
    const res = await saveReviewResponse(reviewId, {
      content,
      mode,
      actorName: actorStaff?.name,
      integrations,
    });
    setReviews(res.reviews);
    showToast(
      mode === 'draft'
        ? isId
          ? 'Draft respons berhasil disimpan.'
          : 'Response draft saved.'
        : mode === 'send_api'
          ? isId
            ? 'Respons berhasil dikirim ke platform.'
            : 'Response sent to platform.'
          : isId
            ? 'Respons ditandai sudah diposting manual.'
            : 'Reply marked as posted manually.',
    );
  };

  const handleReviewAction = async (reviewId, actionType, payload = {}) => {
    try {
      const res = await updateReviewAction(
        reviewId,
        actionType,
        payload,
        actorStaff?.name,
      );
      setReviews(res.reviews);
      showToast(
        actionType === 'resolve'
          ? isId
            ? `Ulasan ${reviewId} ditandai selesai.`
            : `Review ${reviewId} marked resolved.`
          : actionType === 'link_transaction'
            ? isId
              ? 'Tautan transaksi diperbarui.'
              : 'Transaction link updated.'
            : actionType === 'archive'
              ? isId
                ? `Ulasan ${reviewId} diarsipkan.`
                : `Review ${reviewId} archived.`
              : isId
                ? `Status ulasan ${reviewId} diperbarui.`
                : `Review ${reviewId} updated.`,
      );
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui ulasan.', 'error');
    }
  };

  const handleRunHealthCheck = async () => {
    const res = await runWebhookHealthCheck();
    setIntegrations(res.integrations);
    setWebhookLogs(res.logs);
    showToast(
      isId
        ? `Sinkronisasi simulasi selesai (${res.processedCount} kanal diuji).`
        : `Simulated sync completed (${res.processedCount} channels tested).`,
    );
    return res;
  };

  const handleToggleIntegration = async (integrationId) => {
    const res = await toggleReviewIntegration(integrationId);
    setIntegrations(res.integrations);
    showToast(
      isId
        ? `Status ${res.integration.name} diperbarui.`
        : `Updated ${res.integration.name} status.`,
    );
  };

  const handleCreateIntegration = async (payload) => {
    const res = await createReviewIntegration(payload);
    setIntegrations(res.integrations);
    if (uiState === 'empty') setUiState('ready');
    showToast(
      isId
        ? `Integrasi "${res.integration.name}" berhasil ditambahkan.`
        : `Integration "${res.integration.name}" added.`,
    );
  };

  const handleCreateManualReview = async (payload) => {
    const res = await createManualReview(payload, actorStaff?.name);
    setReviews(res.reviews);
    setNotifications(getSharedNotifications());
    if (uiState === 'empty') setUiState('ready');
    showToast(
      isId
        ? `Ulasan manual ${res.review.id} berhasil disimpan.`
        : `Manual review ${res.review.id} saved.`,
    );
  };

  const handleImportCsv = async (csvText, defaultPlatform) => {
    const res = await importReviewsFromCsv(
      csvText,
      defaultPlatform,
      actorStaff?.name,
    );
    setReviews(res.reviews);
    if (res.importedCount > 0 && uiState === 'empty') setUiState('ready');
    showToast(
      isId
        ? `Impor selesai: ${res.importedCount} ulasan baru ditambahkan.`
        : `Import finished: ${res.importedCount} new reviews added.`,
    );
    return res;
  };

  const handleSimulateWebhookEvent = async (payload) => {
    const res = await ingestSimulatedWebhookEvent(payload, actorStaff?.name);
    setReviews(res.reviews);
    setWebhookLogs(res.logs);
    if (res.integrations) setIntegrations(res.integrations);
    setNotifications(getSharedNotifications());
    if (res.outcome === 'processed' && uiState === 'empty') setUiState('ready');
    return res;
  };

  const handleCreateComplaint = async (payload) => {
    const res = await createComplaint(payload, actorStaff?.name);
    setComplaints(res.complaints);
    setNotifications(getSharedNotifications());
    showToast(
      isId
        ? `Tiket komplain ${res.complaint.id} berhasil dibuat.`
        : `Complaint ticket ${res.complaint.id} created.`,
    );
  };

  const handleAssignComplaint = async (complaintId, staffMember) => {
    const res = await assignComplaintStaff(
      complaintId,
      staffMember,
      actorStaff?.name,
    );
    setComplaints(res.complaints);
    showToast(
      staffMember
        ? isId
          ? `Komplain ${complaintId} ditugaskan ke ${staffMember.name}.`
          : `Complaint ${complaintId} assigned to ${staffMember.name}.`
        : isId
          ? `Penugasan komplain ${complaintId} dilepas.`
          : `Complaint ${complaintId} unassigned.`,
    );
  };

  const handleUpdateComplaintStatus = async (complaintId, status, note) => {
    const res = await updateComplaintStatus(
      complaintId,
      status,
      note,
      actorStaff?.name,
    );
    setComplaints(res.complaints);
    showToast(
      status === 'resolved'
        ? isId
          ? `Komplain ${complaintId} berhasil diselesaikan.`
          : `Complaint ${complaintId} resolved.`
        : isId
          ? `Status komplain ${complaintId} diperbarui.`
          : `Complaint ${complaintId} status updated.`,
    );
  };

  const handleAddComplaintNote = async (complaintId, text) => {
    const res = await addComplaintInternalNote(
      complaintId,
      text,
      actorStaff?.name,
    );
    setComplaints(res.complaints);
    showToast(
      isId
        ? 'Catatan tindak lanjut disimpan.'
        : 'Internal follow-up note saved.',
    );
  };

  const handleRunExport = async (exportArgs) => {
    const res = await exportReviewsReport({
      ...exportArgs,
      outletName: activeOutlet?.name || 'Gerai Produksi Khas Cepu',
      permissions: actorPermissions,
      lang,
    });
    showToast(
      isId
        ? `Laporan ${res.exportedCount} ulasan berhasil diekspor ke ${res.filename}.`
        : `Exported ${res.exportedCount} reviews to ${res.filename}.`,
    );
  };

  const handleSidebarNavigation = (menuId) => {
    if (menuId === 'reviews') {
      setUiState('ready');
      return;
    }
    if (menuId === 'dashboard') {
      navigate('/dashboard');
      return;
    }
    if (menuId === 'pos-entry') {
      navigate('/catat-transaksi');
      return;
    }
    if (menuId === 'transactions') {
      navigate('/riwayat-transaksi');
      return;
    }
    if (menuId === 'inventory') {
      navigate('/menu-inventaris');
      return;
    }
    if (menuId === 'suppliers') {
      navigate('/manajemen-supplier');
      return;
    }
    if (menuId === 'staff') {
      navigate('/mitra-gerai-staf');
      return;
    }
    if (menuId === 'reports') {
      navigate('/laporan-keuangan');
      return;
    }
    if (menuId === 'outlet-settings') {
      navigate('/pengaturan-gerai');
      return;
    }
    if (menuId === 'access-control') {
      navigate('/kelola-hak-akses');
      return;
    }
    if (menuId === 'help-center') {
      navigate('/pusat-bantuan');
      return;
    }
    navigate('/dashboard', { state: { openSection: menuId } });
  };

  const topbarTransactions = useMemo(
    () =>
      transactions.map((trx) => ({
        id: `#${trx.id}`,
        menu: trx.description,
        customer: trx.customerName || trx.paymentLabel,
        cashier: trx.cashierName || actorName,
        amount: trx.amount,
        rawTransaction: trx,
      })),
    [transactions, actorName],
  );

  const footerTopicContent = {
    guide: {
      title: copy.footerGuide,
      body: isId
        ? 'Pastikan setiap ulasan dengan rating di bawah 4 bintang ditindaklanjuti sesuai SOP 15 menit saat jam operasional, dicocokkan nomor notanya bila tersedia, dan tidak menjanjikan kompensasi otomatis tanpa persetujuan supervisor.'
        : 'Follow up on reviews below 4 stars within the 15-minute operating-hours SLA, verify linked receipts when available, and never offer automatic refunds without supervisor approval.',
    },
    tax: {
      title: copy.footerTax,
      body: isId
        ? 'Ulasan yang terhubung ke transaksi kasir memudahkan owner memverifikasi kualitas produk dengan nilai transaksi dan rekap pembukuan gerai.'
        : 'Linking customer reviews to POS transactions helps owners cross-check product quality against outlet bookkeeping.',
    },
    privacy: {
      title: copy.footerPrivacy,
      body: isId
        ? 'Kredensial integrasi webhook tidak pernah disimpan dalam bentuk plaintext di penyimpanan browser, dan isi ulasan disanitasi sebelum dirender untuk mencegah injeksi skrip.'
        : 'Webhook secrets are never persisted in plaintext inside browser storage, and review text is sanitized prior to rendering.',
    },
  };

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={shellCopy}
      activeMenu="reviews"
      onSelectMenu={handleSidebarNavigation}
      onLogout={() => navigate('/login')}
      searchQuery={topbarSearch}
      setSearchQuery={setTopbarSearch}
      transactions={topbarTransactions}
      menus={topbarMenus}
      staff={staffList}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications(markAllSharedNotificationsRead())
      }
      onMarkNotificationRead={(id) =>
        setNotifications(markSharedNotificationRead(id))
      }
      onInspectTransaction={() => navigate('/riwayat-transaksi')}
      onOpenRecipeModal={() => navigate('/menu-inventaris')}
      onInspectStaff={() => navigate('/mitra-gerai-staf')}
      uiState={uiState}
      onChangeUiState={setUiState}
    >
      {/* Toast Notification */}
      {toastState && (
        <div
          role={toastState.variant === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xs ${
            toastState.variant === 'error'
              ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
              : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
          }`}
        >
          <div className="flex items-center gap-2">
            {toastState.variant === 'error' ? (
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[var(--app-danger-text)]"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[var(--app-success-text)]"
                aria-hidden="true"
              />
            )}
            <span>{toastState.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastState(null)}
            aria-label={isId ? 'Tutup notifikasi' : 'Dismiss notification'}
            className="rounded-lg p-1 transition-colors hover:bg-[var(--app-surface-secondary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Page Header & Breadcrumb */}
      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider"
          >
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-primary-accent)]"
            >
              {copy.breadcrumbParent}
            </button>
            <span aria-hidden="true" className="text-[var(--app-text-muted)]">
              &gt;
            </span>
            <span className="text-[var(--app-primary-accent)]">
              {copy.breadcrumbCurrent}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-[28px]">
              {copy.pageTitle}
            </h1>
            <SingleOutletBadge outlet={activeOutlet} lang={lang} />
          </div>

          <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            disabled={uiState === 'loading' || uiState === 'error' || !canExport}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
          >
            <Download className="h-4 w-4 text-[var(--app-text-secondary)]" aria-hidden="true" />
            <span>{copy.exportExcelBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setIntegrationModalTab('integration')}
            disabled={uiState === 'loading' || uiState === 'error' || !canManageIntegrations}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{copy.addIntegrationBtn}</span>
          </button>
        </div>
      </header>

      {/* Main Content States */}
      {uiState === 'loading' && (
        <ReviewsPageSkeleton
          label={isId ? 'Memuat ulasan pelanggan' : 'Loading customer reviews'}
        />
      )}

      {uiState === 'error' && (
        <section
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-card-bg)] px-6 py-16 text-center shadow-xs"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="max-w-md text-base font-bold text-[var(--app-text-primary)]">
            {isId
              ? 'Gagal memuat ulasan pelanggan. Periksa koneksi dan coba kembali.'
              : 'Failed to load customer reviews. Check your connection and try again.'}
          </h2>
          <button
            type="button"
            onClick={reloadReviewsData}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Coba Lagi' : 'Retry'}</span>
          </button>
        </section>
      )}

      {(uiState === 'ready' || uiState === 'empty') && (
        <div className="space-y-5">
          {uiState === 'empty' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-3 text-xs font-semibold text-[var(--app-warning-text)]">
              <span>
                {isId
                  ? 'Mode Simulasi Kosong aktif untuk memverifikasi kondisi sebelum integrasi atau impor ulasan dilakukan.'
                  : 'Empty Simulation Mode active to verify the screen prior to integration or review import.'}
              </span>
              <button
                type="button"
                onClick={() => setUiState('ready')}
                className="min-h-[36px] rounded-xl bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
              >
                {isId ? 'Kembalikan Data Demo' : 'Restore Demo Data'}
              </button>
            </div>
          )}

          {/* 4 Customer Review KPI Cards */}
          <ReviewSummaryCards
            kpis={kpis}
            comparisonLabel={activePeriodMeta.comparisonLabel}
            onAnalyzeUnanalyzed={handleBatchAnalyze}
            isAnalyzingBatch={isAnalyzingBatch}
            onOpenWebhookLogs={() => setWebhookLogOpen(true)}
            lang={lang}
            copy={copy}
          />

          {/* Channel Category Tabs */}
          <ReviewChannelTabs
            activeTab={activeTab}
            onSelectTab={(nextTab) => {
              setActiveTab(nextTab);
              setPage(1);
            }}
            tabCounts={tabCounts}
            openComplaintsCount={openComplaintsCount}
            onOpenManualImport={() => setIntegrationModalTab('manual')}
            onOpenComplaints={() => setComplaintModalState({ tab: 'tickets', review: null })}
            lang={lang}
            copy={copy}
          />

          {/* Search & Multi-Filter Toolbar */}
          <ReviewFilterBar
            searchQuery={searchQuery}
            onChangeSearch={(val) => setSearchQuery(val)}
            period={period}
            onChangePeriod={(val) => {
              setPeriod(val);
              setPage(1);
            }}
            periodOptions={periodOptions}
            customStartDate={customStartDate}
            onChangeCustomStartDate={(val) => {
              setCustomStartDate(val);
              setPage(1);
            }}
            customEndDate={customEndDate}
            onChangeCustomEndDate={(val) => {
              setCustomEndDate(val);
              setPage(1);
            }}
            channelFilter={channelFilter}
            onChangeChannelFilter={(val) => {
              setChannelFilter(val);
              setPage(1);
            }}
            ratingFilter={ratingFilter}
            onChangeRatingFilter={(val) => {
              setRatingFilter(val);
              setPage(1);
            }}
            sentimentFilter={sentimentFilter}
            onChangeSentimentFilter={(val) => {
              setSentimentFilter(val);
              setPage(1);
            }}
            responseStatusFilter={responseStatusFilter}
            onChangeResponseStatusFilter={(val) => {
              setResponseStatusFilter(val);
              setPage(1);
            }}
            sortBy={sortBy}
            onChangeSortBy={(val) => {
              setSortBy(val);
              setPage(1);
            }}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
            lang={lang}
            copy={copy}
          />

          {/* Full-Width Review Table (Prevents column clipping) */}
          <ReviewTable
            rows={paginatedReviews}
            allReviewsCount={effectiveReviews.filter((r) => !r.isArchived).length}
            totalEntries={sortedReviews.length}
            page={safePage}
            pageSize={pageSize}
            totalPages={totalPages}
            onChangePage={(nextPage) =>
              setPage(Math.max(1, Math.min(totalPages, nextPage)))
            }
            onChangePageSize={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            integrationStats={kpis.integrationStats}
            onViewDetail={(rev) => setDetailReviewId(rev.id)}
            onOpenReply={(rev) => setReplyReview(rev)}
            onMarkResolved={(rev) => handleReviewAction(rev.id, 'resolve')}
            onOpenLinkTransaction={(rev) => setDetailReviewId(rev.id)}
            onOpenComplaintForReview={(rev) =>
              setComplaintModalState({ tab: 'tickets', review: rev })
            }
            onFlagInspection={(rev) =>
              handleReviewAction(rev.id, 'flag_inspection')
            }
            onToggleArchive={(rev) =>
              handleReviewAction(
                rev.id,
                rev.isArchived ? 'unarchive' : 'archive',
              )
            }
            onClearFilters={handleResetFilters}
            onOpenAddIntegration={() => setIntegrationModalTab('integration')}
            canUpdate={canUpdate}
            canArchive={canArchive}
            lang={lang}
            copy={copy}
          />

          {/* Bottom 2-Column Insights & Operations Row */}
          <aside
            aria-label={
              isId
                ? 'Menu Disukai, Komplain & Integrasi'
                : 'Menu Highlights, Complaints & Integrations'
            }
            className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12"
          >
            <div className="lg:col-span-6">
              <TopReviewedProducts
                productHighlights={productHighlights}
                kpis={kpis}
                periodShortLabel={activePeriodMeta.shortLabel}
                lang={lang}
                copy={copy}
              />
            </div>

            <div className="space-y-4 lg:col-span-6">
              <ComplaintSopCard
                openComplaintsCount={openComplaintsCount}
                onOpenComplaints={() =>
                  setComplaintModalState({ tab: 'sop', review: null })
                }
                lang={lang}
                copy={copy}
              />

              <details className="surface-card group overflow-hidden rounded-2xl">
                <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--app-primary-accent)]">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                      {isId ? 'Integrasi Kanal & Webhook' : 'Channel Integrations & Webhook'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                      {isId ? 'Google Maps, GoFood, GrabFood' : 'Google Maps, GoFood, GrabFood'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-1 text-[10px] font-bold text-[var(--app-text-secondary)]">
                    {isId ? 'Pengaturan' : 'Settings'}
                  </span>
                </summary>
                <div className="border-t border-[var(--app-divider)] p-3">
                  <WebhookStatusCard
                    integrations={effectiveIntegrations}
                    integrationStats={kpis.integrationStats}
                    onRunHealthCheck={handleRunHealthCheck}
                    onOpenWebhookLogs={() => setWebhookLogOpen(true)}
                    onToggleIntegration={handleToggleIntegration}
                    lang={lang}
                    copy={copy}
                  />
                </div>
              </details>
            </div>
          </aside>
        </div>
      )}

      {/* Page Footer */}
      <footer className="mt-10 flex flex-col gap-3 border-t border-[var(--app-divider)] pt-5 text-xs text-[var(--app-text-secondary)] sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-bold text-[var(--app-text-primary)]">
            {copy.footerBrand}
          </span>{' '}
          {copy.footerCopyright}
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setFooterInfoTopic('guide')}
            className="font-medium hover:text-[var(--app-primary-accent)] hover:underline"
          >
            {copy.footerGuide}
          </button>
          <button
            type="button"
            onClick={() => setFooterInfoTopic('tax')}
            className="font-medium hover:text-[var(--app-primary-accent)] hover:underline"
          >
            {copy.footerTax}
          </button>
          <button
            type="button"
            onClick={() => setFooterInfoTopic('privacy')}
            className="font-medium hover:text-[var(--app-primary-accent)] hover:underline"
          >
            {copy.footerPrivacy}
          </button>
        </div>
      </footer>

      {/* Detail Drawer */}
      {detailReview && (
        <ReviewDetailDrawer
          key={detailReview.id}
          review={detailReview}
          outletName={activeOutlet?.name || 'Gerai Produksi Khas Cepu'}
          transactions={transactions}
          complaints={complaints}
          onClose={() => setDetailReviewId(null)}
          onOpenReply={(rev) => setReplyReview(rev)}
          onMarkResolved={(rev) => handleReviewAction(rev.id, 'resolve')}
          onLinkTransaction={(revId, linkPayload) =>
            handleReviewAction(revId, 'link_transaction', linkPayload)
          }
          onAnalyzeSentiment={handleAnalyzeSingle}
          onVerifySpam={(revId) => handleReviewAction(revId, 'verify_spam')}
          onOpenComplaintModal={(rev) =>
            setComplaintModalState({ tab: 'tickets', review: rev })
          }
          canUpdate={canUpdate}
          lang={lang}
        />
      )}

      {/* Response Modal */}
      {replyReview && (
        <ReviewResponseModal
          review={replyReview}
          integrations={integrations}
          onSaveResponse={handleSaveResponse}
          onClose={() => setReplyReview(null)}
          lang={lang}
        />
      )}

      {/* Integration & Manual/CSV Import Modal */}
      {integrationModalTab && (
        <IntegrationModal
          initialTab={integrationModalTab}
          products={products}
          outlets={outlets}
          onCreateIntegration={handleCreateIntegration}
          onCreateManualReview={handleCreateManualReview}
          onImportCsv={handleImportCsv}
          onClose={() => setIntegrationModalTab(null)}
          lang={lang}
        />
      )}

      {/* Webhook Log Viewer */}
      {webhookLogOpen && (
        <WebhookLogViewer
          logs={webhookLogs}
          onSimulateWebhookEvent={handleSimulateWebhookEvent}
          onClose={() => setWebhookLogOpen(false)}
          lang={lang}
        />
      )}

      {/* Complaint Management & SOP Modal */}
      {complaintModalState && (
        <ComplaintManagementModal
          initialTab={complaintModalState.tab}
          initialReview={complaintModalState.review}
          complaints={complaints}
          staffList={staffList}
          onCreateComplaint={handleCreateComplaint}
          onAssignStaff={handleAssignComplaint}
          onUpdateStatus={handleUpdateComplaintStatus}
          onAddNote={handleAddComplaintNote}
          canManage={canUpdate}
          onClose={() => setComplaintModalState(null)}
          lang={lang}
        />
      )}

      {/* Export Reviews Modal */}
      {exportModalOpen && (
        <ReviewExportModal
          allReviews={reviews}
          filteredReviews={sortedReviews}
          activeFiltersLabel={activePeriodMeta.label}
          outletsMap={outletsMap}
          kpis={kpis}
          productHighlights={productHighlights}
          canExport={canExport}
          onRunExport={handleRunExport}
          onClose={() => setExportModalOpen(false)}
          lang={lang}
        />
      )}

      {/* Footer Info Dialog */}
      {footerInfoTopic && footerTopicContent[footerInfoTopic] && (
        <FooterInfoDialog
          title={footerTopicContent[footerInfoTopic].title}
          body={footerTopicContent[footerInfoTopic].body}
          closeLabel={copy.closeBtn}
          onClose={() => setFooterInfoTopic(null)}
        />
      )}
    </DashboardLayout>
  );
}
