import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import AuthShowcase from '../components/AuthShowCase';
import InputField from '../components/InputField';
import TopRightControls from '../components/TopRightControls';

export default function LoginPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    navigate('/dashboard');
  };

  return (
    <div
      className={`login-root flex min-h-screen flex-col lg:flex-row ${
        darkMode ? 'dark' : ''
      }`}
    >
      <AuthShowcase lang={lang} />

      <section className="relative flex min-h-screen flex-1 flex-col bg-[#FFFDFB] text-slate-900 transition-colors dark:bg-slate-950 dark:text-white">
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
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-[#D9531E] dark:bg-orange-950/50 dark:text-orange-300">
                <ShieldCheck className="h-4 w-4" />
                <span>PUMPKINUTFOOD FINANCE</span>
              </div>
              <h1 className="mb-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                {lang === 'ID' ? 'Selamat datang' : 'Welcome back'}
              </h1>
              <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                {lang === 'ID'
                  ? 'Masuk untuk mengelola pembukuan dan laporan keuangan gerai Anda.'
                  : 'Sign in to manage your outlet bookkeeping and financial reports.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <InputField
                id="login-email"
                label={lang === 'ID' ? 'Email' : 'Email address'}
                type="email"
                name="email"
                autoComplete="username"
                required
                placeholder="nama@pumpkinutfood.id"
                darkMode={darkMode}
                rightIcon={<Mail className="h-4 w-4 text-slate-400" />}
              />

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className={`text-xs font-semibold ${
                      darkMode ? 'text-slate-300' : 'text-slate-700'
                    }`}
                  >
                    {lang === 'ID' ? 'Kata sandi' : 'Password'}
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#D9531E] transition-colors hover:text-orange-700"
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
                  placeholder={
                    lang === 'ID' ? 'Masukkan kata sandi' : 'Enter your password'
                  }
                  darkMode={darkMode}
                  rightIcon={
                    <button
                      type="button"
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
                      className="text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  }
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D9531E] py-3 text-sm font-semibold text-white shadow-md shadow-orange-600/20 transition-colors hover:bg-[#c24615] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9531E]"
              >
                <span>{lang === 'ID' ? 'Masuk' : 'Sign in'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {lang === 'ID'
                ? 'Mengalami kendala saat masuk?'
                : 'Having trouble signing in?'}{' '}
              <Link
                to="/contact-admin"
                className="font-semibold text-[#D9531E] hover:underline"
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