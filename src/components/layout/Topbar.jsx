import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { USER_PROFILE } from '../../constants/dashboardData';
import { ProductThumbnail } from '../dashboard/CulinaryIcons';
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
  staff,
  notifications,
  onMarkAllNotificationsRead,
  onMarkNotificationRead,
  onOpenMobileSidebar,
  onSelectMenu,
  onInspectTransaction,
  onOpenRecipeModal,
  onInspectStaff,
  onLogout,
  uiState,
  onChangeUiState,
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [outletSettings, setOutletSettings] = useState(() => getOutletSettings());
  const [catalogProducts, setCatalogProducts] = useState(() => getProducts());

  useEffect(() => {
    const syncSettings = (event) => {
      setOutletSettings(event?.detail || getOutletSettings());
    };
    const syncProducts = (event) => {
      setCatalogProducts(
        Array.isArray(event?.detail) ? event.detail : getProducts(),
      );
    };
    window.addEventListener(OUTLET_SETTINGS_UPDATED_EVENT, syncSettings);
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
    return () => {
      window.removeEventListener(OUTLET_SETTINGS_UPDATED_EVENT, syncSettings);
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
    };
  }, []);

  const profileMeta = useMemo(
    () => ({
      name: outletSettings?.owner?.name || USER_PROFILE.name,
      roleId: outletSettings?.owner?.roleId || USER_PROFILE.roleId,
      roleEn: outletSettings?.owner?.roleEn || USER_PROFILE.roleEn,
      initials: outletSettings?.owner?.initials || USER_PROFILE.initials,
      email: outletSettings?.owner?.email || USER_PROFILE.email,
      outletName: outletSettings?.profile?.displayName || USER_PROFILE.outletName,
      outletAddress: outletSettings?.profile?.address || USER_PROFILE.outletAddress,
    }),
    [outletSettings],
  );

  const searchWrapRef = useRef(null);
  const notifWrapRef = useRef(null);
  const profileWrapRef = useRef(null);

  const unreadCount = useMemo(
    () => notifications.filter((item) => item.unread).length,
    [notifications],
  );

  const enrichedMenus = useMemo(() => {
    const byId = new Map();
    const bySku = new Map();
    for (const prod of catalogProducts) {
      byId.set(prod.id, prod);
      bySku.set(String(prod.sku ?? '').trim().replace(/^#/, '').toUpperCase(), prod);
    }
    return menus.map((item) => {
      if (item.rawProduct) return item;
      const matched =
        byId.get(item.id) ||
        bySku.get(String(item.sku ?? '').trim().replace(/^#/, '').toUpperCase()) ||
        null;
      return matched ? { ...item, rawProduct: matched } : item;
    });
  }, [menus, catalogProducts]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { trx: [], menu: [], people: [], total: 0 };

    const trx = transactions
      .filter(
        (item) =>
          item.id.toLowerCase().includes(q) ||
          item.menu.toLowerCase().includes(q) ||
          item.customer.toLowerCase().includes(q) ||
          item.cashier.toLowerCase().includes(q),
      )
      .slice(0, 3);

    const menu = enrichedMenus
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q),
      )
      .slice(0, 3);

    const people = staff
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.roleId.toLowerCase().includes(q) ||
          item.roleEn.toLowerCase().includes(q),
      )
      .slice(0, 2);

    return {
      trx,
      menu,
      people,
      total: trx.length + menu.length + people.length,
    };
  }, [searchQuery, transactions, enrichedMenus, staff]);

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

  return (
    <header className="relative z-30 shrink-0 border-b border-slate-200/80 bg-white transition-colors dark:border-slate-800 dark:bg-[#131926]">
      <div className="flex min-h-[70px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
        {/* Left: Mobile drawer trigger + search input */}
        <div className="flex flex-1 items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label={copy.openMenu}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div
            ref={searchWrapRef}
            className="relative w-full max-w-[380px] min-w-0"
          >
            <label htmlFor="dashboard-global-search" className="sr-only">
              {copy.searchPlaceholder}
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-10 pr-9 text-sm text-slate-800 placeholder:text-slate-400 transition-colors focus:border-[#D9531E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9531E]/15 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-orange-400 dark:focus:bg-slate-800"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={lang === 'ID' ? 'Hapus pencarian' : 'Clear search'}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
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
                className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 max-h-[360px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
              >
                {searchResults.total === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    {copy.searchEmpty}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {searchResults.trx.length > 0 && (
                      <div>
                        <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {copy.searchGroupTransactions}
                        </p>
                        {searchResults.trx.map((trx) => (
                          <button
                            key={trx.id}
                            type="button"
                            onClick={() => {
                              onInspectTransaction(trx);
                              setSearchOpen(false);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                                {trx.menu}
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {trx.id} • {trx.customer}
                              </p>
                            </div>
                            <span className="shrink-0 font-semibold text-[#C24615] dark:text-orange-400 tabular-nums">
                              {formatRupiah(trx.amount)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.menu.length > 0 && (
                      <div>
                        <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {copy.searchGroupMenus}
                        </p>
                        {searchResults.menu.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onOpenRecipeModal(item);
                              setSearchOpen(false);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <ProductThumbnail
                                iconKey={
                                  item.iconKey ||
                                  item.rawProduct?.iconKey ||
                                  'pie'
                                }
                                product={item.rawProduct || item}
                                size="xs"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {item.sku}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                              {formatRupiah(item.price)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.people.length > 0 && (
                      <div>
                        <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {copy.searchGroupStaff}
                        </p>
                        {searchResults.people.map((person) => (
                          <button
                            key={person.id}
                            type="button"
                            onClick={() => {
                              onInspectStaff(person);
                              setSearchOpen(false);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              {person.name}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {lang === 'ID' ? person.roleId : person.roleEn}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Language, Theme, Notifications, Profile */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {/* Language Switcher */}
          <div
            role="group"
            aria-label={lang === 'ID' ? 'Pilih Bahasa' : 'Select Language'}
            className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          >
            {['ID', 'EN'].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`h-8 rounded-lg px-2 sm:px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#D9531E] ${
                  lang === code
                    ? 'bg-white text-[#C24615] shadow-xs dark:bg-slate-700 dark:text-orange-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          {/* Theme Toggle */}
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
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:border-slate-700 dark:bg-slate-800 dark:text-amber-400 dark:hover:bg-slate-700"
          >
            {darkMode ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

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
              className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#F15A24] ring-2 ring-white dark:ring-slate-800"
                />
              )}
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label={copy.notificationsTitle}
                className="absolute right-0 top-[calc(100%+8px)] z-40 w-[300px] sm:w-[340px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      {copy.notificationsTitle}
                    </h2>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#C24615] hover:underline dark:text-orange-400"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.markAllRead}</span>
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    {copy.noNotifications}
                  </p>
                ) : (
                  <ul className="space-y-1.5 max-h-[300px] overflow-y-auto">
                    {notifications.map((notif) => (
                      <li key={notif.id}>
                        <button
                          type="button"
                          onClick={() => onMarkNotificationRead(notif.id)}
                          className={`w-full rounded-xl p-2.5 text-left transition-colors ${
                            notif.unread
                              ? 'bg-orange-50/70 hover:bg-orange-50 dark:bg-orange-950/30 dark:hover:bg-orange-950/50'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                              {lang === 'ID' ? notif.titleId : notif.titleEn}
                            </p>
                            {notif.unread && (
                              <span
                                aria-hidden="true"
                                className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#F15A24]"
                              />
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                            {lang === 'ID' ? notif.descId : notif.descEn}
                          </p>
                          <p className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            {lang === 'ID' ? notif.timeId : notif.timeEn}
                          </p>
                        </button>
                      </li>
                    ))}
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
              className="flex h-11 items-center gap-2.5 rounded-xl border border-transparent px-1.5 py-1 text-left transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:hover:bg-slate-800"
            >
              <div className="hidden text-right md:block">
                <p className="text-xs font-bold leading-tight text-slate-900 dark:text-white">
                  {profileMeta.name}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'ID' ? profileMeta.roleId : profileMeta.roleEn}
                </p>
              </div>

              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F4722B] to-[#D9531E] text-xs font-bold text-white shadow-xs">
                {profileMeta.initials}
              </div>

              <ChevronDown
                aria-hidden="true"
                className="hidden h-4 w-4 text-slate-400 sm:block"
              />
            </button>

            {profileOpen && (
              <div
                role="menu"
                aria-label={lang === 'ID' ? 'Menu Akun' : 'Account Menu'}
                className="absolute right-0 top-[calc(100%+8px)] z-40 w-[264px] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
              >
                <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {profileMeta.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {profileMeta.email}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-[#C24615] dark:text-orange-400">
                    {profileMeta.outletName}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                    {profileMeta.outletAddress}
                  </p>
                </div>

                <div className="py-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectMenu('outlet-settings');
                      setProfileOpen(false);
                    }}
                    className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Settings className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <span>{copy.profileManageAccount}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectMenu('access-control');
                      setProfileOpen(false);
                    }}
                    className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <ShieldCheck
                      className="h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <span>{copy.profileAccessControl}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectMenu('help-center');
                      setProfileOpen(false);
                    }}
                    className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <LifeBuoy
                      className="h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <span>{copy.profileHelpCenter}</span>
                  </button>
                </div>

                {/* UI State Verification Controls */}
                <div className="border-t border-slate-100 px-3 py-2 dark:border-slate-800">
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {copy.profileStatePreview}
                  </p>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { id: 'ready', label: 'Normal' },
                      { id: 'loading', label: 'Load' },
                      { id: 'empty', label: 'Empty' },
                      { id: 'error', label: 'Error' },
                    ].map((stateOption) => (
                      <button
                        key={stateOption.id}
                        type="button"
                        onClick={() => {
                          onChangeUiState(stateOption.id);
                          setProfileOpen(false);
                        }}
                        className={`rounded-lg py-1 text-[11px] font-semibold transition-colors ${
                          uiState === stateOption.id
                            ? 'bg-[#C24615] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                        }`}
                      >
                        {stateOption.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-1.5 dark:border-slate-800">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="flex w-full min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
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
    </header>
  );
}
