import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye, EyeOff, Mail } from 'lucide-react';
import TopRightControls from '../common/TopRightControls';
import { translateErrorMessage } from '../../lib/supabaseClient';
import {
  EMAIL_PATTERN,
  prefersReducedMotion,
  triggerFieldShake,
} from './authMotion';

const COPY = {
  ID: {
    title: 'Selamat datang',
    subtitle: 'Masuk untuk mengelola pembukuan dan laporan keuangan toko Anda.',
    emailLabel: 'Email',
    emailPlaceholder: 'nama@pumpkinutfood.id',
    passwordLabel: 'Kata sandi',
    passwordPlaceholder: '••••••••',
    forgotPassword: 'Lupa kata sandi?',
    submit: 'Masuk ke Sistem',
    submittingLabel: 'Memproses masuk',
    successLabel: 'Berhasil masuk',
    helpPrompt: 'Mengalami kendala saat masuk?',
    contactAdmin: 'Hubungi admin',
    noAccountPrompt: 'Belum punya akun?',
    registerLink: 'Daftar akun',
    emailError: 'Email tidak valid',
    passwordError: 'Kata sandi minimal 6 karakter',
    showPassword: 'Tampilkan kata sandi',
    hidePassword: 'Sembunyikan kata sandi',
  },
  EN: {
    title: 'Welcome back',
    subtitle:
      'Sign in to manage your store bookkeeping and financial reports.',
    emailLabel: 'Email',
    emailPlaceholder: 'name@pumpkinutfood.id',
    passwordLabel: 'Password',
    passwordPlaceholder: '••••••••',
    forgotPassword: 'Forgot password?',
    submit: 'Sign in',
    submittingLabel: 'Signing in',
    successLabel: 'Signed in',
    helpPrompt: 'Having trouble signing in?',
    contactAdmin: 'Contact admin',
    noAccountPrompt: "Don't have an account?",
    registerLink: 'Create account',
    emailError: 'Invalid email address',
    passwordError: 'Password must be at least 6 characters',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
  },
};

export default function LoginForm({
  lang,
  setLang,
  darkMode,
  setDarkMode,
  onAuthenticate,
  onResendVerification,
  onAuthSuccess,
  externalAuthError = '',
  sessionNotice = '',
}) {
  const t = COPY[lang === 'EN' ? 'EN' : 'ID'];
  const isEn = lang === 'EN';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [authError, setAuthError] = useState('');
  const [softNotice, setSoftNotice] = useState('');
  const [canResendVerification, setCanResendVerification] = useState(false);
  const [resendState, setResendState] = useState({ status: 'idle', message: '' });
  const [dismissedExternalError, setDismissedExternalError] = useState('');
  const [submitState, setSubmitState] = useState('idle'); // 'idle' | 'loading' | 'done'

  const emailWrapRef = useRef(null);
  const passwordWrapRef = useRef(null);
  const emailInputRef = useRef(null);
  const passwordInputRef = useRef(null);
  const doneTimerRef = useRef(null);

  const displayedAuthError =
    authError ||
    (externalAuthError && externalAuthError !== dismissedExternalError
      ? externalAuthError
      : '');

  useEffect(() => {
    return () => {
      if (doneTimerRef.current) {
        window.clearTimeout(doneTimerRef.current);
      }
    };
  }, []);

  const handleEmailChange = (event) => {
    setEmail(event.target.value);
    if (emailError) setEmailError('');
    if (authError) setAuthError('');
    if (softNotice) {
      setSoftNotice('');
      setCanResendVerification(false);
      setResendState({ status: 'idle', message: '' });
    }
    if (externalAuthError) setDismissedExternalError(externalAuthError);
  };

  const handlePasswordChange = (event) => {
    setPassword(event.target.value);
    if (passwordError) setPasswordError('');
    if (authError) setAuthError('');
    if (softNotice) {
      setSoftNotice('');
      setCanResendVerification(false);
      setResendState({ status: 'idle', message: '' });
    }
    if (externalAuthError) setDismissedExternalError(externalAuthError);
  };

  const handleResendEmail = async () => {
    if (!onResendVerification || resendState.status === 'loading') return;
    const cleanEmail = email.trim().toLowerCase();
    setResendState({ status: 'loading', message: '' });
    const res = await onResendVerification(cleanEmail);
    if (res?.ok) {
      setResendState({
        status: 'sent',
        message: isEn ? res.messageEn : res.messageId,
      });
    } else {
      setResendState({
        status: 'error',
        message: isEn
          ? res?.messageEn || 'Unable to resend verification email right now.'
          : res?.messageId || 'Email verifikasi belum dapat dikirim saat ini.',
      });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitState !== 'idle') return;

    const trimmedEmail = email.trim();
    let hasInvalidField = false;

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError(t.emailError);
      triggerFieldShake(emailWrapRef);
      hasInvalidField = true;
    } else {
      setEmailError('');
    }

    if (password.length < 6) {
      setPasswordError(t.passwordError);
      triggerFieldShake(passwordWrapRef);
      hasInvalidField = true;
    } else {
      setPasswordError('');
    }

    if (hasInvalidField) {
      if (!EMAIL_PATTERN.test(trimmedEmail)) {
        emailInputRef.current?.focus();
      } else {
        passwordInputRef.current?.focus();
      }
      return;
    }

    setAuthError('');
    setSoftNotice('');
    setCanResendVerification(false);
    setResendState({ status: 'idle', message: '' });
    setSubmitState('loading');

    try {
      const result = await onAuthenticate({ email: trimmedEmail, password });
      if (!result?.ok) {
        setSubmitState('idle');
        const message = isEn ? result?.messageEn : result?.messageId;
        if (result?.reason === 'invalid_password') {
          setPasswordError(message || t.passwordError);
          triggerFieldShake(passwordWrapRef);
          passwordInputRef.current?.focus();
        } else if (result?.isSoftNotice) {
          setSoftNotice(message || '');
          setCanResendVerification(Boolean(result?.canResendVerification));
        } else {
          setAuthError(message || t.emailError);
          triggerFieldShake(emailWrapRef);
        }
        return;
      }

      setSubmitState('done');
      const delayMs = prefersReducedMotion() ? 60 : 550;
      doneTimerRef.current = window.setTimeout(() => {
        onAuthSuccess(result);
      }, delayMs);
    } catch (err) {
      setSubmitState('idle');
      setAuthError(
        isEn
          ? 'Unable to verify credentials right now.'
          : translateErrorMessage(err, {
              fallback: 'Tidak dapat memverifikasi akun saat ini.',
              context: 'Login Submit',
            }),
      );
    }
  };

  return (
    <section className="login-right">
      {/* Top-Right Language & Theme Controls */}
      <div className="login-tools">
        <TopRightControls
          lang={lang}
          setLang={setLang}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
        />
      </div>

      {/* Main Login Form */}
      <form className="login-form" onSubmit={handleSubmit} noValidate>
        <h1 className="login-title login-stagger login-stagger-1">{t.title}</h1>
        <p className="login-sub login-stagger login-stagger-2">{t.subtitle}</p>

        {(softNotice || sessionNotice) && !displayedAuthError && (
          <div className="login-info-banner" role="status" aria-live="polite">
            <p className="m-0">{softNotice || sessionNotice}</p>
            {canResendVerification && onResendVerification && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <button
                  type="button"
                  disabled={resendState.status === 'loading'}
                  onClick={handleResendEmail}
                  className="cursor-pointer bg-transparent p-0 text-xs font-bold underline underline-offset-2 transition-opacity hover:opacity-80 disabled:opacity-60"
                >
                  {resendState.status === 'loading'
                    ? isEn
                      ? 'Sending verification email...'
                      : 'Mengirim email verifikasi...'
                    : isEn
                      ? 'Resend verification email'
                      : 'Kirim ulang email verifikasi'}
                </button>
                {resendState.message && (
                  <span className="block w-full text-[11.5px] font-medium opacity-95">
                    {resendState.message}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {displayedAuthError && (
          <div className="login-alert" role="alert">
            {displayedAuthError}
          </div>
        )}

        {/* Email Field */}
        <div className="login-field-group login-stagger login-stagger-3">
          <div className="login-field-row">
            <label htmlFor="login-email">{t.emailLabel} *</label>
          </div>
          <div
            ref={emailWrapRef}
            className={`login-input-wrap${emailError ? ' is-error' : ''}`}
          >
            <input
              ref={emailInputRef}
              id="login-email"
              type="email"
              name="email"
              autoComplete="username"
              required
              value={email}
              onChange={handleEmailChange}
              placeholder={t.emailPlaceholder}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? 'login-email-error' : undefined}
            />
            <span className="login-input-icon" aria-hidden="true">
              <Mail className="h-[18px] w-[18px]" />
            </span>
          </div>
          <div
            className={`login-err-collapse${emailError ? ' is-open' : ''}`}
            aria-live="polite"
          >
            <p id="login-email-error" className="login-err-text" role="alert">
              {emailError}
            </p>
          </div>
        </div>

        {/* Password Field */}
        <div className="login-field-group login-stagger login-stagger-4">
          <div className="login-field-row">
            <label htmlFor="login-password">{t.passwordLabel} *</label>
            <Link to="/forgot-password">{t.forgotPassword}</Link>
          </div>
          <div
            ref={passwordWrapRef}
            className={`login-input-wrap${passwordError ? ' is-error' : ''}`}
          >
            <input
              ref={passwordInputRef}
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={handlePasswordChange}
              placeholder={t.passwordPlaceholder}
              className="pr-11"
              aria-invalid={Boolean(passwordError)}
              aria-describedby={
                passwordError ? 'login-password-error' : undefined
              }
            />
            <button
              type="button"
              className={`login-eye-btn${showPassword ? ' is-visible' : ''} relative z-10 shrink-0`}
              onClick={(event) => {
                event.preventDefault();
                setShowPassword((prev) => !prev);
              }}
              aria-pressed={showPassword}
              aria-label={showPassword ? t.hidePassword : t.showPassword}
            >
              {showPassword ? (
                <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
          <div
            className={`login-err-collapse${passwordError ? ' is-open' : ''}`}
            aria-live="polite"
          >
            <p id="login-password-error" className="login-err-text" role="alert">
              {passwordError}
            </p>
          </div>
        </div>

        {/* Submit Button */}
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
            <span className="login-submit-label">{t.submit}</span>
            <span
              className="login-submit-spinner"
              aria-label={
                submitState === 'loading' ? t.submittingLabel : undefined
              }
              aria-hidden={submitState !== 'loading'}
            >
              <span className="login-spinner-ring" />
            </span>
            <span
              className="login-submit-check"
              aria-label={submitState === 'done' ? t.successLabel : undefined}
              aria-hidden={submitState !== 'done'}
            >
              <Check className="h-5 w-5" strokeWidth={3} />
            </span>
          </button>
        </div>

        {/* Footer Help & Register Links */}
        <p className="login-help login-stagger login-stagger-6">
          {t.noAccountPrompt}{' '}
          <Link to="/register">{t.registerLink}</Link>
          <span className="mx-1.5 opacity-50">•</span>
          {t.helpPrompt}{' '}
          <Link to="/contact-admin">{t.contactAdmin}</Link>
        </p>
      </form>
    </section>
  );
}
