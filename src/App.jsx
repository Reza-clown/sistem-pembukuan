import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { useTheme } from './context/themeStore';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';

const routeLoaders = {
  catatTransaksi: () => import('./pages/CatatTransaksiPage'),
  riwayatTransaksi: () => import('./pages/RiwayatTransaksiPage'),
  menuInventaris: () => import('./pages/MenuInventarisPage'),
  manajemenSupplier: () => import('./pages/ManajemenSupplierPage'),
  mitraGeraiStaff: () => import('./pages/MitraGeraiStaffPage'),
  laporanKeuangan: () => import('./pages/LaporanKeuanganPage'),
  ulasanKepuasan: () => import('./pages/UlasanKepuasanPage'),
  pengaturanGerai: () => import('./pages/PengaturanGeraiPage'),
  kelolaHakAkses: () => import('./pages/KelolaHakAksesPage'),
  pusatBantuan: () => import('./pages/PusatBantuanPage'),
  forgotPassword: () => import('./pages/ForgotPasswordPage'),
  contactAdmin: () => import('./pages/ContactAdminPage'),
};

const CatatTransaksiPage = lazy(routeLoaders.catatTransaksi);
const RiwayatTransaksiPage = lazy(routeLoaders.riwayatTransaksi);
const MenuInventarisPage = lazy(routeLoaders.menuInventaris);
const ManajemenSupplierPage = lazy(routeLoaders.manajemenSupplier);
const MitraGeraiStaffPage = lazy(routeLoaders.mitraGeraiStaff);
const LaporanKeuanganPage = lazy(routeLoaders.laporanKeuangan);
const UlasanKepuasanPage = lazy(routeLoaders.ulasanKepuasan);
const PengaturanGeraiPage = lazy(routeLoaders.pengaturanGerai);
const KelolaHakAksesPage = lazy(routeLoaders.kelolaHakAkses);
const PusatBantuanPage = lazy(routeLoaders.pusatBantuan);
const ForgotPasswordPage = lazy(routeLoaders.forgotPassword);
const ContactAdminPage = lazy(routeLoaders.contactAdmin);

function RouteLoadingFallback() {
  return (
    <div
      aria-busy="true"
      className="flex min-h-dvh w-full items-center justify-center bg-[var(--app-page-bg)] text-[var(--app-text-secondary)]"
    >
      <div className="flex items-center gap-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2.5 text-xs font-medium shadow-2xs">
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--app-primary-accent)] border-t-transparent" />
        <span>Memuat halaman...</span>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { lang, setLang, darkMode, setDarkMode } = useTheme();
  const sharedProps = { lang, setLang, darkMode, setDarkMode };

  // Warm up secondary route chunks during browser idle time so page switches feel instant.
  useEffect(() => {
    const warmUpChunks = () => {
      Object.values(routeLoaders).forEach((loader) => {
        loader().catch(() => {});
      });
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(warmUpChunks, { timeout: 1200 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timer = setTimeout(warmUpChunks, 350);
    return () => clearTimeout(timer);
  }, []);

  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoadingFallback />}>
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
            element={<RiwayatTransaksiPage {...sharedProps} />}
          />
          <Route
            path="/menu-inventaris"
            element={<MenuInventarisPage {...sharedProps} />}
          />
          <Route
            path="/manajemen-supplier"
            element={<ManajemenSupplierPage {...sharedProps} />}
          />
          <Route
            path="/mitra-gerai-staf"
            element={<MitraGeraiStaffPage {...sharedProps} />}
          />
          <Route
            path="/laporan-keuangan"
            element={<LaporanKeuanganPage {...sharedProps} />}
          />
          <Route
            path="/ulasan-kepuasan"
            element={<UlasanKepuasanPage {...sharedProps} />}
          />
          <Route
            path="/integrasi-qris-bank"
            element={<Navigate to="/dashboard" replace />}
          />
          <Route
            path="/pengaturan-gerai"
            element={<PengaturanGeraiPage {...sharedProps} />}
          />
          <Route
            path="/kelola-hak-akses"
            element={<KelolaHakAksesPage {...sharedProps} />}
          />
          <Route
            path="/pusat-bantuan"
            element={<PusatBantuanPage {...sharedProps} />}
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

export default function App() {
  return (
    <ThemeProvider>
      <AppRoutes />
    </ThemeProvider>
  );
}
