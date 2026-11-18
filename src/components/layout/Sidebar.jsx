import React, { useEffect } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  History,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  Package,
  QrCode,
  Receipt,
  Settings,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import { SIDEBAR_NAVIGATION } from '../../constants/dashboardData';
import { PumpkinBrandIcon } from '../dashboard/CulinaryIcons';

const ICON_MAP = {
  LayoutGrid,
  Receipt,
  History,
  Package,
  Users,
  BarChart3,
  Star,
  QrCode,
  Settings,
  ShieldCheck,
  LifeBuoy,
  LogOut,
};

export default function Sidebar({
  lang,
  copy,
  activeMenu,
  onSelectMenu,
  onLogout,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleItemClick = (itemId) => {
    if (itemId === 'logout') {
      onCloseMobile();
      onLogout();
      return;
    }
    onSelectMenu(itemId);
    onCloseMobile();
  };

  const renderNavItem = (item, isCollapsedView) => {
    const IconComponent = ICON_MAP[item.icon] || LayoutGrid;
    const label = lang === 'ID' ? item.labelId : item.labelEn;
    const isActive = activeMenu === item.id;
    const isLogout = item.id === 'logout';

    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => handleItemClick(item.id)}
          aria-current={isActive ? 'page' : undefined}
          title={isCollapsedView ? label : undefined}
          aria-label={isCollapsedView ? label : undefined}
          className={`group flex w-full min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F15A24] ${
            isCollapsedView ? 'justify-center px-0' : 'justify-between gap-3'
          } ${
            isActive
              ? 'bg-[#1D2333] font-semibold text-white'
              : isLogout
                ? 'text-slate-300 hover:bg-rose-500/10 hover:text-rose-300'
                : 'text-slate-300 hover:bg-[#191F2E] hover:text-white'
          }`}
        >
          <span
            className={`flex items-center ${
              isCollapsedView ? 'justify-center' : 'gap-3 min-w-0'
            }`}
          >
            <IconComponent
              aria-hidden="true"
              className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                isActive
                  ? 'text-[#F15A24]'
                  : isLogout
                    ? 'text-slate-400 group-hover:text-rose-300'
                    : 'text-slate-400 group-hover:text-slate-200'
              }`}
            />
            {!isCollapsedView && (
              <span className="truncate text-left">{label}</span>
            )}
          </span>
          {!isCollapsedView && isActive && (
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-[#F15A24]"
            />
          )}
        </button>
      </li>
    );
  };

  const renderSidebarBody = (isCollapsedView, showMobileClose) => (
    <div className="flex h-full flex-col bg-[#121621] text-slate-300">
      {/* Brand header */}
      <div
        className={`flex items-center border-b border-slate-800/80 px-4 py-4 ${
          isCollapsedView ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F4722B] to-[#D9531E] text-white shadow-sm">
            <PumpkinBrandIcon className="h-6 w-6" />
          </div>

          {!isCollapsedView && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold tracking-tight text-white">
                  {copy.brandName}
                </span>
                <span className="shrink-0 rounded-md bg-[#D9531E]/25 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#FF8A5B] border border-[#D9531E]/40">
                  {copy.brandBadge}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-400">
                {copy.brandSubtitle}
              </p>
            </div>
          )}
        </div>

        {showMobileClose && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={copy.closeMenu}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-[#F15A24]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Scrollable navigation */}
      <nav
        aria-label={lang === 'ID' ? 'Navigasi Utama' : 'Primary Navigation'}
        className="flex-1 overflow-y-auto px-3 py-4 space-y-6"
      >
        <div>
          {!isCollapsedView && (
            <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400">
              {copy.mainMenuTitle}
            </p>
          )}
          <ul className="space-y-1">
            {SIDEBAR_NAVIGATION.main.map((item) =>
              renderNavItem(item, isCollapsedView),
            )}
          </ul>
        </div>

        <div>
          {!isCollapsedView && (
            <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400">
              {copy.systemMenuTitle}
            </p>
          )}
          <ul className="space-y-1">
            {SIDEBAR_NAVIGATION.system
              .filter((item) => item.id !== 'logout')
              .map((item) => renderNavItem(item, isCollapsedView))}
          </ul>
        </div>
      </nav>

      {/* Footer logout & desktop collapse trigger */}
      <div className="border-t border-slate-800/80 px-3 py-3 space-y-1.5">
        <ul className="list-none p-0 m-0">
          {renderNavItem(
            SIDEBAR_NAVIGATION.system.find((item) => item.id === 'logout'),
            isCollapsedView,
          )}
        </ul>

        {!showMobileClose && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={
              isCollapsedView ? copy.expandSidebar : copy.collapseSidebar
            }
            className="hidden lg:flex w-full min-h-[40px] items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#171C2A] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-[#1E2436] hover:text-white focus-visible:outline-2 focus-visible:outline-[#F15A24]"
          >
            {isCollapsedView ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>{copy.collapseSidebar}</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-slate-800/90 transition-[width] duration-200 ${
          collapsed ? 'w-[78px]' : 'w-[264px]'
        }`}
      >
        <div className="sticky top-0 h-screen">
          {renderSidebarBody(collapsed, false)}
        </div>
      </aside>

      {/* Tablet & Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ID' ? 'Menu Navigasi' : 'Navigation Drawer'}
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[276px] max-w-[85vw] shadow-2xl">
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
