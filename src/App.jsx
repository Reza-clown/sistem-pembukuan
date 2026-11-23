import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ContactAdminPage from './pages/ContactAdminPage';
import DashboardPage from './pages/DashboardPage';
import CatatTransaksiPage from './pages/CatatTransaksiPage';
import RiwayatTransaksiPage from './pages/RiwayatTransaksiPage';
import MenuInventarisPage from './pages/MenuInventarisPage';
import ManajemenSupplierPage from './pages/ManajemenSupplierPage';
import MitraGeraiStaffPage from './pages/MitraGeraiStaffPage';
import LaporanKeuanganPage from './pages/LaporanKeuanganPage';
import UlasanKepuasanPage from './pages/UlasanKepuasanPage';
import IntegrasiQrisBankPage from './pages/IntegrasiQrisBankPage';
import PengaturanGeraiPage from './pages/PengaturanGeraiPage';
import PusatBantuanPage from './pages/PusatBantuanPage';
import KelolaHakAksesPage from './pages/KelolaHakAksesPage';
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

  // Sync theme class on <html> so portals, root CSS variables, and native controls follow immediately.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    root.style.colorScheme = darkMode ? 'dark' : 'light';
  }, [darkMode]);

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
    </BrowserRouter>
  );
}