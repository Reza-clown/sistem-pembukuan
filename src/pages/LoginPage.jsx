import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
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
    <div
      className={`login-root flex min-h-screen flex-col lg:flex-row ${
        darkMode ? 'dark' : ''
      }`}
    >
      <AuthShowcase lang={lang} />

      <section className="relative flex min-h-screen flex-1 flex-col bg-[#FFFDFB] text-slate-900 transition-colors dark:bg-[var(--app-page-bg)] dark:text-[var(--app-text-primary)]">
        <div className="flex justify-end p-6 sm:p-8">
          <TopRightControls
            lang={lang}
            setLang={setLang}
            darkMode={darkMode}
            setDarkMode={setDarkMode}
          />
        </div>

        <main className="flex flex-1 items-center justify-center px-6 pb-12 sm:px-12 lg:px-16">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-[#D9531E] dark:bg-[var(--app-primary-light)] dark:text-[var(--app-primary-accent)]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>PUMPKINUTFOOD FINANCE</span>
              </div>
              <h1 className="mb-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-[var(--app-text-primary)] sm:text-4xl">
                {lang === 'ID' ? 'Selamat datang' : 'Welcome back'}
              </h1>
              <p className="text-sm leading-relaxed text-slate-500 dark:text-[var(--app-text-secondary)]">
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
                rightIcon={<Mail className="h-4 w-4 text-slate-400 dark:text-[var(--app-text-muted)]" aria-hidden="true" />}
              />

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-semibold text-slate-700 dark:text-[var(--app-text-secondary)]"
                  >
                    {lang === 'ID' ? 'Kata sandi' : 'Password'}
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#C24615] transition-colors hover:text-[#D9531E] hover:underline dark:text-[var(--app-primary-accent)]"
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
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-[var(--app-text-secondary)] dark:hover:text-[var(--app-text-primary)]"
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
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#C24615] py-3 text-sm font-semibold text-white shadow-md shadow-orange-600/20 transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] disabled:opacity-60"
              >
                <span>{lang === 'ID' ? 'Masuk ke Sistem' : 'Sign in'}</span>
              </button>
            </form>

            <p className="mt-8 text-center text-sm text-slate-500 dark:text-[var(--app-text-secondary)]">
              {lang === 'ID'
                ? 'Mengalami kendala saat masuk?'
                : 'Having trouble signing in?'}{' '}
              <Link
                to="/contact-admin"
                className="font-semibold text-[#D9531E] hover:underline dark:text-[var(--app-primary-accent)]"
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