import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, Send, CheckCircle2 } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import InputField from '../components/InputField';

export default function ContactAdminPage({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const [contactForm, setContactForm] = useState({
    nama: '',
    email: '',
    subjek: '',
    pesan: '',
  });
  const [contactSent, setContactSent] = useState(false);

  const handleChange = (field) => (e) => {
    setContactForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleContactSubmit = (e) => {
    e.preventDefault();
    setContactSent(true);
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
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#D9531E] hover:underline mb-4"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{lang === 'ID' ? 'Kembali ke Masuk' : 'Back to Sign In'}</span>
        </Link>

        <div
          className={`rounded-3xl p-7 sm:p-9 shadow-xl border transition-colors ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700'
              : 'bg-white border-slate-100 shadow-slate-200/60'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-[#D9531E] uppercase mb-1.5">
            <span className="w-2 h-2 rounded-full bg-[#D9531E]" />
            <span>PUMPKINUTFOOD FINANCE</span>
          </div>

          <h1 className="text-2xl font-extrabold mb-1.5">
            {lang === 'ID' ? 'Hubungi Admin' : 'Contact Admin'}
          </h1>
          <p
            className={`text-xs leading-relaxed mb-6 ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {lang === 'ID'
              ? 'Tulis pesan singkat kepada admin Pumpkinutfood Finance. Email konfirmasi dan balasan akan dikirimkan segera setelah admin memprosesnya.'
              : 'Write a short message to Pumpkinutfood Finance admin. A confirmation email and reply will be sent shortly after processing.'}
          </p>

          {!contactSent ? (
            <form onSubmit={handleContactSubmit} className="space-y-4">
              <InputField
                label={lang === 'ID' ? 'Nama' : 'Name'}
                required
                darkMode={darkMode}
                type="text"
                value={contactForm.nama}
                onChange={handleChange('nama')}
                placeholder={
                  lang === 'ID'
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
                placeholder="nama@pumpkinutfood.id atau email aktif"
              />

              <InputField
                label={lang === 'ID' ? 'Subjek' : 'Subject'}
                required
                darkMode={darkMode}
                type="text"
                value={contactForm.subjek}
                onChange={handleChange('subjek')}
                placeholder={
                  lang === 'ID'
                    ? 'Contoh: Kendala Akses Akun / Pengaturan Jam Kasir'
                    : 'Example: Account Access Issue / Cashier Hours Setup'
                }
              />

              <InputField
                as="textarea"
                rows={4}
                label={lang === 'ID' ? 'Pesan' : 'Message'}
                required
                darkMode={darkMode}
                value={contactForm.pesan}
                onChange={handleChange('pesan')}
                placeholder={
                  lang === 'ID'
                    ? 'Jelaskan kebutuhan atau detail permasalahan Anda...'
                    : 'Describe your needs or issue details...'
                }
              />

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#D9531E] hover:bg-[#c24615] text-white font-semibold text-sm shadow-md shadow-orange-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {lang === 'ID'
                    ? 'Kirim pesan ke admin'
                    : 'Send message to admin'}
                </span>
              </button>

              <p className="text-[11px] text-center text-slate-400 leading-relaxed pt-1">
                Dengan mengirim pesan, Anda menyetujui{' '}
                <a href="#terms" className="text-[#D9531E] hover:underline">
                  Ketentuan Penggunaan
                </a>{' '}
                dan{' '}
                <a href="#privacy" className="text-[#D9531E] hover:underline">
                  Kebijakan Privasi
                </a>{' '}
                kami.
              </p>
            </form>
          ) : (
            <div className="text-center py-6">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
              <h2 className="text-lg font-bold mb-1">
                {lang === 'ID' ? 'Pesan Terkirim!' : 'Message Sent!'}
              </h2>
              <p className="text-xs text-slate-500 mb-5">
                Terima kasih, <strong>{contactForm.nama}</strong>. Admin kami
                akan segera menghubungi Anda melalui{' '}
                <strong>{contactForm.email}</strong>.
              </p>
              <Link
                to="/login"
                className="inline-block px-6 py-2.5 rounded-xl bg-[#D9531E] text-white text-xs font-semibold"
              >
                Kembali ke Halaman Masuk
              </Link>
            </div>
          )}
        </div>
      </div>
    </AuthLayout>
  );
}