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
      <div
        className={`w-full max-w-[420px] rounded-3xl p-8 sm:p-10 shadow-xl border transition-colors ${
          darkMode
            ? 'bg-slate-800/90 border-slate-700'
            : 'bg-white border-slate-100 shadow-slate-200/60'
        }`}
      >
        {/* Ikon Gembok Oranye */}
        <div className="flex justify-center mb-6">
          <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-[#F4722B] to-[#D9531E] flex items-center justify-center text-white shadow-lg shadow-orange-500/30">
            <Lock className="w-7 h-7" />
            <span className="absolute -bottom-1.5 right-1.5 bg-white text-[#D9531E] text-[9px] font-black px-1.5 py-0.2 rounded-full shadow">
              ••••
            </span>
          </div>
        </div>

        {!resetSent ? (
          <>
            <div className="text-center mb-6">
              <h1 className="text-2xl font-extrabold mb-2">
                {lang === 'ID' ? 'Lupa kata sandi?' : 'Forgot password?'}
              </h1>
              <p
                className={`text-xs sm:text-sm leading-relaxed ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {lang === 'ID'
                  ? 'Jangan khawatir — kami akan mengirimkan tautan reset agar Anda dapat kembali masuk.'
                  : "Don't worry — we'll send you a reset link so you can get back in."}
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
                className="w-full py-3 rounded-xl bg-[#D9531E] hover:bg-[#c24615] text-white font-semibold text-sm shadow-md shadow-orange-600/20 transition-all cursor-pointer"
              >
                {lang === 'ID' ? 'Kirim tautan reset' : 'Send reset link'}
              </button>
            </form>
          </>
        ) : (
          <div className="text-center py-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
            <h2 className="text-lg font-bold mb-1">
              {lang === 'ID' ? 'Tautan Terkirim!' : 'Reset Link Sent!'}
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              {lang === 'ID'
                ? `Silakan periksa kotak masuk email ${resetEmail} untuk mengatur ulang kata sandi Anda.`
                : `Please check your inbox at ${resetEmail} to reset your password.`}
            </p>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
              darkMode
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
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