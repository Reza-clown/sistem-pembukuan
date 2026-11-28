import React, { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/authStore';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'pumpkinut_sidebar_collapsed_v1';

function readInitialCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function DashboardLayout({
  lang,
  setLang,
  darkMode,
  setDarkMode,
  copy,
  activeMenu,
  onSelectMenu,
  onLogout,
  searchQuery,
  setSearchQuery,
  transactions,
  menus,
  staff,
  notifications,
  onMarkAllNotificationsRead,
  onMarkNotificationRead,
  onInspectTransaction,
  onOpenRecipeModal,
  onInspectStaff,
  uiState,
  onChangeUiState,
  userPermissions = null,
  scrollAreaClassName = '',
  disableAutoStagger = false,
  children,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, permissions, userIdentity, session } = useAuth();
  const scrollAreaRef = useRef(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readInitialCollapsed);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    if (onLogout) {
      onLogout();
    } else {
      navigate('/login', { replace: true });
    }
  };

  useLayoutEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
  }, [location.pathname]);

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage restrictions.
      }
      return next;
    });
  };

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-[var(--app-page-bg)] text-[var(--app-text-primary)]">
      <Sidebar
        lang={lang}
        copy={copy}
        activeMenu={activeMenu}
        onSelectMenu={onSelectMenu}
        onLogout={handleLogout}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        userPermissions={userPermissions || permissions}
        userRole={userIdentity?.roleId || session?.role}
      />

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar
          lang={lang}
          setLang={setLang}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          copy={copy}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          transactions={transactions}
          menus={menus}
          staff={staff}
          notifications={notifications}
          onMarkAllNotificationsRead={onMarkAllNotificationsRead}
          onMarkNotificationRead={onMarkNotificationRead}
          onOpenMobileSidebar={() => setMobileMenuOpen(true)}
          onSelectMenu={onSelectMenu}
          onInspectTransaction={onInspectTransaction}
          onOpenRecipeModal={onOpenRecipeModal}
          onInspectStaff={onInspectStaff}
          onLogout={handleLogout}
          uiState={uiState}
          onChangeUiState={onChangeUiState}
        />

        <div
          ref={scrollAreaRef}
          className={`relative flex-1 overflow-y-auto overflow-x-hidden ${scrollAreaClassName}`}
        >
          <main
            key={location.pathname}
            className={`app-menu-main mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-7 sm:py-7 lg:px-9 lg:py-8 ${
              disableAutoStagger ? 'anim-page-enter' : 'app-menu-stagger'
            }`}
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
