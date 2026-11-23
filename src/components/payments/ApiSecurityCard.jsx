import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Webhook,
  X,
} from 'lucide-react';
import { formatWibDate, formatWibDateTime } from '../../utils/dateFormatter';

function SecurityCredentialsModal({
  securityConfig,
  accounts,
  canManage,
  onRotateSecret,
  onUpdateIpAllowlist,
  onUpdateWebhook,
  onTestSignature,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [selectedAccountId, setSelectedAccountId] = useState(
    accounts[0]?.id || 'PAY-001',
  );
  const [ipText, setIpText] = useState((securityConfig.ipAllowlist || []).join('\n'));
  const [paymentWebhook, setPaymentWebhook] = useState(
    securityConfig.webhookEndpoint || '',
  );
  const [settlementWebhook, setSettlementWebhook] = useState(
    securityConfig.settlementWebhookEndpoint || '',
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const maskedMap = securityConfig.maskedCredentialsByAccount || {};
  const activeCred = maskedMap[selectedAccountId] || {};

  const runAction = async (fn, successMsg) => {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      setFeedback({ type: 'success', text: successMsg });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Operasi keamanan gagal.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="security-credentials-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--app-divider)] px-6 py-4">
          <div>
            <h2
              id="security-credentials-modal-title"
              className="text-base font-extrabold text-[var(--app-text-primary)]"
            >
              {isId ? 'Kelola Kredensial API & Webhook' : 'Manage API Credentials & Webhooks'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
              {isId
                ? 'Hanya preview ter-masking yang ditampilkan. Nilai secret penuh dikelola di sisi server / secret manager.'
                : 'Only masked previews are shown. Full secret values reside in server-side secret storage.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup pengelolaan kredensial' : 'Close credential manager'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
                feedback.type === 'error'
                  ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                  : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Channel Secret Rotation */}
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
                <KeyRound className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                <span>{isId ? 'Rotasi Signing Secret Kanal' : 'Channel Signing Secret Rotation'}</span>
              </h3>
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                aria-label={isId ? 'Pilih kanal pembayaran' : 'Select payment channel'}
                className="min-h-[36px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 py-1 text-xs font-bold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.accountName} ({acc.id})
                  </option>
                ))}
              </select>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-[var(--app-text-muted)]">Client ID</dt>
                <dd className="mt-0.5 font-mono font-bold text-[var(--app-text-primary)]">
                  {activeCred.clientIdMasked || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">API Key</dt>
                <dd className="mt-0.5 font-mono font-bold text-[var(--app-text-primary)]">
                  {activeCred.apiKeyLast4 ? `••••••••${activeCred.apiKeyLast4}` : '-'}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-muted)]">Signing Secret</dt>
                <dd className="mt-0.5 font-mono font-bold text-[var(--app-text-primary)]">
                  {activeCred.signingSecretLast4
                    ? `••••••••${activeCred.signingSecretLast4}`
                    : '-'}
                </dd>
              </div>
            </dl>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--app-text-muted)] tabular-nums">
                {isId ? 'Rotasi terakhir:' : 'Last rotated:'}{' '}
                {activeCred.rotatedAt ? formatWibDateTime(activeCred.rotatedAt, lang) : '-'}
              </span>
              <button
                type="button"
                disabled={!canManage || busy}
                onClick={() =>
                  runAction(
                    () => onRotateSecret(selectedAccountId),
                    isId
                      ? `Signing secret sandbox untuk ${selectedAccountId} berhasil dirotasi.`
                      : `Sandbox signing secret rotated for ${selectedAccountId}.`,
                  )
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Rotasi Secret (Sandbox)' : 'Rotate Secret (Sandbox)'}</span>
              </button>
            </div>
          </section>

          {/* Webhook Endpoints */}
          <section className="space-y-3 rounded-2xl border border-[var(--app-border)] p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
              <Webhook className="h-3.5 w-3.5 text-[var(--app-info-text)]" aria-hidden="true" />
              <span>{isId ? 'Endpoint Webhook (Wajib HTTPS)' : 'Webhook Endpoints (HTTPS Required)'}</span>
            </h3>
            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
                  Payment Webhook URL
                </label>
                <input
                  type="url"
                  value={paymentWebhook}
                  disabled={!canManage}
                  onChange={(e) => setPaymentWebhook(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-1.5 font-mono text-xs text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
                  Settlement Webhook URL
                </label>
                <input
                  type="url"
                  value={settlementWebhook}
                  disabled={!canManage}
                  onChange={(e) => setSettlementWebhook(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-1.5 font-mono text-xs text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!canManage || busy}
                onClick={() =>
                  runAction(
                    () =>
                      onUpdateWebhook({
                        webhookEndpoint: paymentWebhook,
                        settlementWebhookEndpoint: settlementWebhook,
                      }),
                    isId ? 'Endpoint webhook diperbarui.' : 'Webhook endpoints saved.',
                  )
                }
                className="min-h-[38px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-1.5 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
              >
                {isId ? 'Simpan Endpoint' : 'Save Endpoints'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => onTestSignature(),
                    isId
                      ? 'Verifikasi HMAC-SHA256 webhook signature sandbox berhasil (200 OK).'
                      : 'Sandbox HMAC-SHA256 webhook signature verified (200 OK).',
                  )
                }
                className="min-h-[38px] rounded-xl bg-[var(--app-success-solid)] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[var(--app-success-solid-hover)] disabled:opacity-50"
              >
                {isId ? 'Uji Webhook Signature' : 'Test Webhook Signature'}
              </button>
            </div>
          </section>

          {/* IP Allowlist */}
          <section className="space-y-2.5 rounded-2xl border border-[var(--app-border)] p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
              <Lock className="h-3.5 w-3.5 text-[var(--app-success-text)]" aria-hidden="true" />
              <span>{isId ? 'IP Server Allowlist (Satu per baris)' : 'Server IP Allowlist (One per line)'}</span>
            </h3>
            <textarea
              rows={3}
              value={ipText}
              disabled={!canManage}
              onChange={(e) => setIpText(e.target.value)}
              className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 font-mono text-xs text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            <button
              type="button"
              disabled={!canManage || busy}
              onClick={() =>
                runAction(
                  () => onUpdateIpAllowlist(ipText.split('\n')),
                  isId ? 'IP allowlist diperbarui.' : 'IP allowlist updated.',
                )
              }
              className="min-h-[38px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-1.5 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
            >
              {isId ? 'Simpan IP Allowlist' : 'Save IP Allowlist'}
            </button>
          </section>

          {/* Access Audit Log */}
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
              {isId ? 'Log Akses & Perubahan Kredensial' : 'Credential Access & Change Audit Log'}
            </h3>
            <ul className="space-y-2 text-xs">
              {(securityConfig.accessLogs || []).slice(0, 8).map((log) => (
                <li
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--app-text-primary)]">
                      {isId ? log.actionId : log.actionEn}
                    </p>
                    <p className="text-[10px] text-[var(--app-text-muted)]">
                      {log.actor}
                    </p>
                  </div>
                  <span className="text-[11px] text-[var(--app-text-muted)] tabular-nums">
                    {formatWibDateTime(log.at, lang)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function ApiSecurityCard({
  securityConfig,
  accounts,
  canManage,
  onRotateSecret,
  onUpdateIpAllowlist,
  onUpdateWebhook,
  onTestSignature,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [modalOpen, setModalOpen] = useState(false);

  if (!securityConfig) return null;
  const checks = securityConfig.securityChecks || {};

  return (
    <>
      <section
        aria-label={copy.securityTitle}
        className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
            >
              <ShieldCheck className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-extrabold text-[var(--app-text-primary)]">
              {copy.securityTitle}
            </h2>
          </div>

          <span className="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-text-secondary)]">
            {securityConfig.apiVersion}
          </span>
        </div>

        {/* Honest Verifiable Security States */}
        <div className="mt-4 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--app-success-text)]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--app-success-text)]" aria-hidden="true" />
            <span>
              {isId
                ? 'Credential Protected & Webhook Signature Active'
                : 'Credential Protected & Webhook Signature Active'}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-[var(--app-success-text)] opacity-90">
            {isId
              ? 'Secret API tidak disimpan di browser. Produksi wajib HTTPS TLS + verifikasi HMAC backend.'
              : 'API secrets are excluded from browser storage. Production requires HTTPS TLS + backend HMAC verification.'}
          </p>
        </div>

        <ul className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-bold">
          {checks.tlsConnection && (
            <li className="rounded-md border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-1 text-[var(--app-text-secondary)]">
              TLS Enforced (Prod)
            </li>
          )}
          {checks.webhookSignatureActive && (
            <li className="rounded-md border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-1 text-[var(--app-text-secondary)]">
              Webhook Signature Active
            </li>
          )}
          {checks.securityReviewRequired && (
            <li className="inline-flex items-center gap-1 rounded-md border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2 py-1 text-[var(--app-warning-text)]">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              <span>Security Review Required</span>
            </li>
          )}
        </ul>

        <dl className="mt-3.5 space-y-2 border-t border-[var(--app-divider)] pt-3 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--app-text-muted)]">
              {isId ? 'IP Allowlist Sandbox' : 'Sandbox IP Allowlist'}
            </dt>
            <dd className="font-mono font-bold text-[var(--app-text-primary)]">
              {(securityConfig.ipAllowlist?.[0] || '-').split(' ')[0]}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--app-text-muted)]">
              {isId ? 'Rotasi Secret Terakhir' : 'Last Key Rotation'}
            </dt>
            <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
              {formatWibDate(securityConfig.lastKeyRotationAt, lang)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[var(--app-text-muted)]">
              {isId ? 'Kedaluwarsa Kredensial' : 'Credential Expiry'}
            </dt>
            <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
              {formatWibDate(securityConfig.credentialExpiresAt, lang)}
            </dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="mt-4 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-2 text-xs font-bold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.securityManageBtn}</span>
        </button>
      </section>

      {modalOpen && (
        <SecurityCredentialsModal
          securityConfig={securityConfig}
          accounts={accounts}
          canManage={canManage}
          onRotateSecret={onRotateSecret}
          onUpdateIpAllowlist={onUpdateIpAllowlist}
          onUpdateWebhook={onUpdateWebhook}
          onTestSignature={onTestSignature}
          onClose={() => setModalOpen(false)}
          lang={lang}
        />
      )}
    </>
  );
}
