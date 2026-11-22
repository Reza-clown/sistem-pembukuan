import React, { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
const LoginPage = lazy(() => import('./pages/LoginPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ContactAdminPage = lazy(() => import('./pages/ContactAdminPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const CatatTransaksiPage = lazy(() => import('./pages/CatatTransaksiPage'));
const RiwayatTransaksiPage = lazy(() => import('./pages/RiwayatTransaksiPage'));
const MenuInventarisPage = lazy(() => import('./pages/MenuInventarisPage'));
const ManajemenSupplierPage = lazy(() =>
  import('./pages/ManajemenSupplierPage'),
);
const MitraGeraiStaffPage = lazy(() =>
  import('./pages/MitraGeraiStaffPage'),
);
const LaporanKeuanganPage = lazy(() =>
  import('./pages/LaporanKeuanganPage'),
);
const UlasanKepuasanPage = lazy(() =>
  import('./pages/UlasanKepuasanPage'),
);
const IntegrasiQrisBankPage = lazy(() =>
  import('./pages/IntegrasiQrisBankPage'),
);
const PengaturanGeraiPage = lazy(() =>
  import('./pages/PengaturanGeraiPage'),
);
const PusatBantuanPage = lazy(() => import('./pages/PusatBantuanPage'));
const KelolaHakAksesPage = lazy(() =>
  import('./pages/KelolaHakAksesPage'),
);
import {
  getOutletSettings,
  updateAppearancePreference,
} from './services/outletSettingsService';

export default function App() {
  const [lang, setLangState] = useState(
    () => getOutletSettings()?.system?.lang || 'ID',
  );
  const [darkMode, setDarkModeState] = useState(
    () => Boolean(getOutletSettings()?.system?.darkMode),
  );

  const setLang = (nextLang) => {
    const resolved = nextLang === 'EN' ? 'EN' : 'ID';
    setLangState(resolved);
    updateAppearancePreference({ lang: resolved });
  };

  const setDarkMode = (nextDarkOrUpdater) => {
    setDarkModeState((prev) => {
      const resolved =
        typeof nextDarkOrUpdater === 'function'
          ? Boolean(nextDarkOrUpdater(prev))
          : Boolean(nextDarkOrUpdater);
      updateAppearancePreference({ darkMode: resolved });
      return resolved;
    });
  };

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
            element={<IntegrasiQrisBankPage {...sharedProps} />}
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