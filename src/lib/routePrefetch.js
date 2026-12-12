export const routeLoaders = {
  catatTransaksi: () => import('../pages/CatatTransaksiPage'),
  riwayatTransaksi: () => import('../pages/RiwayatTransaksiPage'),
  pelanggan: () => import('../pages/PelangganPage'),
  sellers: () => import('../pages/SellerPage'),
  menuInventaris: () => import('../pages/MenuInventarisPage'),
  laporanKeuangan: () => import('../pages/LaporanKeuanganPage'),
  pengaturanGerai: () => import('../pages/PengaturanGeraiPage'),
  kelolaHakAkses: () => import('../pages/KelolaHakAksesPage'),
  pusatBantuan: () => import('../pages/PusatBantuanPage'),
  register: () => import('../pages/RegisterPage'),
  forgotPassword: () => import('../pages/ForgotPasswordPage'),
  contactAdmin: () => import('../pages/ContactAdminPage'),
};

const ROUTE_TO_LOADER_KEY = {
  '/catat-transaksi': 'catatTransaksi',
  '/riwayat-transaksi': 'riwayatTransaksi',
  '/pelanggan': 'pelanggan',
  '/seller': 'sellers',
  '/menu-inventaris': 'menuInventaris',
  '/laporan-keuangan': 'laporanKeuangan',
  '/pengaturan-gerai': 'pengaturanGerai',
  '/kelola-hak-akses': 'kelolaHakAkses',
  '/hak-akses': 'kelolaHakAkses',
  '/pusat-bantuan': 'pusatBantuan',
  '/register': 'register',
  '/forgot-password': 'forgotPassword',
  '/contact-admin': 'contactAdmin',
};

const prefetchedKeys = new Set();

export function prefetchRouteByPath(routePath) {
  if (!routePath) return;
  const loaderKey = ROUTE_TO_LOADER_KEY[routePath];
  if (!loaderKey || prefetchedKeys.has(loaderKey)) return;
  const loader = routeLoaders[loaderKey];
  if (typeof loader === 'function') {
    prefetchedKeys.add(loaderKey);
    loader().catch(() => {
      prefetchedKeys.delete(loaderKey);
    });
  }
}

export function warmAllRouteChunks() {
  Object.entries(routeLoaders).forEach(([key, loader]) => {
    if (prefetchedKeys.has(key)) return;
    prefetchedKeys.add(key);
    loader().catch(() => {
      prefetchedKeys.delete(key);
    });
  });
}
