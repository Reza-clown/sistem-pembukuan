import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  KeyRound,
  ShieldAlert,
  X,
} from 'lucide-react';
import { PAYMENT_INTEGRATION_TYPES } from '../../constants/paymentData';
import { testDraftGatewayConnection } from '../../services/paymentGatewayService';
import { maskAccountNumber } from '../../utils/paymentCalculator';

export default function AddPaymentIntegrationModal({
  onConnectProvider,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [step, setStep] = useState(1);
  const [accountType, setAccountType] = useState('qris_dynamic');
  const [providerName, setProviderName] = useState('');
  const [businessName, setBusinessName] = useState('PT Pumpkinit');
  const [accountName, setAccountName] = useState('');
  const [merchantId, setMerchantId] = useState('');
  const [terminalId, setTerminalId] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [mdrRatePercent, setMdrRatePercent] = useState('0.30');
  const [apiKey, setApiKey] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [signingSecret, setSigningSecret] = useState('');
  const [webhookUrl, setWebhookUrl] = useState(
    'https://api.pumpkinit.com/api/v1/webhooks/payments/custom',
  );
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const selectedMeta =
    PAYMENT_INTEGRATION_TYPES.find((t) => t.id === accountType) ||
    PAYMENT_INTEGRATION_TYPES[0];
  const isBank = accountType === 'bank_account';

  const handleSelectType = (nextType) => {
    setAccountType(nextType);
    const meta = PAYMENT_INTEGRATION_TYPES.find((t) => t.id === nextType);
    if (meta) {
      setMdrRatePercent((meta.defaultMdrBps / 100).toFixed(2));
    }
    setTestResult(null);
    setErrorMsg(null);
  };

  const handleRunTest = async () => {
    setTestLoading(true);
    setErrorMsg(null);
    try {
      const res = await testDraftGatewayConnection({
        accountType,
        apiKey,
        clientId,
        merchantId,
        accountNumber,
        webhookUrl,
      });
      setTestResult(res);
    } finally {
      setTestLoading(false);
    }
  };

  const handleNext = () => {
    setErrorMsg(null);
    if (step === 2) {
      if (providerName.trim().length < 2) {
        setErrorMsg(
          isId
            ? 'Nama provider wajib diisi (contoh: Midtrans, Xendit, BRI, BNI).'
            : 'Provider name is required.',
        );
        return;
      }
      if ((accountName || businessName).trim().length < 3) {
        setErrorMsg(
          isId
            ? 'Nama akun atau merchant minimal 3 karakter.'
            : 'Account or merchant name must be at least 3 characters.',
        );
        return;
      }
    }
    if (step === 3) {
      if (isBank && accountNumber.replace(/\D/g, '').length < 6) {
        setErrorMsg(
          isId
            ? 'Masukkan nomor rekening bank minimal 6 digit (akan otomatis dimasking saat disimpan).'
            : 'Enter a bank account number of at least 6 digits (automatically masked upon save).',
        );
        return;
      }
      if (!isBank && !merchantId.trim() && !apiKey.trim() && !clientId.trim()) {
        setErrorMsg(
          isId
            ? 'Isi minimal Merchant ID atau API Key / Client ID untuk lanjut ke uji koneksi.'
            : 'Enter at least Merchant ID or API Key / Client ID before testing.',
        );
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1));
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onConnectProvider({
        accountType,
        providerName: providerName.trim(),
        businessName: businessName.trim(),
        accountName: (accountName || `${providerName} ${selectedMeta.labelId}`).trim(),
        merchantId: merchantId.trim(),
        terminalId: terminalId.trim(),
        accountNumber: accountNumber.trim(),
        mdrRatePercent,
        apiKey,
        clientId,
        clientSecret,
        signingSecret,
        webhookUrl,
        testResult,
        outletName: 'PumpkinItuFood Khas Cepu',
      });
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menyimpan integrasi.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepLabels = isId
    ? ['1. Jenis Integrasi', '2. Identitas Provider', '3. Kredensial API', '4. Uji Koneksi', '5. Konfirmasi']
    : ['1. Integration Type', '2. Provider Identity', '3. API Credentials', '4. Test Connection', '5. Confirm'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-payment-integration-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--app-divider)] px-6 py-4">
          <div>
            <h2
              id="add-payment-integration-title"
              className="text-base font-extrabold text-[var(--app-text-primary)] sm:text-lg"
            >
              {isId ? 'Hubungkan Bank atau Payment Gateway Baru' : 'Connect New Bank or Payment Gateway'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
              {isId
                ? 'Mode Sandbox Simulasi: kredensial secret hanya disimpan sementara di memori sesi, tidak pernah di localStorage.'
                : 'Sandbox Simulation Mode: secret credentials are kept in session memory only, never persisted to localStorage.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup wizard integrasi' : 'Close integration wizard'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Stepper Bar */}
        <div className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] px-6 py-2.5">
          <div className="flex flex-wrap gap-1.5">
            {stepLabels.map((lbl, idx) => {
              const num = idx + 1;
              const active = step === num;
              const done = step > num;
              return (
                <span
                  key={lbl}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    active
                      ? 'bg-[var(--app-primary)] text-white'
                      : done
                        ? 'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                        : 'text-[var(--app-text-muted)]'
                  }`}
                >
                  {lbl}
                </span>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Step 1: Integration Type */}
          {step === 1 && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[var(--app-text-secondary)]">
                {isId ? 'Pilih jenis saluran atau gateway yang akan dihubungkan:' : 'Choose the channel or gateway type to integrate:'}
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {PAYMENT_INTEGRATION_TYPES.map((item) => {
                  const selected = accountType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectType(item.id)}
                      className={`rounded-2xl border p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-[var(--app-primary-accent)] bg-[var(--app-primary-light)] ring-1 ring-[var(--app-primary-border)]'
                          : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] hover:bg-[var(--app-card-bg)]'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                        {isId ? item.labelId : item.labelEn}
                      </p>
                      <p className="mt-1 text-[11px] leading-snug text-[var(--app-text-muted)]">
                        {isId ? item.descId : item.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-start gap-2 rounded-2xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] p-3 text-[11px] text-[var(--app-info-text)]">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{isId ? selectedMeta.requirementsId : selectedMeta.requirementsEn}</span>
              </div>
            </div>
          )}

          {/* Step 2: Provider Identity */}
          {step === 2 && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Nama Provider *' : 'Provider Name *'}
                </label>
                <input
                  type="text"
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  placeholder={isBank ? 'Contoh: Bank BRI / BNI' : 'Contoh: Midtrans / Xendit / OVO'}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Nama Badan Usaha / Pemilik' : 'Business / Holder Name'}
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Nama Akun / Merchant *' : 'Account / Merchant Display Name *'}
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder={isBank ? 'Contoh: BRI Giro Operasional' : 'Contoh: QRIS Dinamis Kasir #02'}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Outlet Terhubung' : 'Outlet'}
                </label>
                <input
                  type="text"
                  value="PumpkinItuFood Khas Cepu (OUTLET-001)"
                  disabled
                  className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-semibold text-[var(--app-text-muted)]"
                />
              </div>

              {!isBank && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                    {isId ? 'Tarif MDR Kontrak (%)' : 'Contract MDR Rate (%)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    value={mdrRatePercent}
                    onChange={(e) => setMdrRatePercent(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Terminal / Meja Kasir (Opsional)' : 'Terminal / Register (Optional)'}
                </label>
                <input
                  type="text"
                  value={terminalId}
                  onChange={(e) => setTerminalId(e.target.value)}
                  placeholder="Contoh: POS-KASIR-02"
                  className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Step 3: Credentials */}
          {step === 3 && (
            <div className="space-y-3.5">
              <div className="flex items-start gap-2 rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3 text-[11px] font-medium text-[var(--app-warning-text)]">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isId
                    ? 'Perlindungan Kredensial: API Key, Client Secret, dan Signing Secret diproses di memori sesi dan tidak pernah disimpan atau dikirim ulang secara utuh ke browser.'
                    : 'Credential Protection: API keys, client secrets, and signing secrets stay in session memory and are never persisted in localStorage.'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {isBank ? (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                      {isId ? 'Nomor Rekening Bisnis *' : 'Business Account Number *'}
                    </label>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="Contoh: 0019283746"
                      className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold tabular-nums text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                      Merchant ID / NMID
                    </label>
                    <input
                      type="text"
                      value={merchantId}
                      onChange={(e) => setMerchantId(e.target.value)}
                      placeholder="Contoh: ID1029384756"
                      className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                    Client ID / Account Identifier
                  </label>
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="client_id_sandbox"
                    className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                    API Key / Server Key
                  </label>
                  <input
                    type="password"
                    autoComplete="off"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="••••••••••••"
                    className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                    Client Secret / Signing Secret
                  </label>
                  <input
                    type="password"
                    autoComplete="off"
                    value={signingSecret || clientSecret}
                    onChange={(e) => {
                      setSigningSecret(e.target.value);
                      setClientSecret(e.target.value);
                    }}
                    placeholder="••••••••••••"
                    className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-secondary)]">
                    Webhook Callback URL (HTTPS)
                  </label>
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Test Connection */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-extrabold text-[var(--app-text-primary)]">
                      {isId ? 'Uji Konektivitas Endpoint (Simulasi Sandbox)' : 'Endpoint Connectivity Check (Sandbox Simulation)'}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                      {isId
                        ? 'Kanal hanya akan ditandai Aktif/Terhubung setelah uji koneksi ini berhasil.'
                        : 'The channel will only be marked Active/Connected once this connection test succeeds.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunTest}
                    disabled={testLoading}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                  >
                    <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{testLoading ? (isId ? 'Menguji...' : 'Testing...') : isId ? 'Uji Koneksi' : 'Test Connection'}</span>
                  </button>
                </div>

                {testResult && (
                  <div
                    className={`mt-4 rounded-xl border p-3 text-xs ${
                      testResult.ok
                        ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                        : 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-extrabold">
                      {testResult.ok ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {testResult.ok
                          ? isId
                            ? 'Koneksi Sandbox Terverifikasi (200 OK)'
                            : 'Sandbox Connection Verified (200 OK)'
                          : isId
                            ? `Uji Koneksi Gagal (HTTP ${testResult.statusCode})`
                            : `Connection Test Failed (HTTP ${testResult.statusCode})`}
                      </span>
                    </div>
                    <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                      <div>
                        <dt className="opacity-75">Status HTTP</dt>
                        <dd className="font-bold">{testResult.statusCode}</dd>
                      </div>
                      <div>
                        <dt className="opacity-75">{isId ? 'Latensi' : 'Latency'}</dt>
                        <dd className="font-bold">{testResult.latencyMs} ms</dd>
                      </div>
                    </dl>
                    {testResult.safeError && (
                      <p className="mt-2 font-semibold">{testResult.safeError}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 5: Confirmation */}
          {step === 5 && (
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-muted)]">
                {isId ? 'Ringkasan Konfigurasi Integrasi' : 'Integration Configuration Summary'}
              </h3>
              <dl className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[var(--app-text-muted)]">{isId ? 'Jenis Saluran' : 'Channel Type'}</dt>
                  <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                    {isId ? selectedMeta.labelId : selectedMeta.labelEn}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--app-text-muted)]">Provider</dt>
                  <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">{providerName}</dd>
                </div>
                <div>
                  <dt className="text-[var(--app-text-muted)]">{isId ? 'Nama Akun' : 'Account Name'}</dt>
                  <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                    {accountName || `${providerName} ${selectedMeta.labelId}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--app-text-muted)]">
                    {isBank ? (isId ? 'Nomor Rekening (Masked)' : 'Masked Account') : 'Merchant ID'}
                  </dt>
                  <dd className="mt-0.5 font-mono font-bold text-[var(--app-text-primary)]">
                    {isBank ? maskAccountNumber(accountNumber) : merchantId || '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--app-text-muted)]">{isId ? 'Status Aktivasi' : 'Activation Status'}</dt>
                  <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                    {testResult?.ok
                      ? isId
                        ? 'Aktif / Terhubung (Simulasi Terverifikasi)'
                        : 'Active / Connected (Simulated Verified)'
                      : isId
                        ? 'Menunggu Verifikasi (belum diuji)'
                        : 'Pending Verification (not tested)'}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[var(--app-divider)] px-6 py-4">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((s) => s - 1) : onClose())}
            className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>{step > 1 ? (isId ? 'Kembali' : 'Back') : isId ? 'Batal' : 'Cancel'}</span>
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
            >
              <span>{isId ? 'Lanjut' : 'Next'}</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? isId
                    ? 'Menyimpan...'
                    : 'Saving...'
                  : isId
                    ? 'Simpan Integrasi'
                    : 'Save Integration'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
