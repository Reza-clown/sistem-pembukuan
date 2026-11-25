import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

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
  children,
}) {
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="relative flex h-dvh w-full overflow-hidden bg-[var(--app-page-bg)] text-[var(--app-text-primary)] transition-colors">
        <Sidebar
          lang={lang}
          copy={copy}
          activeMenu={activeMenu}
          onSelectMenu={onSelectMenu}
          onLogout={onLogout}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          userPermissions={userPermissions}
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
            onLogout={onLogout}
            uiState={uiState}
            onChangeUiState={onChangeUiState}
          />

          <div className={`relative flex-1 overflow-y-auto overflow-x-hidden ${scrollAreaClassName}`}>
            <main
              key={location.pathname}
              className="anim-page-enter mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-7 sm:py-8 lg:px-10 lg:py-9"
            >
              {children}
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}
