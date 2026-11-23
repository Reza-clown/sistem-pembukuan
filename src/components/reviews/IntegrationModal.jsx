import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  Lock,
  Plus,
  Webhook,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import { REVIEW_PLATFORMS } from '../../constants/reviewData';

const SAMPLE_CSV_TEXT = `Nama Pengulas,Platform,Rating,Produk,Isi Ulasan,ID Eksternal
Rina Kusuma,shopeefood,5,Pie Labu Keju Melt,Pie labu kejunya lumer dan pengemasan rapi sekali,SPF-CSV-20261119-01
Bagas Pratama,grabfood,4,Pumpkin Spice Latte,Kopi labu dinginnya segar hanya es agak cepat cair,GRAB-CSV-20261119-02`;

export default function IntegrationModal({
  initialTab = 'integration', // 'integration' | 'manual'
  products = [],
  outlets = [],
  onCreateIntegration,
  onCreateManualReview,
  onImportCsv,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [activeTab, setActiveTab] = useState(initialTab);

  // Integration form state
  const [intForm, setIntForm] = useState({
    name: '',
    platform: 'google_maps',
    connectionMode: 'webhook',
    webhookUrl: '',
    secretKey: '',
    outletId: outlets[0]?.id || 'OUTLET-001',
    isActive: true,
  });
  const [connTestMsg, setConnTestMsg] = useState(null);
  const [isSavingInt, setIsSavingInt] = useState(false);
  const [intError, setIntError] = useState('');

  // Manual entry form state
  const [manualForm, setManualForm] = useState({
    reviewerName: '',
    platform: 'manual_import',
    rating: '5',
    productId: products[0]?.id || '',
    productName: products[0]?.name || 'Pie Labu Keju Melt',
    reviewText: '',
    runDemoSentiment: true,
  });
  const [isSavingManual, setIsSavingManual] = useState(false);
  const [manualError, setManualError] = useState('');

  // CSV import state
  const [csvText, setCsvText] = useState('');
  const [csvPlatform, setCsvPlatform] = useState('shopeefood');
  const [isImporting, setIsImporting] = useState(false);
  const [csvResult, setCsvResult] = useState(null);
  const [csvError, setCsvError] = useState('');

  const selectedPlatformMeta = useMemo(
    () =>
      REVIEW_PLATFORMS.find((p) => p.id === intForm.platform) ||
      REVIEW_PLATFORMS[0],
    [intForm.platform],
  );

  const handleTestConfig = () => {
    setIntError('');
    if (intForm.connectionMode !== 'manual_import' && intForm.webhookUrl && !/^https?:\/\/.+/i.test(intForm.webhookUrl)) {
      setConnTestMsg({
        ok: false,
        text: isId
          ? 'URL webhook tidak valid. Gunakan format https://...'
          : 'Invalid webhook URL. Use https://...',
      });
      return;
    }
    setConnTestMsg({
      ok: true,
      text: isId
        ? `Simulasi pra-cek skema berhasil untuk ${selectedPlatformMeta.label}. Koneksi API produksi aktual memerlukan otorisasi server backend.`
        : `Simulated schema pre-check passed for ${selectedPlatformMeta.label}. Live API sync requires backend server authorization.`,
    });
  };

  const handleSaveIntegration = async (e) => {
    e.preventDefault();
    if (isSavingInt) return;
    setIntError('');
    setIsSavingInt(true);
    try {
      await onCreateIntegration(intForm);
      onClose();
    } catch (err) {
      setIntError(err?.message || 'Gagal menyimpan konfigurasi integrasi.');
    } finally {
      setIsSavingInt(false);
    }
  };

  const handleSaveManual = async (e) => {
    e.preventDefault();
    if (isSavingManual) return;
    setManualError('');
    setIsSavingManual(true);
    try {
      await onCreateManualReview({
        ...manualForm,
        outletId: outlets[0]?.id || 'OUTLET-001',
      });
      onClose();
    } catch (err) {
      setManualError(err?.message || 'Gagal menyimpan ulasan manual.');
    } finally {
      setIsSavingManual(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCsvText(String(ev.target?.result || ''));
      setCsvError('');
      setCsvResult(null);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleRunCsvImport = async (e) => {
    e.preventDefault();
    if (isImporting) return;
    setCsvError('');
    setCsvResult(null);
    setIsImporting(true);
    try {
      const res = await onImportCsv(csvText, csvPlatform);
      setCsvResult(res);
    } catch (err) {
      setCsvError(err?.message || 'Gagal mengimpor file CSV.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <InventoryModalShell
      titleId="integration-modal-title"
      title={
        isId
          ? 'Integrasi Kanal Ulasan & Impor Data'
          : 'Review Channel Integration & Data Import'
      }
      subtitle={
        isId
          ? 'Siapkan konfigurasi webhook resmi platform atau gunakan input manual dan impor CSV sebagai fallback.'
          : 'Configure official platform webhooks or use manual entry and CSV import as a safe fallback.'
      }
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[var(--app-divider)] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('integration')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors ${
              activeTab === 'integration'
                ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <Webhook className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Tambah Integrasi / Webhook' : 'Add Integration / Webhook'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors ${
              activeTab === 'manual'
                ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Fallback: Input Manual & Impor CSV' : 'Fallback: Manual & CSV Import'}</span>
          </button>
        </div>

        {/* Tab 1: Add Platform Integration */}
        {activeTab === 'integration' && (
          <form onSubmit={handleSaveIntegration} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2.5 text-[11px] text-[var(--app-text-secondary)]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--app-primary-accent)]" aria-hidden="true" />
              <p>
                {isId
                  ? 'Keamanan Kredensial: Secret / signing key tidak pernah disimpan plaintext di browser (hanya disimpan di backend secret storage saat produksi). Tidak ada scraping atau akses tidak resmi yang dilakukan.'
                  : 'Credential Security: Secrets and signing keys are never persisted in browser storage. No unauthorized scraping is used.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="int-platform"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Platform Sumber' : 'Source Platform'}
                </label>
                <select
                  id="int-platform"
                  value={intForm.platform}
                  onChange={(e) => {
                    const nextPlat = e.target.value;
                    const meta = REVIEW_PLATFORMS.find((p) => p.id === nextPlat);
                    setIntForm((p) => ({
                      ...p,
                      platform: nextPlat,
                      connectionMode: meta?.connectionModeDefault || 'webhook',
                      webhookUrl: meta?.sampleWebhookPath
                        ? `https://api.pumpkinit.com${meta.sampleWebhookPath}`
                        : p.webhookUrl,
                    }));
                    setConnTestMsg(null);
                  }}
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                >
                  {REVIEW_PLATFORMS.filter((p) => p.id !== 'manual_import').map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="int-name"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Nama Integrasi' : 'Integration Name'}
                </label>
                <input
                  id="int-name"
                  type="text"
                  required
                  value={intForm.name}
                  onChange={(e) => setIntForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder={`Contoh: ${selectedPlatformMeta.label} Khas Cepu`}
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="int-mode"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Mode Koneksi' : 'Connection Mode'}
                </label>
                <select
                  id="int-mode"
                  value={intForm.connectionMode}
                  onChange={(e) => setIntForm((p) => ({ ...p, connectionMode: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                >
                  <option value="official_api">{isId ? 'API Resmi Terotorisasi' : 'Authorized Official API'}</option>
                  <option value="webhook">{isId ? 'Partner Webhook (Signature)' : 'Partner Webhook (Signed)'}</option>
                  <option value="manual_import">{isId ? 'Impor CSV / Input Manual' : 'CSV / Manual Import'}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="int-outlet"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Outlet Terkait' : 'Linked Outlet'}
                </label>
                <select
                  id="int-outlet"
                  value={intForm.outletId}
                  onChange={(e) => setIntForm((p) => ({ ...p, outletId: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                >
                  {outlets.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {intForm.connectionMode !== 'manual_import' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="int-url"
                    className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Endpoint / Webhook URL' : 'Endpoint / Webhook URL'}
                  </label>
                  <input
                    id="int-url"
                    type="url"
                    value={intForm.webhookUrl}
                    onChange={(e) => setIntForm((p) => ({ ...p, webhookUrl: e.target.value }))}
                    placeholder={`https://api.pumpkinit.com${selectedPlatformMeta.sampleWebhookPath}`}
                    className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="int-secret"
                    className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Signing Secret (Sesi Saja)' : 'Signing Secret (Session Only)'}
                  </label>
                  <input
                    id="int-secret"
                    type="password"
                    autoComplete="new-password"
                    value={intForm.secretKey}
                    onChange={(e) => setIntForm((p) => ({ ...p, secretKey: e.target.value }))}
                    placeholder={isId ? 'Opsional untuk pengujian tanda tangan' : 'Optional signature test key'}
                    className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Platform Requirements & Expected Events Documentation */}
            <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5 text-xs">
              <p className="font-extrabold text-[var(--app-text-primary)]">
                {isId
                  ? `Persyaratan Koneksi ${selectedPlatformMeta.label}:`
                  : `${selectedPlatformMeta.label} Connection Requirements:`}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                {isId ? selectedPlatformMeta.requirementsId : selectedPlatformMeta.requirementsEn}
              </p>
              <p className="mt-2 text-[11px] font-bold text-[var(--app-text-secondary)]">
                {isId ? 'Event Webhook yang Diharapkan:' : 'Expected Webhook Events:'}{' '}
                <code className="rounded bg-[var(--app-card-bg)] px-1.5 py-0.5 text-[10px]">
                  {selectedPlatformMeta.expectedEvents.join(', ')}
                </code>
              </p>
            </div>

            {connTestMsg && (
              <div
                role="status"
                className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                  connTestMsg.ok
                    ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                    : 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                }`}
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{connTestMsg.text}</span>
              </div>
            )}

            {intError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{intError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--app-divider)] pt-4">
              <button
                type="button"
                onClick={handleTestConfig}
                className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]"
              >
                {isId ? 'Uji Skema Koneksi' : 'Test Connection Schema'}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSavingInt}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                >
                  {isSavingInt ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{isId ? 'Simpan Integrasi' : 'Save Integration'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Tab 2: Manual Entry & CSV Import Fallback */}
        {activeTab === 'manual' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Manual Single Review Form */}
            <form
              onSubmit={handleSaveManual}
              className="space-y-3 rounded-2xl border border-[var(--app-border)] p-4"
            >
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                {isId ? 'Input Ulasan Manual' : 'Manual Review Entry'}
              </h4>
              <div>
                <label
                  htmlFor="man-reviewer"
                  className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Nama Pengulas' : 'Reviewer Name'}
                </label>
                <input
                  id="man-reviewer"
                  type="text"
                  required
                  value={manualForm.reviewerName}
                  onChange={(e) => setManualForm((p) => ({ ...p, reviewerName: e.target.value }))}
                  placeholder={isId ? 'Nama pelanggan' : 'Customer name'}
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="man-platform"
                    className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Sumber Data' : 'Data Source'}
                  </label>
                  <select
                    id="man-platform"
                    value={manualForm.platform}
                    onChange={(e) => setManualForm((p) => ({ ...p, platform: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  >
                    <option value="manual_import">{isId ? 'Manual / Langsung' : 'Manual Entry'}</option>
                    <option value="google_maps">Google Maps</option>
                    <option value="gofood">GoFood</option>
                    <option value="grabfood">GrabFood</option>
                    <option value="shopeefood">ShopeeFood</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="man-rating"
                    className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                  >
                    Rating (1-5)
                  </label>
                  <select
                    id="man-rating"
                    value={manualForm.rating}
                    onChange={(e) => setManualForm((p) => ({ ...p, rating: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  >
                    {['5', '4', '3', '2', '1'].map((r) => (
                      <option key={r} value={r}>
                        {r}.0
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="man-product"
                  className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Produk / Menu' : 'Product / Menu'}
                </label>
                <select
                  id="man-product"
                  value={manualForm.productId}
                  onChange={(e) => {
                    const prod = products.find((pr) => pr.id === e.target.value);
                    setManualForm((p) => ({
                      ...p,
                      productId: e.target.value,
                      productName: prod?.name || 'Menu Gerai Khas Cepu',
                    }));
                  }}
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                  <option value="">{isId ? 'Layanan Gerai Umum' : 'General Outlet Service'}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="man-text"
                  className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Isi Ulasan Pelanggan' : 'Customer Review Text'}
                </label>
                <textarea
                  id="man-text"
                  rows={3}
                  required
                  value={manualForm.reviewText}
                  onChange={(e) => setManualForm((p) => ({ ...p, reviewText: e.target.value }))}
                  placeholder={isId ? 'Tuliskan komentar pelanggan...' : 'Enter customer feedback...'}
                  className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-2.5 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-[11px] font-semibold text-[var(--app-text-secondary)]">
                <input
                  type="checkbox"
                  checked={manualForm.runDemoSentiment}
                  onChange={(e) =>
                    setManualForm((p) => ({ ...p, runDemoSentiment: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[var(--app-primary)]"
                />
                <span>
                  {isId
                    ? 'Jalankan klasifikasi sentimen (Analisis Demo)'
                    : 'Run demo sentiment classification'}
                </span>
              </label>

              {manualError && (
                <p role="alert" className="text-xs font-semibold text-[var(--app-danger-text)]">
                  {manualError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSavingManual}
                className="min-h-[40px] w-full rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
              >
                {isSavingManual
                  ? isId
                    ? 'Menyimpan...'
                    : 'Saving...'
                  : isId
                    ? 'Simpan Ulasan Manual'
                    : 'Save Manual Review'}
              </button>
            </form>

            {/* CSV Batch Import Fallback */}
            <form
              onSubmit={handleRunCsvImport}
              className="space-y-3 rounded-2xl border border-[var(--app-border)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                  {isId ? 'Impor Batch CSV' : 'CSV Batch Import'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setCsvText(SAMPLE_CSV_TEXT);
                    setCsvError('');
                    setCsvResult(null);
                  }}
                  className="text-[11px] font-bold text-[var(--app-primary-accent)] hover:underline"
                >
                  {isId ? 'Muat Contoh CSV' : 'Load Sample CSV'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="csv-default-plat"
                    className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Platform Default' : 'Default Platform'}
                  </label>
                  <select
                    id="csv-default-plat"
                    value={csvPlatform}
                    onChange={(e) => setCsvPlatform(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  >
                    <option value="shopeefood">ShopeeFood</option>
                    <option value="gofood">GoFood</option>
                    <option value="grabfood">GrabFood</option>
                    <option value="google_maps">Google Maps</option>
                    <option value="manual_import">Manual / Impor</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="csv-file-input"
                    className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Pilih Berkas .csv' : 'Upload .csv File'}
                  </label>
                  <input
                    id="csv-file-input"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFileUpload}
                    className="block w-full text-[11px] text-[var(--app-text-secondary)] file:mr-2 file:rounded-lg file:border-0 file:bg-[var(--app-surface-secondary)] file:px-2.5 file:py-1.5 file:text-xs file:font-bold file:text-[var(--app-text-primary)]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="csv-textarea"
                  className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
                >
                  {isId
                    ? 'Isi CSV (Header: Nama Pengulas, Platform, Rating, Produk, Isi Ulasan, ID Eksternal)'
                    : 'CSV Payload (Headers: Reviewer, Platform, Rating, Product, Review, External ID)'}
                </label>
                <textarea
                  id="csv-textarea"
                  rows={5}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder={SAMPLE_CSV_TEXT}
                  className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-2.5 font-mono text-[11px] text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>

              {csvResult && (
                <div
                  role="status"
                  className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-3 py-2 text-[11px] font-semibold text-[var(--app-success-text)]"
                >
                  {isId
                    ? `Impor selesai: ${csvResult.importedCount} masuk, ${csvResult.duplicateCount} duplikat dilewati, ${csvResult.errorCount} baris gagal validasi.`
                    : `Import finished: ${csvResult.importedCount} imported, ${csvResult.duplicateCount} duplicates skipped, ${csvResult.errorCount} validation errors.`}
                </div>
              )}

              {csvError && (
                <p role="alert" className="text-xs font-semibold text-[var(--app-danger-text)]">
                  {csvError}
                </p>
              )}

              <button
                type="submit"
                disabled={isImporting || !csvText.trim()}
                className="min-h-[40px] w-full rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
              >
                {isImporting
                  ? isId
                    ? 'Mengimpor...'
                    : 'Importing...'
                  : isId
                    ? 'Proses Impor CSV'
                    : 'Run CSV Import'}
              </button>
            </form>
          </div>
        )}
      </div>
    </InventoryModalShell>
  );
}
