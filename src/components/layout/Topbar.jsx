import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Check,
  ChevronDown,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  PackageX,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/authStore';
import { useNotifications } from '../../context/notificationStore';
import { useHelpAssistant } from '../../hooks/useHelpAssistant';
import { canAccessMenu } from '../../constants/permissions';
import { DATA_SYNC_EVENT } from '../../lib/workspaceSync';
import { resolveActiveUserIdentity } from '../../utils/userIdentity';
import { ProductThumbnail } from '../dashboard/CulinaryIcons';
import { BrandLogoMark } from '../common/BrandLogo';
import { formatRupiah } from '../../services/dashboardService';
import { getProducts, PRODUCTS_UPDATED_EVENT } from '../../services/productService';
import {
  getOutletSettings,
  OUTLET_SETTINGS_UPDATED_EVENT,
} from '../../services/outletSettingsService';

export default function Topbar({
  lang,
  setLang,
  darkMode,
  setDarkMode,
  copy,
  searchQuery,
  setSearchQuery,
  transactions,
  menus,
  onOpenMobileSidebar,
  onSelectMenu,
  onInspectTransaction,
  onLogout,
}) {
  const {
    user,
    profile,
    storeSettings: authStoreSettings,
    roleInfo,
    userIdentity,
    permissions,
  } = useAuth();
  const activeRoleId = userIdentity?.roleId || profile?.role_id || 'owner';
  const canOpenOutletSettings = canAccessMenu('outlet-settings', activeRoleId, permissions);
  const canOpenAccessControl = canAccessMenu('access-control', activeRoleId, permissions);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [storeSettings, setStoreSettings] = useState(() => getOutletSettings());
  const [catalogProducts, setCatalogProducts] = useState(() => getProducts());

  useEffect(() => {
    const syncSettings = (event) => {
      setStoreSettings(event?.detail || getOutletSettings());
    };
    const syncProducts = (event) => {
      setCatalogProducts(
        Array.isArray(event?.detail) ? event.detail : getProducts(),
      );
    };
    const syncAll = () => {
      setStoreSettings(getOutletSettings());
      setCatalogProducts(getProducts());
    };
    window.addEventListener(OUTLET_SETTINGS_UPDATED_EVENT, syncSettings);
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
    window.addEventListener(DATA_SYNC_EVENT, syncAll);
    return () => {
      window.removeEventListener(OUTLET_SETTINGS_UPDATED_EVENT, syncSettings);
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
      window.removeEventListener(DATA_SYNC_EVENT, syncAll);
    };
  }, []);

  const profileMeta = useMemo(() => {
    const activeSettings = storeSettings || authStoreSettings;
    const resolved =
      userIdentity ||
      resolveActiveUserIdentity({
        user,
        profile,
        storeSettings: activeSettings,
        roleInfo,
      });

    return {
      name: resolved.name,
      roleId: resolved.roleLabelId,
      roleEn: resolved.roleLabelEn,
      initials: resolved.initials,
      email: resolved.email || '-',
      storeName:
        activeSettings?.profile?.displayName ||
        activeSettings?.profile?.name ||
        resolved.storeName,
      storeAddress:
        activeSettings?.profile?.address ||
        resolved.storeAddress,
    };
  }, [
    userIdentity,
    user,
    profile,
    authStoreSettings,
    storeSettings,
    roleInfo,
  ]);

  const searchWrapRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const notifWrapRef = useRef(null);
  const profileWrapRef = useRef(null);

  const {
    notifications: safeNotifications,
    unreadCount,
    isBellPulsing,
    markAllAsRead,
    clearNotifications,
    openNotification,
  } = useNotifications();
  const location = useLocation();
  const { isDrawerOpen, toggleDrawer, focusMainInput } = useHelpAssistant();
  const safeMenus = useMemo(() => (Array.isArray(menus) ? menus : []), [menus]);
  const safeTransactions = useMemo(
    () => (Array.isArray(transactions) ? transactions : []),
    [transactions],
  );

  const enrichedMenus = useMemo(() => {
    const byId = new Map();
    for (const prod of catalogProducts) {
      byId.set(prod.id, prod);
    }
    return safeMenus.map((item) => {
      if (item.rawProduct) return item;
      const matched = byId.get(item.id) || null;
      return matched ? { ...item, rawProduct: matched } : item;
    });
  }, [safeMenus, catalogProducts]);

  const searchResults = useMemo(() => {
    const q = String(searchQuery || '').trim().toLowerCase();
    if (!q) return { trx: [], menu: [], total: 0 };

    const trx = safeTransactions
      .filter(
        (item) =>
          String(item.id || '').toLowerCase().includes(q) ||
          String(item.menu || '').toLowerCase().includes(q) ||
          String(item.customer || '').toLowerCase().includes(q) ||
          String(item.cashier || '').toLowerCase().includes(q),
      )
      .slice(0, 4);

    const menu = enrichedMenus
      .filter(
        (item) =>
          String(item.name || '').toLowerCase().includes(q) ||
          String(item.categoryName || '').toLowerCase().includes(q),
      )
      .slice(0, 4);

    return {
      trx,
      menu,
      total: trx.length + menu.length,
    };
  }, [searchQuery, safeTransactions, enrichedMenus]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(event.target)
      ) {
        setSearchOpen(false);
      }
      if (
        notifWrapRef.current &&
        !notifWrapRef.current.contains(event.target)
      ) {
        setNotifOpen(false);
      }
      if (
        profileWrapRef.current &&
        !profileWrapRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setSearchOpen(false);
        setMobileSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    if (!mobileSearchOpen) return undefined;
    const rafId = window.requestAnimationFrame(() => {
      mobileSearchInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [mobileSearchOpen]);

  const closeAllSearch = () => {
    setSearchOpen(false);
    setMobileSearchOpen(false);
  };

  const renderSearchResultsContent = () => {
    if (!String(searchQuery || '').trim()) {
      return (
        <p className="px-3 py-6 text-center text-xs text-[var(--app-text-muted)]">
          {lang === 'ID'
            ? 'Ketik nomor nota, nama pelanggan, kasir, atau nama menu...'
            : 'Type invoice number, customer name, cashier, or menu name...'}
        </p>
      );
    }

    if (searchResults.total === 0) {
      return (
        <p className="px-3 py-5 text-center text-xs text-[var(--app-text-secondary)]">
          {copy.searchEmpty}
        </p>
      );
    }

    return (
      <div className="space-y-2">
        {searchResults.trx.length > 0 && (
          <div>
            <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--app-text-muted)]">
              {copy.searchGroupTransactions}
            </p>
            {searchResults.trx.map((trx) => (
              <button
                key={trx.id}
                type="button"
                onClick={() => {
                  onInspectTransaction(trx);
                  closeAllSearch();
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-[var(--app-surface-secondary)]"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--app-text-primary)]">
                    {trx.menu}
                  </p>
                  <p className="truncate text-[11px] text-[var(--app-text-secondary)]">
                    {trx.id} • {trx.customer}
                  </p>
                </div>
                <span className="shrink-0 font-semibold text-[var(--app-primary-accent)] tabular-nums">
                  {formatRupiah(trx.amount)}
                </span>
              </button>
            ))}
          </div>
        )}

        {searchResults.menu.length > 0 && (
          <div>
            <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--app-text-muted)]">
              {copy.searchGroupMenus}
            </p>
            {searchResults.menu.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectMenu?.('inventory');
                  closeAllSearch();
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-[var(--app-surface-secondary)]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <ProductThumbnail
                    name={item.name}
                    product={item.rawProduct || item}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[var(--app-text-primary)]">
                      {item.name}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-medium text-[var(--app-text-secondary)] tabular-nums">
                  {formatRupiah(item.price)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <header className="relative z-30 shrink-0 border-b border-[var(--app-border)] bg-[var(--app-topbar-bg)] transition-colors">
      <div className="flex h-14 items-center justify-between gap-2 px-3 md:min-h-[70px] md:h-auto md:gap-4 md:px-6 lg:px-8">
        {/* Left: Mobile drawer trigger + compact brand (mobile) / search input (desktop) */}
        <div className="flex min-w-0 items-center gap-2 md:flex-1 md:gap-3">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label={copy.openMenu}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] md:h-11 md:w-11 lg:hidden"
          >
            <Menu className="h-[18px] w-[18px] md:h-5 md:w-5" aria-hidden="true" />
          </button>

          {/* Compact Brand Mark & Title (< md) */}
          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <BrandLogoMark size="sm" animated={false} />
            <span className="truncate text-sm font-semibold text-[var(--app-text-primary)]">
              Pumpkinut
            </span>
          </div>

          {/* Inline Global Search (md and up) */}
          <div
            ref={searchWrapRef}
            className="relative hidden w-full max-w-[380px] min-w-0 md:block"
          >
            <label htmlFor="dashboard-global-search" className="sr-only">
              {copy.searchPlaceholder}
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <input
              id="dashboard-global-search"
              type="search"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setSearchOpen(true);
              }}
              placeholder={copy.searchPlaceholder}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-10 pr-9 text-sm text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={lang === 'ID' ? 'Hapus pencarian' : 'Clear search'}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {/* Quick search dropdown */}
            {searchOpen && searchQuery.trim().length > 0 && (
              <div
                role="region"
                aria-label={
                  lang === 'ID' ? 'Hasil pencarian cepat' : 'Quick search results'
                }
                className="anim-pop-in absolute left-0 right-0 top-[calc(100%+8px)] z-40 max-h-[360px] overflow-y-auto rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-2 shadow-xl"
              >
                {renderSearchResultsContent()}
              </div>
            )}
          </div>
        </div>

        {/* Right: Mobile (Search, Assistant, Notifications, Avatar) / Desktop (Lang, Theme, Assistant, Notifications, Profile) */}
        <div className="flex shrink-0 items-center gap-1.5 md:gap-2.5">
          {/* Mobile Search Icon Button */}
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen(true);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            aria-label={copy.searchPlaceholder}
            aria-expanded={mobileSearchOpen}
            aria-haspopup="dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] md:hidden"
          >
            <Search className="h-[17px] w-[17px]" aria-hidden="true" />
          </button>

          {/* Desktop Language Switcher & Theme Toggle (hidden on < md; moved into Avatar menu on mobile) */}
          <div className="hidden md:flex md:items-center md:gap-2.5">
            <div
              role="group"
              aria-label={lang === 'ID' ? 'Pilih Bahasa' : 'Select Language'}
              className="app-lang-seg"
            >
              <span
                aria-hidden="true"
                style={{
                  transform:
                    lang === 'EN' ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)',
                }}
                className="app-lang-thumb pointer-events-none"
              />
              {['ID', 'EN'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={`focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    lang === code ? 'is-active' : ''
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {(() => {
              const themeTooltipText = darkMode
                ? lang === 'ID'
                  ? 'Mode Gelap aktif — Klik untuk Mode Terang'
                  : 'Dark Mode active — Click for Light Mode'
                : lang === 'ID'
                  ? 'Mode Terang aktif — Klik untuk Mode Gelap'
                  : 'Light Mode active — Click for Dark Mode';
              return (
                <div className="group relative flex items-center">
                  <button
                    type="button"
                    onClick={() => setDarkMode(!darkMode)}
                    aria-label={
                      darkMode
                        ? lang === 'ID'
                          ? 'Aktifkan mode terang'
                          : 'Switch to light mode'
                        : lang === 'ID'
                          ? 'Aktifkan mode gelap'
                          : 'Switch to dark mode'
                    }
                    aria-pressed={darkMode}
                    aria-describedby="topbar-theme-tooltip"
                    className="app-theme-btn focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                  >
                    {darkMode ? (
                      <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
                    ) : (
                      <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
                    )}
                  </button>
                  <span
                    id="topbar-theme-tooltip"
                    role="tooltip"
                    className="pointer-events-none invisible absolute right-0 top-[calc(100%+8px)] z-50 w-max max-w-[min(240px,calc(100vw-24px))] rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-elevated)] px-2.5 py-1.5 text-[11px] font-semibold leading-snug text-[var(--app-text-primary)] opacity-0 shadow-lg transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
                  >
                    {themeTooltipText}
                  </span>
                </div>
              );
            })()}
          </div>

          {/* Assistant Quick Drawer Trigger */}
          {(() => {
            const isAssistantActive =
              isDrawerOpen || location.pathname === '/pusat-bantuan';
            return (
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileOpen(false);
                  if (location.pathname === '/pusat-bantuan') {
                    focusMainInput();
                    return;
                  }
                  toggleDrawer();
                }}
                title="Asisten PumpkinutFood"
                aria-label="Asisten PumpkinutFood"
                aria-expanded={isDrawerOpen}
                aria-haspopup="dialog"
                className={`app-ai-btn focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                  isAssistantActive ? 'is-active' : ''
                }`}
              >
                <Sparkles
                  className="app-ai-sparkle-icon h-[18px] w-[18px]"
                  aria-hidden="true"
                />
                {isAssistantActive && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--app-primary)]"
                  />
                )}
              </button>
            );
          })()}

          {/* Notification Bell */}
          <div ref={notifWrapRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-expanded={notifOpen}
              aria-haspopup="true"
              aria-label={
                unreadCount > 0
                  ? `${copy.notificationsTitle} (${unreadCount})`
                  : copy.notificationsTitle
              }
              className={`app-notif-btn focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                unreadCount > 0 ? 'has-unread' : ''
              } ${isBellPulsing ? 'is-pulsing' : ''}`}
            >
              <Bell
                className="app-notif-bell-icon h-[18px] w-[18px]"
                aria-hidden="true"
              />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-1 -top-1 flex items-center justify-center"
                >
                  {isBellPulsing && (
                    <span className="absolute inset-0 animate-ping rounded-full bg-[var(--app-primary)] opacity-75" />
                  )}
                  <span className="relative inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--app-primary)] px-1 text-[10px] font-extrabold leading-none text-white ring-2 ring-[var(--app-card-bg)] tabular-nums">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label={copy.notificationsTitle}
                className="app-notif-popover absolute right-0 top-[calc(100%+8px)] z-40 w-[300px] sm:w-[360px] max-w-[calc(100vw-24px)] rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-3 shadow-xl"
              >
                <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[var(--app-divider)] px-1 pb-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <h2 className="truncate text-sm font-bold text-[var(--app-text-primary)]">
                      {copy.notificationsTitle}
                    </h2>
                    {unreadCount > 0 && (
                      <span className="anim-pop-in rounded-full border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-primary-accent)] tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  {(unreadCount > 0 || safeNotifications.length > 0) && (
                    <div className="flex shrink-0 items-center gap-2.5">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllAsRead()}
                          className="btn-press inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-xs font-semibold text-[var(--app-primary-accent)] hover:underline"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{copy.markAllRead}</span>
                        </button>
                      )}
                      {safeNotifications.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void clearNotifications()}
                          className="btn-press rounded-lg px-1.5 py-0.5 text-xs font-semibold text-[var(--app-text-muted)] transition-colors hover:text-[var(--app-danger-text)] hover:underline"
                        >
                          {copy.clearNotifications || (lang === 'ID' ? 'Bersihkan' : 'Clear')}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {safeNotifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-3 py-7 text-center">
                    <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)]">
                      <Bell className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <p className="text-xs font-medium text-[var(--app-text-secondary)]">
                      {copy.noNotifications}
                    </p>
                  </div>
                ) : (
                  <ul className="max-h-96 space-y-1.5 overflow-y-auto overscroll-contain">
                    {safeNotifications.map((notif, index) => {
                      const titleText = lang === 'ID' ? notif.titleId : notif.titleEn;
                      const descText = lang === 'ID' ? notif.descId : notif.descEn;
                      const isStockNotif =
                        notif.type === 'stock' ||
                        /stok\s*(menipis|habis)|low\s*stock|out\s*of\s*stock/i.test(
                          titleText || '',
                        );
                      const isStockEmpty =
                        isStockNotif &&
                        (/stok\s*habis|out\s*of\s*stock/i.test(titleText || '') ||
                          /\(0\s+/i.test(descText || ''));
                      const isVoidNotif =
                        notif.type === 'void' ||
                        /void|dibatalkan/i.test(titleText || '');
                      const isStaffPendingNotif =
                        notif.type === 'staff_pending' ||
                        /menunggu aktif/i.test(titleText || '');

                      return (
                        <li
                          key={notif.id}
                          style={{ '--notif-i': Math.min(index, 6) }}
                          className="app-notif-item"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              void openNotification(notif);
                            }}
                            className={`flex w-full items-start gap-2.5 rounded-xl p-2.5 text-left transition-colors ${
                              notif.unread
                                ? isStockEmpty || isVoidNotif
                                  ? 'bg-[var(--app-danger-bg)]/75 hover:bg-[var(--app-danger-bg)]'
                                  : 'bg-[var(--app-primary-light)]/75 hover:bg-[var(--app-primary-light)]'
                                : 'hover:bg-[var(--app-surface-secondary)]'
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                                isStockEmpty || isVoidNotif
                                  ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                                  : isStockNotif || isStaffPendingNotif
                                    ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                                    : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                              }`}
                            >
                              {isStockEmpty ? (
                                <PackageX className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : isStockNotif ? (
                                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : isVoidNotif ? (
                                <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : isStaffPendingNotif ? (
                                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <p
                                  className={`text-xs font-bold leading-snug ${
                                    isStockEmpty || isVoidNotif
                                      ? 'text-[var(--app-danger-text)]'
                                      : isStockNotif || isStaffPendingNotif
                                        ? 'text-[var(--app-primary-accent)]'
                                        : 'text-[var(--app-text-primary)]'
                                  }`}
                                >
                                  {titleText}
                                </p>
                                <span
                                  aria-hidden="true"
                                  className={`mt-1 h-2 w-2 shrink-0 rounded-full transition-[opacity,transform] duration-200 ${
                                    isStockEmpty || isVoidNotif
                                      ? 'bg-[var(--app-danger)]'
                                      : 'bg-[var(--app-primary)]'
                                  } ${
                                    notif.unread
                                      ? 'scale-100 opacity-100'
                                      : 'scale-0 opacity-0'
                                  }`}
                                />
                              </div>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                                {descText}
                              </p>
                              <p className="mt-1 text-[10px] font-medium text-[var(--app-text-muted)]">
                                {lang === 'ID' ? notif.timeId : notif.timeEn}
                              </p>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Profile Dropdown */}
          <div ref={profileWrapRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-expanded={profileOpen}
              aria-haspopup="true"
              aria-label={`${profileMeta.name}, ${
                lang === 'ID' ? profileMeta.roleId : profileMeta.roleEn
              }`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-transparent p-0 text-left transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] md:h-11 md:w-auto md:gap-2.5 md:px-1.5 md:py-1"
            >
              <div className="hidden text-right md:block">
                <p className="text-xs font-bold leading-tight text-[var(--app-text-primary)]">
                  {profileMeta.name}
                </p>
                <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                  {lang === 'ID' ? profileMeta.roleId : profileMeta.roleEn}
                </p>
              </div>

              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary)] text-xs font-bold text-white shadow-2xs md:rounded-full">
                {profileMeta.initials}
              </div>

              <ChevronDown
                aria-hidden="true"
                className="hidden h-4 w-4 text-[var(--app-text-muted)] md:block"
              />
            </button>

            {profileOpen && (
              <div
                role="menu"
                aria-label={lang === 'ID' ? 'Menu Akun' : 'Account Menu'}
                className="anim-pop-in absolute right-0 top-[calc(100%+8px)] z-40 w-[264px] max-w-[calc(100vw-24px)] rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-2 shadow-xl"
              >
                <div className="border-b border-[var(--app-divider)] px-3 py-2.5">
                  <p className="text-xs font-bold text-[var(--app-text-primary)]">
                    {profileMeta.name}
                  </p>
                  <p className="text-[11px] text-[var(--app-text-secondary)]">
                    {profileMeta.email}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-[var(--app-primary-accent)]">
                    {profileMeta.storeName}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-snug text-[var(--app-text-muted)]">
                    {profileMeta.storeAddress}
                  </p>
                </div>

                {/* Mobile-only Preferences Block (Bahasa + Mode Tampilan) */}
                <div className="space-y-2 border-b border-[var(--app-divider)] px-3 py-2.5 md:hidden">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--app-text-secondary)]">
                      {lang === 'ID' ? 'Bahasa' : 'Language'}
                    </span>
                    <div
                      role="group"
                      aria-label={lang === 'ID' ? 'Pilih Bahasa' : 'Select Language'}
                      className="inline-flex items-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-0.5"
                    >
                      {['ID', 'EN'].map((code) => {
                        const isActive = lang === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setLang(code)}
                            aria-pressed={isActive}
                            className={`min-h-[28px] rounded-md px-2.5 text-[11px] font-bold transition-colors ${
                              isActive
                                ? 'bg-[var(--app-card-bg)] text-[var(--app-primary-accent)] shadow-2xs'
                                : 'text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                            }`}
                          >
                            {code}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--app-text-secondary)]">
                      {lang === 'ID' ? 'Mode Tampilan' : 'Appearance'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDarkMode(!darkMode)}
                      aria-pressed={darkMode}
                      className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 text-[11px] font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)]"
                    >
                      {darkMode ? (
                        <>
                          <Moon className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                          <span>{lang === 'ID' ? 'Gelap' : 'Dark'}</span>
                        </>
                      ) : (
                        <>
                          <Sun className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                          <span>{lang === 'ID' ? 'Terang' : 'Light'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="py-1.5 space-y-0.5">
                  {canOpenOutletSettings && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectMenu('outlet-settings');
                        setProfileOpen(false);
                      }}
                      className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                    >
                      <Settings className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                      <span>{copy.profileManageAccount}</span>
                    </button>
                  )}

                  {canOpenAccessControl && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectMenu('access-control');
                        setProfileOpen(false);
                      }}
                      className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                    >
                      <ShieldCheck
                        className="h-4 w-4 text-[var(--app-text-muted)]"
                        aria-hidden="true"
                      />
                      <span>{copy.profileAccessControl}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectMenu('help-center');
                      setProfileOpen(false);
                    }}
                    className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                  >
                    <LifeBuoy
                      className="h-4 w-4 text-[var(--app-text-muted)]"
                      aria-hidden="true"
                    />
                    <span>{copy.profileHelpCenter}</span>
                  </button>
                </div>

                <div className="border-t border-[var(--app-divider)] pt-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-danger-text)] transition-colors hover:bg-[var(--app-danger-bg)]"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{copy.profileSignOut}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Search Command Overlay (< md) */}
      {mobileSearchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={copy.searchPlaceholder}
          className="fixed inset-0 z-50 flex flex-col bg-[var(--app-overlay-bg)] p-3 pt-4 md:hidden"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setMobileSearchOpen(false);
            }
          }}
        >
          <div className="anim-pop-in mx-auto flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] shadow-2xl">
            <div className="flex items-center gap-2 border-b border-[var(--app-divider)] px-3 py-2.5">
              <Search
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-[var(--app-text-muted)]"
              />
              <label htmlFor="mobile-global-search" className="sr-only">
                {copy.searchPlaceholder}
              </label>
              <input
                ref={mobileSearchInputRef}
                id="mobile-global-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={copy.searchPlaceholder}
                className="h-10 min-w-0 flex-1 bg-transparent text-base text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={lang === 'ID' ? 'Hapus pencarian' : 'Clear search'}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileSearchOpen(false)}
                className="shrink-0 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
              >
                {lang === 'ID' ? 'Tutup' : 'Close'}
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
              {renderSearchResultsContent()}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
