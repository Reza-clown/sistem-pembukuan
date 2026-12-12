import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  Mail,
  Send,
  User,
} from 'lucide-react';
import { translateErrorMessage } from '../lib/supabaseClient';
import AuthLayout from '../components/AuthLayout';
import InventoryModalShell from '../components/inventory/InventoryModalShell';
import {
  prefersReducedMotion,
  triggerFieldShake,
} from '../components/login/authMotion';
import { submitExternalContactTicket } from '../services/helpCenterService';
import { validateSupportTicketForm } from '../utils/helpCenterValidation';

function mapServerErrorsToFields(fieldErrors = {}) {
  return {
    nama: fieldErrors.reporterName || '',
    email: fieldErrors.reporterEmail || '',
    subjek: fieldErrors.subject || '',
    pesan: fieldErrors.description || '',
  };
}

export default function ContactAdminPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const isId = lang === 'ID';
  const [contactForm, setContactForm] = useState({
    nama: '',
    email: '',
    subjek: '',
    pesan: '',
  });
  const [fieldErrors, setFieldErrors] = useState({
    nama: '',
    email: '',
    subjek: '',
    pesan: '',
  });
  const [submitState, setSubmitState] = useState('idle'); // 'idle' | 'loading' | 'done'
  const [errorMessage, setErrorMessage] = useState('');
  const [submittedTicketId, setSubmittedTicketId] = useState('');
  const [policyModal, setPolicyModal] = useState(null);

  const wrapRefs = useRef({});
  const inputRefs = useRef({});
  const doneTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (doneTimerRef.current) {
        window.clearTimeout(doneTimerRef.current);
      }
    };
  }, []);

  const handleChange = (field) => (event) => {
    setContactForm((prev) => ({ ...prev, [field]: event.target.value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (errorMessage) setErrorMessage('');
  };

  const applyFieldErrors = (mappedErrors) => {
    setFieldErrors(mappedErrors);
    const orderedKeys = ['nama', 'email', 'subjek', 'pesan'];
    let firstInvalid = null;
    orderedKeys.forEach((key) => {
      if (mappedErrors[key]) {
        triggerFieldShake({ current: wrapRefs.current[key] });
        if (!firstInvalid) firstInvalid = key;
      }
    });
    if (firstInvalid) {
      inputRefs.current[firstInvalid]?.focus();
    }
  };

  const handleContactSubmit = async (event) => {
    event.preventDefault();
    if (submitState !== 'idle') return;

    const validation = validateSupportTicketForm(
      {
        category: 'account_access',
        priority: 'normal',
        reporterName: contactForm.nama,
        reporterEmail: contactForm.email,
        subject: contactForm.subjek,
        description: contactForm.pesan,
      },
      lang,
    );

    if (!validation.isValid) {
      applyFieldErrors(mapServerErrorsToFields(validation.errors));
      return;
    }

    setErrorMessage('');
    setFieldErrors({ nama: '', email: '', subjek: '', pesan: '' });
    setSubmitState('loading');

    try {
      const res = await submitExternalContactTicket(contactForm, lang);
      setSubmitState('done');
      const delayMs = prefersReducedMotion() ? 40 : 520;
      doneTimerRef.current = window.setTimeout(() => {
        setSubmittedTicketId(res.ticket.id);
        setSubmitState('idle');
      }, delayMs);
    } catch (err) {
      setSubmitState('idle');
      if (err?.fieldErrors) {
        applyFieldErrors(mapServerErrorsToFields(err.fieldErrors));
      } else {
        setErrorMessage(
          translateErrorMessage(err, {
            fallback:
              'Periksa kembali kelengkapan nama, email, subjek, dan pesan Anda.',
            context: 'Contact Admin Submit',
          }),
        );
      }
    }
  };

  const policyContent = {
    terms: {
      title: isId ? 'Ketentuan Penggunaan Dukungan' : 'Support Terms of Use',
      body: isId
        ? 'Laporan yang dikirim melalui halaman ini otomatis tercatat sebagai pesan dukungan resmi untuk admin Toko PumpkinutFood Khas Cepu. Sertakan kronologi yang jelas dan hindari menuliskan kata sandi atau kredensial rahasia di dalam isi pesan.'
        : 'Messages submitted here are logged as official support requests for the Khas Cepu store admin. Include clear context and avoid sharing account passwords or credentials.',
    },
    privacy: {
      title: isId ? 'Kebijakan Privasi Lokal' : 'Local Privacy Policy',
      body: isId
        ? 'Nama, alamat email, dan rincian pesan disimpan di penyimpanan lokal aplikasi pada mode frontend ini untuk keperluan tindak lanjut oleh admin toko serta dapat dicadangkan lewat menu Pengaturan Toko.'
        : 'Reporter name, email, and message details are stored locally in this frontend demo for store admin follow-up and backup export.',
    },
  };

  return (
    <AuthLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
    >
      <div className="w-full max-w-[470px]">
        <Link
          to="/login"
          className="auth-back-link login-stagger login-stagger-1 mb-4 min-h-[36px]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>{isId ? 'Kembali ke Masuk' : 'Back to Sign In'}</span>
        </Link>

        <div className="auth-card p-7 sm:p-9">
          <p className="login-stagger login-stagger-1 mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--login-link)]">
            PUMPKINUTFOOD FINANCE
          </p>

          <h1 className="login-stagger login-stagger-2 mb-1.5 text-2xl font-extrabold tracking-tight text-[var(--login-text)]">
            {isId ? 'Hubungi Admin' : 'Contact Admin'}
          </h1>
          <p className="login-stagger login-stagger-3 mb-6 text-xs leading-relaxed text-[var(--login-muted)] sm:text-sm">
            {isId
              ? 'Tulis pesan kepada admin PumpkinutFood Finance untuk bantuan akses akun atau kendala operasional toko.'
              : 'Write a message to PumpkinutFood Finance admin for account access help or store operational issues.'}
          </p>

          {!submittedTicketId ? (
            <form onSubmit={handleContactSubmit} noValidate>
              {errorMessage && (
                <div className="login-alert flex items-start gap-2" role="alert">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Name */}
              <div className="login-field-group login-stagger login-stagger-3">
                <div className="login-field-row">
                  <label htmlFor="contact-nama">
                    {isId ? 'Nama' : 'Name'} *
                  </label>
                </div>
                <div
                  ref={(el) => {
                    wrapRefs.current.nama = el;
                  }}
                  className={`login-input-wrap${fieldErrors.nama ? ' is-error' : ''}`}
                >
                  <input
                    ref={(el) => {
                      inputRefs.current.nama = el;
                    }}
                    id="contact-nama"
                    type="text"
                    required
                    value={contactForm.nama}
                    onChange={handleChange('nama')}
                    placeholder={
                      isId
                        ? 'Nama lengkap penanggung jawab toko'
                        : 'Full name of store person in charge'
                    }
                    aria-invalid={Boolean(fieldErrors.nama)}
                    aria-describedby={
                      fieldErrors.nama ? 'contact-nama-error' : undefined
                    }
                  />
                  <span className="login-input-icon" aria-hidden="true">
                    <User className="h-[18px] w-[18px]" />
                  </span>
                </div>
                <div
                  className={`login-err-collapse${fieldErrors.nama ? ' is-open' : ''}`}
                  aria-live="polite"
                >
                  <p id="contact-nama-error" className="login-err-text" role="alert">
                    {fieldErrors.nama}
                  </p>
                </div>
              </div>

              {/* Email */}
              <div className="login-field-group login-stagger login-stagger-4">
                <div className="login-field-row">
                  <label htmlFor="contact-email">Email *</label>
                </div>
                <div
                  ref={(el) => {
                    wrapRefs.current.email = el;
                  }}
                  className={`login-input-wrap${fieldErrors.email ? ' is-error' : ''}`}
                >
                  <input
                    ref={(el) => {
                      inputRefs.current.email = el;
                    }}
                    id="contact-email"
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={handleChange('email')}
                    placeholder="email@domain.com"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={
                      fieldErrors.email ? 'contact-email-error' : undefined
                    }
                  />
                  <span className="login-input-icon" aria-hidden="true">
                    <Mail className="h-[18px] w-[18px]" />
                  </span>
                </div>
                <div
                  className={`login-err-collapse${fieldErrors.email ? ' is-open' : ''}`}
                  aria-live="polite"
                >
                  <p id="contact-email-error" className="login-err-text" role="alert">
                    {fieldErrors.email}
                  </p>
                </div>
              </div>

              {/* Subject */}
              <div className="login-field-group login-stagger login-stagger-5">
                <div className="login-field-row">
                  <label htmlFor="contact-subjek">
                    {isId ? 'Subjek' : 'Subject'} *
                  </label>
                </div>
                <div
                  ref={(el) => {
                    wrapRefs.current.subjek = el;
                  }}
                  className={`login-input-wrap${fieldErrors.subjek ? ' is-error' : ''}`}
                >
                  <input
                    ref={(el) => {
                      inputRefs.current.subjek = el;
                    }}
                    id="contact-subjek"
                    type="text"
                    required
                    value={contactForm.subjek}
                    onChange={handleChange('subjek')}
                    placeholder={
                      isId
                        ? 'Contoh: Kendala Akses Akun / Pengaturan Jam Kasir'
                        : 'Example: Account Access Issue / Cashier Hours Setup'
                    }
                    aria-invalid={Boolean(fieldErrors.subjek)}
                    aria-describedby={
                      fieldErrors.subjek ? 'contact-subjek-error' : undefined
                    }
                  />
                </div>
                <div
                  className={`login-err-collapse${fieldErrors.subjek ? ' is-open' : ''}`}
                  aria-live="polite"
                >
                  <p id="contact-subjek-error" className="login-err-text" role="alert">
                    {fieldErrors.subjek}
                  </p>
                </div>
              </div>

              {/* Message */}
              <div className="login-field-group login-stagger login-stagger-6">
                <div className="login-field-row">
                  <label htmlFor="contact-pesan">
                    {isId ? 'Pesan' : 'Message'} *
                  </label>
                </div>
                <div
                  ref={(el) => {
                    wrapRefs.current.pesan = el;
                  }}
                  className={`login-input-wrap${fieldErrors.pesan ? ' is-error' : ''}`}
                >
                  <textarea
                    ref={(el) => {
                      inputRefs.current.pesan = el;
                    }}
                    id="contact-pesan"
                    rows={4}
                    required
                    value={contactForm.pesan}
                    onChange={handleChange('pesan')}
                    placeholder={
                      isId
                        ? 'Jelaskan kebutuhan atau detail permasalahan Anda (min. 15 karakter)...'
                        : 'Describe your needs or issue details (min. 15 chars)...'
                    }
                    aria-invalid={Boolean(fieldErrors.pesan)}
                    aria-describedby={
                      fieldErrors.pesan ? 'contact-pesan-error' : undefined
                    }
                  />
                </div>
                <div
                  className={`login-err-collapse${fieldErrors.pesan ? ' is-open' : ''}`}
                  aria-live="polite"
                >
                  <p id="contact-pesan-error" className="login-err-text" role="alert">
                    {fieldErrors.pesan}
                  </p>
                </div>
              </div>

              {/* Submit Button */}
              <div className="login-stagger login-stagger-7">
                <button
                  type="submit"
                  disabled={submitState !== 'idle'}
                  aria-busy={submitState === 'loading'}
                  className={`login-submit${
                    submitState === 'loading'
                      ? ' is-loading'
                      : submitState === 'done'
                        ? ' is-done'
                        : ''
                  }`}
                >
                  <span className="login-submit-hover-layer" aria-hidden="true" />
                  <span className="login-submit-label inline-flex items-center justify-center gap-2 font-semibold tracking-normal leading-none">
                    <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">
                      {isId ? 'Kirim pesan ke admin' : 'Send message to admin'}
                    </span>
                  </span>
                  <span
                    className="login-submit-spinner"
                    aria-hidden={submitState !== 'loading'}
                  >
                    <span className="login-spinner-ring" />
                  </span>
                  <span
                    className="login-submit-check"
                    aria-hidden={submitState !== 'done'}
                  >
                    <Check className="h-5 w-5" strokeWidth={3} />
                  </span>
                </button>
              </div>

              <p className="login-stagger login-stagger-8 pt-4 text-center text-[11px] leading-relaxed text-[var(--login-muted)]">
                {isId
                  ? 'Dengan mengirim pesan, Anda menyetujui '
                  : 'By submitting, you agree to our '}
                <button
                  type="button"
                  onClick={() => setPolicyModal('terms')}
                  className="font-semibold text-[var(--login-link)] hover:underline"
                >
                  {isId ? 'Ketentuan Penggunaan' : 'Terms of Use'}
                </button>
                {isId ? ' dan ' : ' and '}
                <button
                  type="button"
                  onClick={() => setPolicyModal('privacy')}
                  className="font-semibold text-[var(--login-link)] hover:underline"
                >
                  {isId ? 'Kebijakan Privasi' : 'Privacy Policy'}
                </button>
                .
              </p>
            </form>
          ) : (
            <div className="auth-success-panel py-6 text-center">
              <CheckCircle2
                className="auth-success-icon mx-auto mb-3 h-12 w-12"
                aria-hidden="true"
              />
              <h2 className="mb-1 text-lg font-extrabold text-[var(--login-text)]">
                {isId ? 'Pesan Terkirim!' : 'Message Sent!'}
              </h2>
              <p className="mb-3 inline-block rounded-lg border border-[var(--login-hd-border)] bg-[var(--login-hd-bg)] px-3 py-1 font-mono text-xs font-bold text-[var(--login-link)]">
                {submittedTicketId}
              </p>
              <p className="mb-5 text-xs leading-relaxed text-[var(--login-muted)]">
                {isId ? (
                  <>
                    Terima kasih, <strong>{contactForm.nama}</strong>. Pesan
                    Anda telah diteruskan ke admin toko dan balasan akan
                    diarahkan ke <strong>{contactForm.email}</strong>.
                  </>
                ) : (
                  <>
                    Thank you, <strong>{contactForm.nama}</strong>. Your message
                    has been forwarded to the store admin and replies will be
                    sent to <strong>{contactForm.email}</strong>.
                  </>
                )}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex min-h-[42px] items-center rounded-xl bg-[var(--login-brand)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--login-brand-dark)]"
                >
                  {isId ? 'Kembali ke Halaman Masuk' : 'Back to Sign In'}
                </Link>
                <Link
                  to="/pusat-bantuan"
                  className="inline-flex min-h-[42px] items-center rounded-xl border border-[var(--login-line)] bg-[var(--login-field)] px-5 py-2 text-xs font-semibold text-[var(--login-text)] transition-colors hover:border-[var(--login-brand)]"
                >
                  {isId ? 'Buka Pusat Bantuan' : 'Open Help Center'}
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      {policyModal && policyContent[policyModal] && (
        <InventoryModalShell
          titleId="contact-policy-modal-title"
          title={policyContent[policyModal].title}
          maxWidthClass="max-w-md"
          onClose={() => setPolicyModal(null)}
        >
          <div className="space-y-4 text-xs text-[var(--app-text-secondary)]">
            <p className="leading-relaxed">{policyContent[policyModal].body}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="min-h-[40px] rounded-xl bg-[var(--app-primary)] px-4 py-2 font-bold text-white hover:bg-[var(--app-primary-hover)]"
              >
                {isId ? 'Tutup' : 'Close'}
              </button>
            </div>
          </div>
        </InventoryModalShell>
      )}
    </AuthLayout>
  );
}
