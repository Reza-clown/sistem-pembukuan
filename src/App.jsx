import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/authStore';
import { ThemeProvider } from './context/ThemeContext';
import { useTheme } from './context/themeStore';
import {
  canAccessMenu,
  getDefaultLandingRoute,
  normalizeRoleKey,
} from './constants/permissions';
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
  register: () => import('./pages/RegisterPage'),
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
const RegisterPage = lazy(routeLoaders.register);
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

function AccessDeniedView({ fallbackRoute, lang = 'ID' }) {
  const isId = lang !== 'EN';
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[var(--app-page-bg)] p-6 text-[var(--app-text-primary)]">
      <div
        role="alert"
        className="surface-card w-full max-w-md rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-card-bg)] p-6 text-center shadow-sm"
      >
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-extrabold text-[var(--app-text-primary)]">
          {isId ? 'Akses Ditolak' : 'Access Denied'}
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--app-text-secondary)]">
          {isId
            ? 'Peran akun Anda tidak memiliki izin untuk membuka halaman ini. Silakan kembali ke menu utama Anda.'
            : 'Your account role does not have permission to open this page. Return to your primary workspace.'}
        </p>
        <Link
          to={fallbackRoute}
          replace
          className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
        >
          {isId ? 'Kembali ke Halaman Utama' : 'Back to Home Page'}
        </Link>
      </div>
    </div>
  );
}

function ProtectedRoute({
  children,
  requiredMenu = null,
  requiredPermission = null,
  allowedRoles = null,
  lang = 'ID',
}) {
  const { isAuthenticated, isAuthLoading, permissions, userIdentity, session } = useAuth();
  if (isAuthLoading) {
    return <RouteLoadingFallback />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const roleId = normalizeRoleKey(userIdentity?.roleId || session?.role || 'cashier');
  const fallbackRoute = getDefaultLandingRoute(roleId, permissions);

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(roleId)) {
    return <AccessDeniedView fallbackRoute={fallbackRoute} lang={lang} />;
  }
  if (requiredPermission && permissions && !permissions[requiredPermission]) {
    return <AccessDeniedView fallbackRoute={fallbackRoute} lang={lang} />;
  }
  if (requiredMenu && !canAccessMenu(requiredMenu, roleId, permissions)) {
    return <AccessDeniedView fallbackRoute={fallbackRoute} lang={lang} />;
  }

  return children;
}

function PublicAuthRoute({ children }) {
  const { isAuthenticated, isAuthLoading, permissions, userIdentity, session } = useAuth();
  if (isAuthLoading) {
    return <RouteLoadingFallback />;
  }
  if (isAuthenticated) {
    const landingRoute = getDefaultLandingRoute(
      userIdentity?.roleId || session?.role,
      permissions,
    );
    return <Navigate to={landingRoute} replace />;
  }
  return children;
}

function RootRedirect() {
  const { isAuthenticated, isAuthLoading, permissions, userIdentity, session } = useAuth();
  if (isAuthLoading) {
    return <RouteLoadingFallback />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  const landingRoute = getDefaultLandingRoute(
    userIdentity?.roleId || session?.role,
    permissions,
  );
  return <Navigate to={landingRoute} replace />;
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
              <ProtectedRoute requiredMenu="dashboard" lang={lang}>
                <DashboardPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/catat-transaksi"
            element={
              <ProtectedRoute requiredMenu="pos-entry" lang={lang}>
                <CatatTransaksiPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/riwayat-transaksi"
            element={
              <ProtectedRoute requiredMenu="transactions" lang={lang}>
                <RiwayatTransaksiPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/menu-inventaris"
            element={
              <ProtectedRoute requiredMenu="inventory" lang={lang}>
                <MenuInventarisPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manajemen-supplier"
            element={
              <ProtectedRoute requiredMenu="suppliers" lang={lang}>
                <ManajemenSupplierPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mitra-gerai-staf"
            element={
              <ProtectedRoute requiredMenu="staff" lang={lang}>
                <MitraGeraiStaffPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/laporan-keuangan"
            element={
              <ProtectedRoute requiredMenu="reports" lang={lang}>
                <LaporanKeuanganPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ulasan-kepuasan"
            element={
              <ProtectedRoute requiredMenu="reviews" lang={lang}>
                <UlasanKepuasanPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/integrasi-qris-bank"
            element={
              <ProtectedRoute lang={lang}>
                <RootRedirect />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pengaturan-gerai"
            element={
              <ProtectedRoute requiredMenu="outlet-settings" lang={lang}>
                <PengaturanGeraiPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/kelola-hak-akses"
            element={
              <ProtectedRoute requiredMenu="access-control" lang={lang}>
                <KelolaHakAksesPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hak-akses"
            element={
              <ProtectedRoute requiredMenu="access-control" lang={lang}>
                <KelolaHakAksesPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pusat-bantuan"
            element={
              <ProtectedRoute requiredMenu="help-center" lang={lang}>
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
            path="/register"
            element={
              <PublicAuthRoute>
                <RegisterPage {...sharedProps} />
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
