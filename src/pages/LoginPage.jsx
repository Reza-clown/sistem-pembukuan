import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Loader2,
  Mail,
} from 'lucide-react';
import AuthShowcase from '../components/AuthShowCase';
import InputField from '../components/InputField';
import TopRightControls from '../components/TopRightControls';
import { verifyUserLoginCredentials } from '../services/permissionService';
import {
  getStaffMembers,
  recordStaffLastLogin,
} from '../services/staffService';

export default function LoginPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setLoginError('');
    setIsSubmitting(true);
    try {
      const result = await verifyUserLoginCredentials({
        email,
        password,
        staffList: getStaffMembers(),
      });
      if (!result.ok) {
        setLoginError(lang === 'ID' ? result.messageId : result.messageEn);
        return;
      }
      if (result.user?.id) {
        recordStaffLastLogin(result.user.id);
      }
      navigate('/dashboard');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-root flex min-h-screen flex-col bg-[var(--app-page-bg)] text-[var(--app-text-primary)] lg:flex-row">
      <AuthShowcase lang={lang} />

      <section className="relative flex min-h-screen flex-1 flex-col bg-[var(--app-page-bg)] text-[var(--app-text-primary)]">
        <div className="flex justify-end p-6 sm:p-8">
          <TopRightControls
            lang={lang}
            setLang={setLang}
            darkMode={darkMode}
            setDarkMode={setDarkMode}
          />
        </div>

        <main className="anim-page-enter flex flex-1 items-center justify-center px-6 pb-12 sm:px-12 lg:px-16">
          <div className="w-full max-w-[410px]">
            <div className="mb-8">
              <h1 className="mb-2 text-3xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-[34px]">
                {lang === 'ID' ? 'Selamat datang' : 'Welcome back'}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--app-text-secondary)]">
                {lang === 'ID'
                  ? 'Masuk untuk mengelola pembukuan dan laporan keuangan gerai Anda.'
                  : 'Sign in to manage your outlet bookkeeping and financial reports.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {loginError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
                >
                  {loginError}
                </div>
              )}

              <InputField
                id="login-email"
                label={lang === 'ID' ? 'Email' : 'Email address'}
                type="email"
                name="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (loginError) setLoginError('');
                }}
                placeholder="nama@pumpkinutfood.id"
                darkMode={darkMode}
                rightIcon={
                  <Mail
                    className="h-4 w-4 text-[var(--app-text-muted)]"
                    aria-hidden="true"
                  />
                }
              />

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-semibold text-[var(--app-text-secondary)]"
                  >
                    {lang === 'ID' ? 'Kata sandi' : 'Password'}
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[var(--app-primary-accent)] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                  >
                    {lang === 'ID' ? 'Lupa kata sandi?' : 'Forgot password?'}
                  </Link>
                </div>
                <InputField
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder={
                    lang === 'ID' ? 'Masukkan kata sandi' : 'Enter your password'
                  }
                  darkMode={darkMode}
                  rightIcon={
                    <button
                      type="button"
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={
                        showPassword
                          ? lang === 'ID'
                            ? 'Sembunyikan kata sandi'
                            : 'Hide password'
                          : lang === 'ID'
                            ? 'Tampilkan kata sandi'
                            : 'Show password'
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  }
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-press flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] py-3 text-sm font-semibold text-white shadow-[0_6px_18px_-4px_rgba(242,92,16,0.36)] transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60 dark:shadow-[0_8px_24px_-4px_rgba(242,92,16,0.48)]"
              >
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>{lang === 'ID' ? 'Masuk ke Sistem' : 'Sign in'}</span>
              </button>
            </form>

            <p className="mt-8 text-center text-sm text-[var(--app-text-secondary)]">
              {lang === 'ID'
                ? 'Mengalami kendala saat masuk?'
                : 'Having trouble signing in?'}{' '}
              <Link
                to="/contact-admin"
                className="font-semibold text-[var(--app-primary-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                {lang === 'ID' ? 'Hubungi admin' : 'Contact admin'}
              </Link>
            </p>
          </div>
        </main>
      </section>
    </div>
  );
}
