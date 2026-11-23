import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, ChevronLeft, Loader2, Send } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import InputField from '../components/InputField';
import InventoryModalShell from '../components/inventory/InventoryModalShell';
import { submitExternalContactTicket } from '../services/helpCenterService';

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [submittedTicketId, setSubmittedTicketId] = useState('');
  const [policyModal, setPolicyModal] = useState(null);

  const handleChange = (field) => (e) => {
    setContactForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errorMessage) setErrorMessage('');
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');
    setIsSubmitting(true);
    try {
      const res = await submitExternalContactTicket(contactForm, lang);
      setSubmittedTicketId(res.ticket.id);
    } catch (err) {
      const firstError = err?.fieldErrors
        ? Object.values(err.fieldErrors)[0]
        : err?.message;
      setErrorMessage(
        firstError ||
          (isId
            ? 'Periksa kembali kelengkapan nama, email, subjek, dan pesan Anda.'
            : 'Please verify your name, email, subject, and message.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const policyContent = {
    terms: {
      title: isId ? 'Ketentuan Penggunaan Dukungan' : 'Support Terms of Use',
      body: isId
        ? 'Laporan yang dikirim melalui halaman ini otomatis tercatat sebagai tiket resmi di menu Pusat Bantuan Gerai Produksi Khas Cepu. Sertakan kronologi yang jelas dan hindari menuliskan kata sandi atau kredensial rahasia di dalam isi pesan.'
        : 'Messages submitted here are logged as official tickets in the Khas Cepu Help Center. Include clear context and avoid sharing account passwords or credentials.',
    },
    privacy: {
      title: isId ? 'Kebijakan Privasi Lokal' : 'Local Privacy Policy',
      body: isId
        ? 'Nama, alamat email, dan rincian tiket disimpan di penyimpanan lokal aplikasi pada mode frontend ini untuk keperluan pelacakan oleh admin gerai serta dapat dicadangkan lewat menu Pengaturan Gerai.'
        : 'Reporter name, email, and ticket details are stored locally in this frontend demo for outlet admin follow-up and backup export.',
    },
  };

  return (
    <AuthLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
    >
      <div className="w-full max-w-[460px]">
        <Link
          to="/login"
          className="mb-4 inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-[var(--app-primary-accent)] hover:underline"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>{isId ? 'Kembali ke Masuk' : 'Back to Sign In'}</span>
        </Link>

        <div className="rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-7 shadow-sm transition-colors sm:p-9">
          <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-primary-accent)]">
            PUMPKINUTFOOD FINANCE
          </p>

          <h1 className="mb-1.5 text-2xl font-extrabold text-[var(--app-text-primary)]">
            {isId ? 'Hubungi Admin' : 'Contact Admin'}
          </h1>
          <p className="mb-6 text-xs leading-relaxed text-[var(--app-text-secondary)]">
            {isId
              ? 'Tulis pesan kepada admin Pumpkinutfood Finance. Pesan Anda langsung tercatat ke daftar tiket di Pusat Bantuan gerai.'
              : 'Write a message to Pumpkinutfood Finance admin. Submissions are tracked directly in the outlet Help Center ticket list.'}
          </p>

          {!submittedTicketId ? (
            <form onSubmit={handleContactSubmit} noValidate className="space-y-4">
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <InputField
                label={isId ? 'Nama' : 'Name'}
                required
                darkMode={darkMode}
                type="text"
                value={contactForm.nama}
                onChange={handleChange('nama')}
                placeholder={
                  isId
                    ? 'Nama lengkap penanggung jawab gerai'
                    : 'Full name of outlet person in charge'
                }
              />

              <InputField
                label="Email"
                required
                darkMode={darkMode}
                type="email"
                value={contactForm.email}
                onChange={handleChange('email')}
                placeholder="email@domain.com"
              />

              <InputField
                label={isId ? 'Subjek' : 'Subject'}
                required
                darkMode={darkMode}
                type="text"
                value={contactForm.subjek}
                onChange={handleChange('subjek')}
                placeholder={
                  isId
                    ? 'Contoh: Kendala Akses Akun / Pengaturan Jam Kasir'
                    : 'Example: Account Access Issue / Cashier Hours Setup'
                }
              />

              <InputField
                as="textarea"
                rows={4}
                label={isId ? 'Pesan' : 'Message'}
                required
                darkMode={darkMode}
                value={contactForm.pesan}
                onChange={handleChange('pesan')}
                placeholder={
                  isId
                    ? 'Jelaskan kebutuhan atau detail permasalahan Anda (min. 15 karakter)...'
                    : 'Describe your needs or issue details (min. 15 chars)...'
                }
              />

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] py-3 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {isSubmitting
                    ? isId
                      ? 'Mengirim pesan...'
                      : 'Sending message...'
                    : isId
                      ? 'Kirim pesan ke admin'
                      : 'Send message to admin'}
                </span>
              </button>

              <p className="pt-1 text-center text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                {isId ? 'Dengan mengirim pesan, Anda menyetujui ' : 'By submitting, you agree to our '}
                <button
                  type="button"
                  onClick={() => setPolicyModal('terms')}
                  className="font-semibold text-[var(--app-primary-accent)] hover:underline"
                >
                  {isId ? 'Ketentuan Penggunaan' : 'Terms of Use'}
                </button>
                {isId ? ' dan ' : ' and '}
                <button
                  type="button"
                  onClick={() => setPolicyModal('privacy')}
                  className="font-semibold text-[var(--app-primary-accent)] hover:underline"
                >
                  {isId ? 'Kebijakan Privasi' : 'Privacy Policy'}
                </button>
                .
              </p>
            </form>
          ) : (
            <div className="py-6 text-center">
              <CheckCircle2
                className="mx-auto mb-3 h-12 w-12 text-[var(--app-success-text)]"
                aria-hidden="true"
              />
              <h2 className="mb-1 text-lg font-bold text-[var(--app-text-primary)]">
                {isId ? 'Pesan Terkirim!' : 'Message Sent!'}
              </h2>
              <p className="mb-3 inline-block rounded-lg border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-1 font-mono text-xs font-bold text-[var(--app-primary-accent)]">
                {submittedTicketId}
              </p>
              <p className="mb-5 text-xs leading-relaxed text-[var(--app-text-secondary)]">
                {isId ? (
                  <>
                    Terima kasih, <strong>{contactForm.nama}</strong>. Tiket Anda sudah tercatat dan balasan akan diarahkan ke{' '}
                    <strong>{contactForm.email}</strong>.
                  </>
                ) : (
                  <>
                    Thank you, <strong>{contactForm.nama}</strong>. Your ticket has been logged and replies will be sent to{' '}
                    <strong>{contactForm.email}</strong>.
                  </>
                )}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex min-h-[42px] items-center rounded-xl bg-[var(--app-primary)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--app-primary-hover)]"
                >
                  {isId ? 'Kembali ke Halaman Masuk' : 'Back to Sign In'}
                </Link>
                <Link
                  to="/pusat-bantuan"
                  state={{ initialTab: 'tickets' }}
                  className="inline-flex min-h-[42px] items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-5 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
                >
                  {isId ? 'Lihat di Pusat Bantuan' : 'View in Help Center'}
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
