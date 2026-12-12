import React, { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, X } from 'lucide-react';
import { translateErrorMessage } from './lib/supabaseClient';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/authStore';
import { HelpAssistantProvider } from './context/HelpAssistantContext';
import { NotificationProvider } from './context/NotificationContext';
import { ThemeProvider } from './context/ThemeContext';
import { useTheme } from './context/themeStore';
import HelpAssistantDrawer from './components/help/HelpAssistantDrawer';
import {
  canAccessMenu,
  canAccessRoute,
  getDefaultLandingRoute,
  normalizeRoleKey,
} from './constants/permissions';
import { routeLoaders, warmAllRouteChunks } from './lib/routePrefetch';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';

const CatatTransaksiPage = lazy(routeLoaders.catatTransaksi);
const RiwayatTransaksiPage = lazy(routeLoaders.riwayatTransaksi);
const PelangganPage = lazy(routeLoaders.pelanggan);
const SellerPage = lazy(routeLoaders.sellers);
const MenuInventarisPage = lazy(routeLoaders.menuInventaris);
const LaporanKeuanganPage = lazy(routeLoaders.laporanKeuangan);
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

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: translateErrorMessage(error, {
        fallback: 'Terjadi kesalahan saat memuat halaman.',
        context: 'AppErrorBoundary',
      }),
    };
  }

  componentDidCatch(error, info) {
    if (typeof console !== 'undefined' && console.error) {
      console.error('[AppErrorBoundary]', error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh w-full items-center justify-center bg-[var(--app-page-bg)] p-4 text-[var(--app-text-primary)]">
          <div className="w-full max-w-md rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-6 text-center shadow-lg">
            <h1 className="text-base font-extrabold text-[var(--app-text-primary)]">
              Halaman Gagal Dimuat
            </h1>
            <p className="mt-2 break-words text-xs text-[var(--app-text-secondary)]">
              {this.state.errorMessage}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[40px] rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
              >
                Muat Ulang
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  window.location.assign('/dashboard');
                }}
                className="min-h-[40px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
              >
                Ke Beranda
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function ProtectedRoute({
  children,
  requiredMenu = null,
  requiredPermission = null,
  allowedRoles = null,
}) {
  const { isAuthenticated, isAuthLoading, permissions, userIdentity, session } = useAuth();
  if (isAuthLoading || (isAuthenticated && !permissions)) {
    return <RouteLoadingFallback />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const roleId = normalizeRoleKey(userIdentity?.roleId || session?.role || 'cashier');
  const fallbackRoute = getDefaultLandingRoute(roleId, permissions);

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(roleId)) {
    return <Navigate to={fallbackRoute} replace />;
  }
  if (requiredPermission && permissions && !permissions[requiredPermission]) {
    return <Navigate to={fallbackRoute} replace />;
  }
  if (requiredMenu && !canAccessMenu(requiredMenu, roleId, permissions)) {
    return <Navigate to={fallbackRoute} replace />;
  }

  return children;
}

function PublicAuthRoute({ children }) {
  const { isAuthenticated, isAuthLoading, permissions, userIdentity, session } = useAuth();
  if (isAuthLoading || (isAuthenticated && !permissions)) {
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
  if (isAuthLoading || (isAuthenticated && !permissions)) {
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

function RbacRealtimeRouteGuard({ lang = 'ID' }) {
  const {
    isAuthenticated,
    isAuthLoading,
    permissions,
    userIdentity,
    session,
    rbacRevision,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const lastHandledRevisionRef = useRef(0);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || isAuthLoading || !permissions) return;
    if (!rbacRevision || rbacRevision <= lastHandledRevisionRef.current) return;

    lastHandledRevisionRef.current = rbacRevision;
    const roleId = normalizeRoleKey(userIdentity?.roleId || session?.role || 'cashier');
    const isId = lang !== 'EN';
    setToastMessage(
      isId
        ? 'Hak akses Anda baru saja diperbarui.'
        : 'Your access permissions were just updated.',
    );

    if (!canAccessRoute(location.pathname, roleId, permissions)) {
      const nextRoute = getDefaultLandingRoute(roleId, permissions);
      navigate(nextRoute, { replace: true });
    }
  }, [
    rbacRevision,
    isAuthenticated,
    isAuthLoading,
    permissions,
    userIdentity,
    session,
    location.pathname,
    navigate,
    lang,
  ]);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = window.setTimeout(() => setToastMessage(''), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  if (!toastMessage) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-3 text-xs font-semibold text-[var(--app-text-primary)] shadow-lg"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="flex-1 leading-snug">{toastMessage}</span>
      <button
        type="button"
        onClick={() => setToastMessage('')}
        aria-label="Tutup notifikasi"
        className="rounded-lg p-1 text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-muted)] hover:text-[var(--app-text-primary)]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function AppRoutes() {
  const { lang, setLang, darkMode, setDarkMode } = useTheme();
  const sharedProps = { lang, setLang, darkMode, setDarkMode };

  // Warm up secondary route chunks during browser idle time so page switches feel instant.
  useEffect(() => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(warmAllRouteChunks, { timeout: 1200 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timer = setTimeout(warmAllRouteChunks, 350);
    return () => clearTimeout(timer);
  }, []);

  return (
    <BrowserRouter>
      <NotificationProvider>
        <HelpAssistantProvider>
          <RbacRealtimeRouteGuard lang={lang} />
          <HelpAssistantDrawer />
          <AppErrorBoundary>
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
            path="/pelanggan"
            element={
              <ProtectedRoute requiredMenu="customers" lang={lang}>
                <PelangganPage {...sharedProps} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller"
            element={
              <ProtectedRoute requiredMenu="sellers" lang={lang}>
                <SellerPage {...sharedProps} />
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
            path="/laporan-keuangan"
            element={
              <ProtectedRoute requiredMenu="reports" lang={lang}>
                <LaporanKeuanganPage {...sharedProps} />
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
          </AppErrorBoundary>
        </HelpAssistantProvider>
      </NotificationProvider>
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
