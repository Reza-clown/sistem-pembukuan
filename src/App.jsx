import React, { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
const LoginPage = lazy(() => import('./pages/LoginPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ContactAdminPage = lazy(() => import('./pages/ContactAdminPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const CatatTransaksiPage = lazy(() => import('./pages/CatatTransaksiPage'));

export default function App() {
  const [lang, setLang] = useState('ID');
  const [darkMode, setDarkMode] = useState(false);

  const sharedProps = { lang, setLang, darkMode, setDarkMode };

  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div role="status" className="p-6 text-sm text-slate-500">
            Memuat halaman...
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/dashboard"
            element={<DashboardPage {...sharedProps} />}
          />
          <Route
            path="/catat-transaksi"
            element={<CatatTransaksiPage {...sharedProps} />}
          />
          <Route
            path="/riwayat-transaksi"
            element={
              <DashboardPage {...sharedProps} initialActiveMenu="transactions" />
            }
          />
          <Route path="/login" element={<LoginPage {...sharedProps} />} />
          <Route
            path="/forgot-password"
            element={<ForgotPasswordPage {...sharedProps} />}
          />
          <Route
            path="/contact-admin"
            element={<ContactAdminPage {...sharedProps} />}
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}