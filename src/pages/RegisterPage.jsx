import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
  Store,
  User,
  UserPlus,
} from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuth } from '../context/authStore';
import { getDefaultLandingRoute } from '../constants/permissions';
import { getStoreProfileSummary } from '../services/permissionService';
import { translateErrorMessage } from '../lib/supabaseClient';
import {
  EMAIL_PATTERN,
  prefersReducedMotion,
  triggerFieldShake,
} from '../components/login/authMotion';

const ROLE_SIGNUP_OPTIONS = [
  { id: 'cashier', labelId: 'Kasir (Operasional POS)', labelEn: 'Cashier (POS Operations)' },
];

function resolveStoreDisplayName(storeSettings) {
  const fromContext =
    storeSettings?.profile?.displayName || storeSettings?.profile?.name;
  if (fromContext && String(fromContext).trim()) {
    return String(fromContext).trim();
  }
  try {
    const raw = window.localStorage.getItem('pumpkinut_outlet_settings_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      const cachedName = parsed?.profile?.displayName || parsed?.profile?.name;
      if (cachedName && String(cachedName).trim()) {
        return String(cachedName).trim();
      }
    }
  } catch {
    // Ignore storage read errors.
  }
  return getStoreProfileSummary().displayName || 'PumpkinutFood Khas Cepu';
}

export default function RegisterPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const isId = lang === 'ID';
  const navigate = useNavigate();
  const { signUp, resendVerificationEmail, storeSettings } = useAuth();
  const [resendFeedback, setResendFeedback] = useState({ status: 'idle', message: '' });
  const storeDisplayName = useMemo(
    () => resolveStoreDisplayName(storeSettings),
    [storeSettings],
  );

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState('cashier');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitState, setSubmitState] = useState('idle'); // 'idle' | 'loading' | 'done'
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState('');

  const nameWrapRef = useRef(null);
  const emailWrapRef = useRef(null);
  const passwordWrapRef = useRef(null);
  const confirmWrapRef = useRef(null);
  const doneTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (doneTimerRef.current) {
        window.clearTimeout(doneTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitState !== 'idle') return;

    const cleanName = fullName.trim().replace(/\s+/g, ' ');
    const cleanEmail = email.trim().toLowerCase();
    const nextErrors = {};

    if (cleanName.length < 2) {
      nextErrors.fullName = isId
        ? 'Nama lengkap minimal 2 karakter'
        : 'Full name must be at least 2 characters';
      triggerFieldShake(nameWrapRef);
    }

    if (!EMAIL_PATTERN.test(cleanEmail)) {
      nextErrors.email = isId
        ? 'Format alamat email tidak valid.'
        : 'Invalid email address format.';
      triggerFieldShake(emailWrapRef);
    } else {
      const [localPart = '', domainPart = ''] = cleanEmail.split('@');
      if (domainPart === 'gmail.com' && localPart.length < 6) {
        nextErrors.email = isId
          ? 'Username Gmail minimal 6 karakter (contoh: sitikasir@gmail.com). Gunakan alamat email aktif yang valid.'
          : 'Gmail username must be at least 6 characters (e.g., sitikasir@gmail.com). Use a valid active email address.';
        triggerFieldShake(emailWrapRef);
      }
    }

    if (password.length < 6) {
      nextErrors.password = isId
        ? 'Kata sandi minimal 6 karakter'
        : 'Password must be at least 6 characters';
      triggerFieldShake(passwordWrapRef);
    }

    if (confirmPassword !== password) {
      nextErrors.confirmPassword = isId
        ? 'Konfirmasi kata sandi tidak cocok'
        : 'Password confirmation does not match';
      triggerFieldShake(confirmWrapRef);
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitError('');
    setSubmitState('loading');

    try {
      const res = await signUp({
        fullName: cleanName,
        email: cleanEmail,
        password,
        roleId,
      });

      if (!res?.ok) {
        if (import.meta.env.DEV) {
          console.error('[RegisterPage] signUp returned error:', res);
        }
        setSubmitState('idle');
        setSubmitError(
          isId
            ? res?.messageId || 'Pendaftaran akun gagal.'
            : res?.messageEn || 'Account registration failed.',
        );
        return;
      }

      setSubmitState('done');
      const delayMs = prefersReducedMotion() ? 60 : 450;

      if (res.requiresEmailConfirmation) {
        doneTimerRef.current = window.setTimeout(() => {
          setPendingConfirmEmail(cleanEmail);
          setSubmitState('idle');
        }, delayMs);
        return;
      }

      const targetRoute = getDefaultLandingRoute(
        res.user?.role || 'cashier',
        res.permissions || null,
      );
      doneTimerRef.current = window.setTimeout(() => {
        navigate(targetRoute, { replace: true });
      }, delayMs);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('[RegisterPage] signUp exception:', {
          code: err?.code ?? null,
          status: err?.status ?? null,
          message: err?.message ?? String(err),
          details: err?.details ?? null,
          stack: err?.stack ?? null,
        });
      }
      setSubmitState('idle');
      setSubmitError(
        isId
          ? translateErrorMessage(err, {
              fallback:
                'Koneksi sedang bermasalah. Pastikan internet aktif lalu coba lagi.',
              context: 'RegisterPage Submit',
            })
          : 'Connection issue. Please make sure your internet is active and try again.',
      );
    }
  };

  return (
    <AuthLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
    >
      <div className="auth-card max-w-[460px] p-8 sm:p-10">
        {!pendingConfirmEmail ? (
          <>
            <div className="mb-6">
              <div className="login-stagger login-stagger-1 mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--login-brand-light)] text-[var(--login-brand)]">
                <UserPlus className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="login-stagger login-stagger-1 mb-1.5 text-2xl font-extrabold tracking-tight text-[var(--login-text)]">
                {isId ? 'Daftar Akun Sistem' : 'Create System Account'}
              </h1>
              <p className="login-stagger login-stagger-2 text-xs leading-relaxed text-[var(--login-muted)] sm:text-sm">
                {isId
                  ? 'Buat akun login toko untuk terhubung otomatis ke profil dan hak akses sistem.'
                  : 'Create a store login account synced with database profiles and permissions.'}
              </p>
            </div>

            {submitError && (
              <div className="login-alert mb-4" role="alert">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {/* Full Name */}
              <div className="login-field-group login-stagger login-stagger-2 mb-0">
                <div className="login-field-row">
                  <label htmlFor="register-fullname">
                    {isId ? 'Nama lengkap' : 'Full name'} *
                  </label>
                </div>
                <div
                  ref={nameWrapRef}
                  className={`login-input-wrap${errors.fullName ? ' is-error' : ''}`}
                >
                  <input
                    id="register-fullname"
                    type="text"
                    autoComplete="name"
                    placeholder={isId ? 'Nama lengkap Anda' : 'Your full name'}
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (errors.fullName) setErrors((p) => ({ ...p, fullName: '' }));
                    }}
                    aria-invalid={Boolean(errors.fullName)}
                  />
                  <span className="login-input-icon" aria-hidden="true">
                    <User className="h-[18px] w-[18px]" />
                  </span>
                </div>
                <div className={`login-err-collapse${errors.fullName ? ' is-open' : ''}`}>
                  <p className="login-err-text" role="alert">
                    {errors.fullName}
                  </p>
                </div>
              </div>

              {/* Email */}
              <div className="login-field-group login-stagger login-stagger-3 mb-0">
                <div className="login-field-row">
                  <label htmlFor="register-email">Email *</label>
                </div>
                <div
                  ref={emailWrapRef}
                  className={`login-input-wrap${errors.email ? ' is-error' : ''}`}
                >
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@pumpkinutfood.id"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((p) => ({ ...p, email: '' }));
                    }}
                    aria-invalid={Boolean(errors.email)}
                  />
                  <span className="login-input-icon" aria-hidden="true">
                    <Mail className="h-[18px] w-[18px]" />
                  </span>
                </div>
                <div className={`login-err-collapse${errors.email ? ' is-open' : ''}`}>
                  <p className="login-err-text" role="alert">
                    {errors.email}
                  </p>
                </div>
              </div>

              {/* Store & Role */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 login-stagger login-stagger-3">
                <div>
                  <label
                    htmlFor="register-store"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--login-text)]"
                  >
                    <Store className="h-3.5 w-3.5 text-[var(--login-muted)]" aria-hidden="true" />
                    <span>{isId ? 'Toko' : 'Store'}</span>
                  </label>
                  <input
                    id="register-store"
                    type="text"
                    readOnly
                    value={storeDisplayName}
                    className="h-11 w-full rounded-xl border border-[var(--login-input-border)] bg-[var(--login-input-bg)] px-3 text-xs font-semibold text-[var(--login-muted)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="register-role"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--login-text)]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--login-muted)]" aria-hidden="true" />
                    <span>{isId ? 'Peran Awal' : 'Initial Role'}</span>
                  </label>
                  <select
                    id="register-role"
                    value={roleId}
                    onChange={(e) => setRoleId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[var(--login-input-border)] bg-[var(--login-input-bg)] px-3 text-xs font-semibold text-[var(--login-text)] focus:border-[var(--login-brand)] focus:outline-none"
                  >
                    {ROLE_SIGNUP_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {isId ? opt.labelId : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Password */}
              <div className="login-field-group login-stagger login-stagger-4 mb-0">
                <div className="login-field-row">
                  <label htmlFor="register-password">
                    {isId ? 'Kata sandi' : 'Password'} *
                  </label>
                </div>
                <div
                  ref={passwordWrapRef}
                  className={`login-input-wrap${errors.password ? ' is-error' : ''}`}
                >
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password) setErrors((p) => ({ ...p, password: '' }));
                    }}
                    className="pr-11"
                    aria-invalid={Boolean(errors.password)}
                  />
                  <button
                    type="button"
                    className={`login-eye-btn${showPassword ? ' is-visible' : ''} relative z-10 shrink-0`}
                    onClick={(event) => {
                      event.preventDefault();
                      setShowPassword((prev) => !prev);
                    }}
                    aria-pressed={showPassword}
                    aria-label={
                      showPassword
                        ? isId
                          ? 'Sembunyikan kata sandi'
                          : 'Hide password'
                        : isId
                          ? 'Tampilkan kata sandi'
                          : 'Show password'
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                    ) : (
                      <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div className={`login-err-collapse${errors.password ? ' is-open' : ''}`}>
                  <p className="login-err-text" role="alert">
                    {errors.password}
                  </p>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="login-field-group login-stagger login-stagger-4 mb-0">
                <div className="login-field-row">
                  <label htmlFor="register-confirm-password">
                    {isId ? 'Konfirmasi kata sandi' : 'Confirm password'} *
                  </label>
                </div>
                <div
                  ref={confirmWrapRef}
                  className={`login-input-wrap${errors.confirmPassword ? ' is-error' : ''}`}
                >
                  <input
                    id="register-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errors.confirmPassword) {
                        setErrors((p) => ({ ...p, confirmPassword: '' }));
                      }
                    }}
                    className="pr-11"
                    aria-invalid={Boolean(errors.confirmPassword)}
                  />
                  <button
                    type="button"
                    className={`login-eye-btn${showConfirmPassword ? ' is-visible' : ''} relative z-10 shrink-0`}
                    onClick={(event) => {
                      event.preventDefault();
                      setShowConfirmPassword((prev) => !prev);
                    }}
                    aria-pressed={showConfirmPassword}
                    aria-label={
                      showConfirmPassword
                        ? isId
                          ? 'Sembunyikan konfirmasi kata sandi'
                          : 'Hide confirm password'
                        : isId
                          ? 'Tampilkan konfirmasi kata sandi'
                          : 'Show confirm password'
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                    ) : (
                      <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div
                  className={`login-err-collapse${errors.confirmPassword ? ' is-open' : ''}`}
                >
                  <p className="login-err-text" role="alert">
                    {errors.confirmPassword}
                  </p>
                </div>
              </div>

              <div className="login-stagger login-stagger-5 pt-1">
                <button
                  type="submit"
                  disabled={submitState !== 'idle'}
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
                    {isId ? 'Daftar Akun' : 'Create Account'}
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

            <div className="login-stagger login-stagger-6 mt-5 text-center text-xs text-[var(--login-muted)]">
              {isId ? 'Sudah memiliki akun?' : 'Already have an account?'}{' '}
              <Link
                to="/login"
                className="font-bold text-[var(--login-brand)] hover:underline"
              >
                {isId ? 'Masuk ke Sistem' : 'Sign in'}
              </Link>
            </div>
          </>
        ) : (
          <div className="py-2 text-center">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="mb-2 text-xl font-extrabold text-[var(--login-text)]">
              {isId ? 'Pendaftaran Berhasil!' : 'Registration Successful!'}
            </h1>
            <p className="mb-5 text-xs leading-relaxed text-[var(--login-muted)] sm:text-sm">
              {isId
                ? `Akun untuk ${pendingConfirmEmail} telah dibuat. Silakan cek kotak masuk email (termasuk folder Spam) untuk verifikasi, lalu masuk ke sistem.`
                : `Account for ${pendingConfirmEmail} created. Please check your email inbox (including Spam) to verify, then sign in.`}
            </p>
            <div className="mb-4 flex flex-col items-center gap-2">
              <button
                type="button"
                disabled={resendFeedback.status === 'loading'}
                onClick={async () => {
                  if (resendFeedback.status === 'loading') return;
                  setResendFeedback({ status: 'loading', message: '' });
                  const resendRes = await resendVerificationEmail(pendingConfirmEmail);
                  setResendFeedback({
                    status: resendRes?.ok ? 'sent' : 'error',
                    message: isId
                      ? resendRes?.messageId || 'Gagal mengirim ulang email verifikasi.'
                      : resendRes?.messageEn || 'Unable to resend verification email.',
                  });
                }}
                className="text-xs font-bold text-[var(--login-brand)] underline underline-offset-2 transition-opacity hover:opacity-80 disabled:opacity-60"
              >
                {resendFeedback.status === 'loading'
                  ? isId
                    ? 'Mengirim ulang...'
                    : 'Resending...'
                  : isId
                    ? 'Kirim ulang email verifikasi'
                    : 'Resend verification email'}
              </button>
              {resendFeedback.message && (
                <p
                  role="status"
                  className={`text-xs font-medium ${
                    resendFeedback.status === 'error'
                      ? 'text-[var(--login-err)]'
                      : 'text-[var(--login-muted)]'
                  }`}
                >
                  {resendFeedback.message}
                </p>
              )}
            </div>
            <Link
              to="/login"
              className="auth-btn-secondary inline-flex w-full items-center justify-center gap-2 no-underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{isId ? 'Kembali ke Halaman Login' : 'Back to Login'}</span>
            </Link>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
