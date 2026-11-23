import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, ArrowLeft, CheckCircle2 } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import InputField from '../components/InputField';

export default function ForgotPasswordPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const handleForgotSubmit = (e) => {
    e.preventDefault();
    if (!resetEmail) return;
    setResetSent(true);
  };

  return (
    <AuthLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
    >
      <div className="w-full max-w-[420px] rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-8 shadow-sm transition-colors sm:p-10">
        {/* Icon */}
        <div className="mb-6 flex justify-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <Lock className="h-7 w-7" aria-hidden="true" />
            <span className="absolute -bottom-1.5 right-1.5 rounded-full bg-[var(--app-primary)] px-1.5 py-0.5 text-[9px] font-black text-white shadow-2xs">
              ••••
            </span>
          </div>
        </div>

        {!resetSent ? (
          <>
            <div className="mb-6 text-center">
              <h1 className="mb-2 text-2xl font-extrabold text-[var(--app-text-primary)]">
                {lang === 'ID' ? 'Lupa kata sandi?' : 'Forgot password?'}
              </h1>
              <p className="text-xs leading-relaxed text-[var(--app-text-secondary)] sm:text-sm">
                {lang === 'ID'
                  ? 'Jangan khawatir, kami akan mengirimkan tautan reset agar Anda dapat kembali masuk.'
                  : "Don't worry, we'll send you a reset link so you can get back in."}
              </p>
            </div>

            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <InputField
                label={lang === 'ID' ? 'Email terdaftar' : 'Registered email'}
                type="email"
                required
                darkMode={darkMode}
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="nama@pumpkinutfood.id"
              />

              <button
                type="submit"
                className="w-full min-h-[44px] cursor-pointer rounded-xl bg-[var(--app-primary)] py-3 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-[var(--app-primary-hover)]"
              >
                {lang === 'ID' ? 'Kirim tautan reset' : 'Send reset link'}
              </button>
            </form>
          </>
        ) : (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-[var(--app-success-text)]" aria-hidden="true" />
            <h2 className="mb-1 text-lg font-bold text-[var(--app-text-primary)]">
              {lang === 'ID' ? 'Tautan Terkirim!' : 'Reset Link Sent!'}
            </h2>
            <p className="mb-4 text-xs text-[var(--app-text-secondary)]">
              {lang === 'ID'
                ? `Silakan periksa kotak masuk email ${resetEmail} untuk mengatur ulang kata sandi Anda.`
                : `Please check your inbox at ${resetEmail} to reset your password.`}
            </p>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {lang === 'ID'
                ? 'Kembali ke halaman masuk'
                : 'Back to sign in page'}
            </span>
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}