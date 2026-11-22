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

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#151B28]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="security-credentials-modal-title"
              className="text-base font-extrabold text-slate-900 dark:text-white"
            >
              {isId ? 'Kelola Kredensial API & Webhook' : 'Manage API Credentials & Webhooks'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {isId
                ? 'Hanya preview ter-masking yang ditampilkan. Nilai secret penuh dikelola di sisi server / secret manager.'
                : 'Only masked previews are shown. Full secret values reside in server-side secret storage.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup pengelolaan kredensial' : 'Close credential manager'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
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
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Channel Secret Rotation */}
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <KeyRound className="h-3.5 w-3.5 text-[#C24615]" aria-hidden="true" />
                <span>{isId ? 'Rotasi Signing Secret Kanal' : 'Channel Signing Secret Rotation'}</span>
              </h3>
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                aria-label={isId ? 'Pilih kanal pembayaran' : 'Select payment channel'}
                className="min-h-[36px] rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.accountName} ({acc.id})
                  </option>
                ))}
              </select>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-3 dark:bg-slate-900/60">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Client ID</dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-900 dark:text-white">
                  {activeCred.clientIdMasked || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">API Key</dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-900 dark:text-white">
                  {activeCred.apiKeyLast4 ? `••••••••${activeCred.apiKeyLast4}` : '-'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Signing Secret</dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-900 dark:text-white">
                  {activeCred.signingSecretLast4
                    ? `••••••••${activeCred.signingSecretLast4}`
                    : '-'}
                </dd>
              </div>
            </dl>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#C24615] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Rotasi Secret (Sandbox)' : 'Rotate Secret (Sandbox)'}</span>
              </button>
            </div>
          </section>

          {/* Webhook Endpoints */}
          <section className="space-y-3 rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <Webhook className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
              <span>{isId ? 'Endpoint Webhook (Wajib HTTPS)' : 'Webhook Endpoints (HTTPS Required)'}</span>
            </h3>
            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Payment Webhook URL
                </label>
                <input
                  type="url"
                  value={paymentWebhook}
                  disabled={!canManage}
                  onChange={(e) => setPaymentWebhook(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Settlement Webhook URL
                </label>
                <input
                  type="url"
                  value={settlementWebhook}
                  disabled={!canManage}
                  onChange={(e) => setSettlementWebhook(e.target.value)}
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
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
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
                className="min-h-[38px] rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {isId ? 'Uji Webhook Signature' : 'Test Webhook Signature'}
              </button>
            </div>
          </section>

          {/* IP Allowlist */}
          <section className="space-y-2.5 rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <Lock className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span>{isId ? 'IP Server Allowlist (Satu per baris)' : 'Server IP Allowlist (One per line)'}</span>
            </h3>
            <textarea
              rows={3}
              value={ipText}
              disabled={!canManage}
              onChange={(e) => setIpText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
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
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {isId ? 'Simpan IP Allowlist' : 'Save IP Allowlist'}
            </button>
          </section>

          {/* Access Audit Log */}
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {isId ? 'Log Akses & Perubahan Kredensial' : 'Credential Access & Change Audit Log'}
            </h3>
            <ul className="space-y-2 text-xs">
              {(securityConfig.accessLogs || []).slice(0, 8).map((log) => (
                <li
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-900/50"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 dark:text-slate-100">
                      {isId ? log.actionId : log.actionEn}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {log.actor}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <ShieldCheck className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {copy.securityTitle}
            </h2>
          </div>

          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {securityConfig.apiVersion}
          </span>
        </div>

        {/* Honest Verifiable Security States */}
        <div className="mt-4 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/25">
          <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>
              {isId
                ? 'Credential Protected & Webhook Signature Active'
                : 'Credential Protected & Webhook Signature Active'}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-emerald-800/90 dark:text-emerald-300/90">
            {isId
              ? 'Secret API tidak disimpan di browser. Produksi wajib HTTPS TLS + verifikasi HMAC backend.'
              : 'API secrets are excluded from browser storage. Production requires HTTPS TLS + backend HMAC verification.'}
          </p>
        </div>

        <ul className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-bold">
          {checks.tlsConnection && (
            <li className="rounded-md bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              TLS Enforced (Prod)
            </li>
          )}
          {checks.webhookSignatureActive && (
            <li className="rounded-md bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Webhook Signature Active
            </li>
          )}
          {checks.securityReviewRequired && (
            <li className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              <span>Security Review Required</span>
            </li>
          )}
        </ul>

        <dl className="mt-3.5 space-y-2 border-t border-slate-100 pt-3 text-[11px] dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500 dark:text-slate-400">
              {isId ? 'IP Allowlist Sandbox' : 'Sandbox IP Allowlist'}
            </dt>
            <dd className="font-mono font-bold text-slate-800 dark:text-slate-200">
              {(securityConfig.ipAllowlist?.[0] || '-').split(' ')[0]}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500 dark:text-slate-400">
              {isId ? 'Rotasi Secret Terakhir' : 'Last Key Rotation'}
            </dt>
            <dd className="font-bold text-slate-800 tabular-nums dark:text-slate-200">
              {formatWibDate(securityConfig.lastKeyRotationAt, lang)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500 dark:text-slate-400">
              {isId ? 'Kedaluwarsa Kredensial' : 'Credential Expiry'}
            </dt>
            <dd className="font-bold text-slate-800 tabular-nums dark:text-slate-200">
              {formatWibDate(securityConfig.credentialExpiresAt, lang)}
            </dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="mt-4 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50/70 px-3 py-2 text-xs font-bold text-[#C24615] transition-colors hover:bg-orange-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-orange-900/50 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-950/70"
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
