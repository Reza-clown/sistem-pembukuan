import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/authStore';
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

function ProtectedRoute({ children }) {
  const { isAuthenticated, isAuthLoading } = useAuth();
  if (isAuthLoading) {
    return <RouteLoadingFallback />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PublicAuthRoute({ children }) {
  const { isAuthenticated, isAuthLoading } = useAuth();
  if (isAuthLoading) {
    return <RouteLoadingFallback />;
  }
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function RootRedirect() {
  const { isAuthenticated, isAuthLoading } = useAuth();
  if (isAuthLoading) {
    return <RouteLoadingFallback />;
  }
  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;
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
          <Route path="/" element={<RootRedirect />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/catat-transaksi"
            element={
              <ProtectedRoute>
                <CatatTransaksiPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/riwayat-transaksi"
            element={
              <ProtectedRoute>
                <RiwayatTransaksiPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/menu-inventaris"
            element={
              <ProtectedRoute>
                <MenuInventarisPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manajemen-supplier"
            element={
              <ProtectedRoute>
                <ManajemenSupplierPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mitra-gerai-staf"
            element={
              <ProtectedRoute>
                <MitraGeraiStaffPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/laporan-keuangan"
            element={
              <ProtectedRoute>
                <LaporanKeuanganPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ulasan-kepuasan"
            element={
              <ProtectedRoute>
                <UlasanKepuasanPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/integrasi-qris-bank"
            element={
              <ProtectedRoute>
                <Navigate to="/dashboard" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pengaturan-gerai"
            element={
              <ProtectedRoute>
                <PengaturanGeraiPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/kelola-hak-akses"
            element={
              <ProtectedRoute>
                <KelolaHakAksesPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pusat-bantuan"
            element={
              <ProtectedRoute>
                <PusatBantuanPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicAuthRoute>
                <LoginPage {...sharedProps} />
              </PublicAuthRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={<ForgotPasswordPage {...sharedProps} />}
          />
          <Route
            path="/contact-admin"
            element={<ContactAdminPage {...sharedProps} />}
          />
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ThemeProvider>
  );
}
