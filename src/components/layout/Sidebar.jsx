import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  ChevronDown,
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
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  SIDEBAR_CATEGORIES,
  SIDEBAR_CATEGORY_STORAGE_KEY,
  SIDEBAR_FOOTER_ITEMS,
  filterCategoriesByAccess,
  findCategoryIdByMenuId,
  getDefaultOpenCategories,
  resolveActiveMenuId,
} from '../../constants/navigationData';

const ICON_MAP = {
  LayoutGrid,
  Receipt,
  History,
  Package,
  Truck,
  Users,
  BarChart3,
  Star,
  QrCode,
  Settings,
  ShieldCheck,
  LifeBuoy,
  LogOut,
};

function readInitialOpenCategories(activeCategoryId) {
  const defaults = getDefaultOpenCategories();
  try {
    const raw = window.localStorage.getItem(SIDEBAR_CATEGORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const merged = { ...defaults, ...parsed };
        if (activeCategoryId) {
          merged[activeCategoryId] = true;
        }
        return merged;
      }
    }
  } catch {
    // Fall back to default open categories when storage is unavailable.
  }
  return defaults;
}

function writeOpenCategories(state) {
  try {
    window.localStorage.setItem(
      SIDEBAR_CATEGORY_STORAGE_KEY,
      JSON.stringify(state),
    );
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
}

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
  userPermissions = null,
}) {
  const location = useLocation();
  const resolvedActiveMenu = resolveActiveMenuId(activeMenu, location.pathname);
  const activeCategoryId = useMemo(
    () => findCategoryIdByMenuId(resolvedActiveMenu),
    [resolvedActiveMenu],
  );

  const visibleCategories = useMemo(
    () => filterCategoriesByAccess(SIDEBAR_CATEGORIES, userPermissions),
    [userPermissions],
  );

  const [openCategories, setOpenCategories] = useState(() =>
    readInitialOpenCategories(activeCategoryId),
  );
  const [prevActiveCategoryId, setPrevActiveCategoryId] =
    useState(activeCategoryId);

  if (activeCategoryId && activeCategoryId !== prevActiveCategoryId) {
    setPrevActiveCategoryId(activeCategoryId);
    if (!openCategories[activeCategoryId]) {
      setOpenCategories((prev) => ({ ...prev, [activeCategoryId]: true }));
    }
  }

  useEffect(() => {
    writeOpenCategories(openCategories);
  }, [openCategories]);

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

  const handleToggleCategory = (categoryId) => {
    setOpenCategories((prev) => ({
      ...prev,
      [categoryId]: !prev[categoryId],
    }));
  };

  const handleItemClick = (event, item) => {
    if (item.id === 'logout') {
      onCloseMobile();
      onLogout();
      return;
    }

    if (onSelectMenu) {
      event.preventDefault();
      onSelectMenu(item.id);
    }
    onCloseMobile();
  };

  const renderNavItem = (item, isCollapsedView) => {
    if (!item) return null;
    const IconComponent = ICON_MAP[item.icon] || LayoutGrid;
    const label = lang === 'ID' ? item.labelId : item.labelEn;
    const isActive = resolvedActiveMenu === item.id;
    const isLogout = item.id === 'logout';

    const sharedClasses = `group flex w-full min-h-[44px] lg:min-h-[38px] items-center rounded-xl px-3 py-2 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] ${
      isCollapsedView ? 'justify-center px-0' : 'justify-between gap-2.5'
    } ${
      isActive
        ? 'bg-[var(--sidebar-active-bg)] font-semibold text-[var(--sidebar-active-text)]'
        : 'text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-hover-text)]'
    }`;

    const content = (
      <>
        <span
          className={`flex items-center ${
            isCollapsedView ? 'justify-center' : 'gap-3 min-w-0 flex-1'
          }`}
        >
          <IconComponent
            aria-hidden="true"
            className={`h-[18px] w-[18px] shrink-0 transition-colors duration-150 ${
              isActive
                ? 'text-[var(--sidebar-active-icon)]'
                : 'text-[var(--sidebar-icon)] group-hover:text-[var(--sidebar-hover-text)]'
            }`}
          />
          {!isCollapsedView && (
            <span className="text-left leading-snug break-words">{label}</span>
          )}
        </span>
        {!isCollapsedView && isActive && (
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full bg-[var(--sidebar-accent-indicator)]"
          />
        )}
      </>
    );

    if (isLogout) {
      return (
        <li key={item.id}>
          <button
            type="button"
            onClick={(event) => handleItemClick(event, item)}
            title={isCollapsedView ? label : undefined}
            aria-label={isCollapsedView ? label : undefined}
            className={sharedClasses}
          >
            {content}
          </button>
        </li>
      );
    }

    return (
      <li key={item.id}>
        <Link
          to={item.route}
          onClick={(event) => handleItemClick(event, item)}
          aria-current={isActive ? 'page' : undefined}
          title={isCollapsedView ? label : undefined}
          aria-label={isCollapsedView ? label : undefined}
          className={sharedClasses}
        >
          {content}
        </Link>
      </li>
    );
  };

  const renderSidebarBody = (isCollapsedView, showMobileClose, idPrefix) => (
    <div className="flex h-full flex-col bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] transition-colors">
      {/* Brand header */}
      <div
        className={`flex items-center border-b border-[var(--sidebar-divider)] px-4 py-4 ${
          isCollapsedView ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/logo-pumpkinut.png"
            alt="Logo Pumpkinut"
            width={40}
            height={40}
            className="h-10 w-10 shrink-0 rounded-xl object-contain"
          />

          {!isCollapsedView && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold tracking-tight text-[var(--app-text-primary)]">
                  {copy.brandName}
                </span>
                <span className="shrink-0 rounded-md border border-[var(--sidebar-badge-border)] bg-[var(--sidebar-badge-bg)] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[var(--sidebar-badge-text)]">
                  {copy.brandBadge}
                </span>
              </div>
              <p className="truncate text-[11px] text-[var(--sidebar-text-secondary)]">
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
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--sidebar-icon)] transition-colors hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-hover-text)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Scrollable categorized navigation */}
      <nav
        aria-label={lang === 'ID' ? 'Navigasi Utama' : 'Primary Navigation'}
        className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3.5 space-y-3"
      >
        {visibleCategories.map((category, index) => {
          const categoryLabel =
            lang === 'ID' ? category.labelId : category.labelEn;
          const isOpen = Boolean(openCategories[category.id]);
          const hasActiveItem = category.items.some(
            (item) => item.id === resolvedActiveMenu,
          );
          const panelId = `${idPrefix}-category-panel-${category.id}`;
          const dividerClass =
            index > 0 ? 'border-t border-[var(--sidebar-divider)] pt-3' : '';

          if (isCollapsedView) {
            return (
              <div key={category.id} className={dividerClass}>
                <ul className="space-y-1">
                  {category.items.map((item) => renderNavItem(item, true))}
                </ul>
              </div>
            );
          }

          return (
            <section
              key={category.id}
              aria-labelledby={`${idPrefix}-category-label-${category.id}`}
              className={dividerClass}
            >
              <button
                type="button"
                id={`${idPrefix}-category-label-${category.id}`}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => handleToggleCategory(category.id)}
                className="group flex w-full min-h-[44px] lg:min-h-[30px] items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left transition-colors hover:bg-[var(--sidebar-hover-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <span
                  className={`text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                    hasActiveItem
                      ? 'text-[var(--sidebar-text)]'
                      : 'text-[var(--sidebar-text-secondary)] group-hover:text-[var(--sidebar-hover-text)]'
                  }`}
                >
                  {categoryLabel}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 text-[var(--sidebar-icon)] transition-transform duration-200 ease-out group-hover:text-[var(--sidebar-hover-text)] ${
                    isOpen ? 'rotate-0' : '-rotate-90'
                  }`}
                />
              </button>

              <div
                id={panelId}
                aria-hidden={!isOpen}
                inert={!isOpen}
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  isOpen
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <ul className="space-y-0.5 pt-1">
                    {category.items.map((item) => renderNavItem(item, false))}
                  </ul>
                </div>
              </div>
            </section>
          );
        })}
      </nav>

      {/* Footer logout & desktop collapse trigger */}
      <div className="border-t border-[var(--sidebar-divider)] px-3 py-3 space-y-1.5">
        <ul className="list-none p-0 m-0">
          {SIDEBAR_FOOTER_ITEMS.map((item) =>
            renderNavItem(item, isCollapsedView),
          )}
        </ul>

        {!showMobileClose && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={
              isCollapsedView ? copy.expandSidebar : copy.collapseSidebar
            }
            className="hidden lg:flex w-full min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[var(--sidebar-divider)] bg-[var(--sidebar-collapse-bg)] px-3 py-2 text-xs font-medium text-[var(--sidebar-text-secondary)] transition-colors hover:bg-[var(--sidebar-collapse-hover)] hover:text-[var(--sidebar-hover-text)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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
        className={`hidden h-full lg:block shrink-0 border-r border-[var(--sidebar-divider)] transition-[width] duration-200 ${
          collapsed ? 'w-[78px]' : 'w-[268px]'
        }`}
      >
        <div className="h-full">
          {renderSidebarBody(collapsed, false, 'desktop')}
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
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] shadow-2xl">
            {renderSidebarBody(false, true, 'mobile')}
          </aside>
        </div>
      )}
    </>
  );
}
