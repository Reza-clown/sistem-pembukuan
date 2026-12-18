import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, CheckCircle2, Lock, Mail } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuth } from '../context/authStore';
import {
  EMAIL_PATTERN,
  prefersReducedMotion,
  triggerFieldShake,
} from '../components/login/authMotion';

export default function ForgotPasswordPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const isId = lang === 'ID';
  const { resetPassword } = useAuth();
  const [resetEmail, setResetEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [submitState, setSubmitState] = useState('idle'); // 'idle' | 'loading' | 'done'
  const [resetSent, setResetSent] = useState(false);

  const emailWrapRef = useRef(null);
  const emailInputRef = useRef(null);
  const timersRef = useRef([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleForgotSubmit = async (event) => {
    event.preventDefault();
    if (submitState !== 'idle') return;

    const cleanEmail = resetEmail.trim();
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setEmailError(isId ? 'Email tidak valid' : 'Invalid email address');
      triggerFieldShake(emailWrapRef);
      emailInputRef.current?.focus();
      return;
    }

    setEmailError('');
    setResetEmail(cleanEmail);
    setSubmitState('loading');

    try {
      const result = await resetPassword(cleanEmail);
      if (!result?.ok) {
        setSubmitState('idle');
        setEmailError(
          isId
            ? result?.messageId || 'Gagal mengirim tautan reset kata sandi.'
            : result?.messageEn || 'Failed to send password reset link.',
        );
        triggerFieldShake(emailWrapRef);
        emailInputRef.current?.focus();
        return;
      }

      setSubmitState('done');
      const doneMs = prefersReducedMotion() ? 40 : 420;
      const t2 = window.setTimeout(() => {
        setResetSent(true);
        setSubmitState('idle');
      }, doneMs);
      timersRef.current.push(t2);
    } catch {
      setSubmitState('idle');
      setEmailError(
        isId
          ? 'Koneksi sedang bermasalah. Pastikan internet aktif lalu coba lagi.'
          : 'Connection issue. Please make sure your internet is active and try again.',
      );
      triggerFieldShake(emailWrapRef);
    }
  };

  return (
    <AuthLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
    >
      <div className="auth-card max-w-[430px] p-8 sm:p-10">
        {/* Lock Icon Badge */}
        <div className="login-stagger login-stagger-1 mb-6 flex justify-center">
          <div className="auth-lock-badge">
            <Lock className="h-7 w-7" aria-hidden="true" />
            <span className="auth-lock-dots" aria-hidden="true">
              ••••
            </span>
          </div>
        </div>

        {!resetSent ? (
          <>
            <div className="mb-6 text-center">
              <h1 className="login-stagger login-stagger-2 mb-2 text-2xl font-extrabold tracking-tight text-[var(--login-text)]">
                {isId ? 'Lupa kata sandi?' : 'Forgot password?'}
              </h1>
              <p className="login-stagger login-stagger-3 text-xs leading-relaxed text-[var(--login-muted)] sm:text-sm">
                {isId
                  ? 'Jangan khawatir, kami akan mengirimkan tautan reset agar Anda dapat kembali masuk.'
                  : "Don't worry, we'll send you a reset link so you can get back in."}
              </p>
            </div>

            <form onSubmit={handleForgotSubmit} noValidate>
              <div className="login-field-group login-stagger login-stagger-4">
                <div className="login-field-row">
                  <label htmlFor="forgot-email">
                    {isId ? 'Email terdaftar' : 'Registered email'} *
                  </label>
                </div>
                <div
                  ref={emailWrapRef}
                  className={`login-input-wrap${emailError ? ' is-error' : ''}`}
                >
                  <input
                    ref={emailInputRef}
                    id="forgot-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={resetEmail}
                    onChange={(event) => {
                      setResetEmail(event.target.value);
                      if (emailError) setEmailError('');
                    }}
                    placeholder="nama@pumpkinutfood.id"
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? 'forgot-email-error' : undefined}
                  />
                  <span className="login-input-icon" aria-hidden="true">
                    <Mail className="h-[18px] w-[18px]" />
                  </span>
                </div>
                <div
                  className={`login-err-collapse${emailError ? ' is-open' : ''}`}
                  aria-live="polite"
                >
                  <p id="forgot-email-error" className="login-err-text" role="alert">
                    {emailError}
                  </p>
                </div>
              </div>

              <div className="login-stagger login-stagger-5">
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
                  <span className="login-submit-label">
                    {isId ? 'Kirim tautan reset' : 'Send reset link'}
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
            </form>
          </>
        ) : (
          <div className="auth-success-panel py-4 text-center">
            <CheckCircle2
              className="auth-success-icon mx-auto mb-3 h-12 w-12"
              aria-hidden="true"
            />
            <h2 className="mb-1.5 text-lg font-extrabold text-[var(--login-text)]">
              {isId ? 'Tautan Terkirim!' : 'Reset Link Sent!'}
            </h2>
            <p className="mb-2 text-xs leading-relaxed text-[var(--login-muted)] sm:text-sm">
              {isId
                ? `Silakan periksa kotak masuk email ${resetEmail} untuk mengatur ulang kata sandi Anda.`
                : `Please check your inbox at ${resetEmail} to reset your password.`}
            </p>
          </div>
        )}

        <div className="login-stagger login-stagger-6 mt-6 text-center">
          <Link to="/login" className="auth-back-link">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isId ? 'Kembali ke halaman masuk' : 'Back to sign in page'}
            </span>
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
