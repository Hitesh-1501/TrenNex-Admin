import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Shapes,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Brand } from '@/components/navigation/Brand';
import {
  navigation,
  navigationItemForPath,
  type NavigationGroup,
} from '@/config/navigation';
import { cn } from '@/utils/cn';
import { ACTIVE_PROJECT_ID, FRESH_C7_PROJECT_ID } from '@/config/environment';

function SidebarContent({
  collapsed,
  onNavigate,
  groups,
  staging,
  onSignOut,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  groups: NavigationGroup[];
  staging: boolean;
  onSignOut?: () => void;
}) {
  const demo =
    staging &&
    import.meta.env.DEV &&
    import.meta.env.VITE_PREVIEW_MODE === 'emulator';
  const freshC7 = staging && ACTIVE_PROJECT_ID === FRESH_C7_PROJECT_ID;
  return (
    <>
      <div className="sidebar-brand">
        <Brand compact={collapsed} />
      </div>
      <nav aria-label="Main navigation" className="sidebar-nav">
        {groups.map((group) => (
          <div className="nav-group" key={group.label}>
            <div className="nav-group-title">
              {collapsed ? (
                <span className="sr-only">{group.label}</span>
              ) : (
                group.label
              )}
            </div>
            {group.items.map((item) => (
              <NavLink
                key={item.path}
                end={item.path === '/'}
                to={item.path}
                title={collapsed ? item.label : undefined}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn('nav-link', isActive && 'nav-link-active')
                }
              >
                <item.icon size={19} strokeWidth={1.8} aria-hidden="true" />
                <span className={collapsed ? 'sr-only' : ''}>{item.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
        {!staging && (
          <div className="nav-group">
            <div className="nav-group-title">
              {collapsed ? (
                <span className="sr-only">Previews</span>
              ) : (
                'Previews'
              )}
            </div>
            <NavLink
              to="/components"
              onClick={onNavigate}
              title={collapsed ? 'Component library preview' : undefined}
              className={({ isActive }) =>
                cn('nav-link', isActive && 'nav-link-active')
              }
            >
              <Shapes size={19} strokeWidth={1.8} aria-hidden="true" />
              <span className={collapsed ? 'sr-only' : ''}>
                Component library
              </span>
            </NavLink>
            <NavLink
              to="/login"
              onClick={onNavigate}
              title={collapsed ? 'Login screen preview' : undefined}
              className={({ isActive }) =>
                cn('nav-link', isActive && 'nav-link-active')
              }
            >
              <Eye size={19} strokeWidth={1.8} aria-hidden="true" />
              <span className={collapsed ? 'sr-only' : ''}>Login preview</span>
            </NavLink>
          </div>
        )}
      </nav>
      <div className="sidebar-footer">
        <span className="sidebar-footer-dot" />
        {!collapsed && (
          <span>
            {demo
              ? 'LOCAL EMULATOR · VERIFIED SESSION'
              : freshC7
                ? 'C7 STAGING · VERIFIED SESSION'
                : staging
                  ? 'STAGING · VERIFIED SESSION'
                  : 'LOCAL · C1 PREVIEW'}
          </span>
        )}
        {staging && onSignOut && (
          <button className="sidebar-signout" onClick={onSignOut}>
            Sign out
          </button>
        )}
      </div>
    </>
  );
}

export default function AdminLayout({
  groups = navigation,
  staging = false,
  identityLabel,
  onSignOut,
}: {
  groups?: NavigationGroup[];
  staging?: boolean;
  identityLabel?: string;
  onSignOut?: () => void;
}) {
  const demo =
    staging &&
    import.meta.env.DEV &&
    import.meta.env.VITE_PREVIEW_MODE === 'emulator';
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const mobileButton = useRef<HTMLButtonElement>(null);
  const desktopCollapse = useRef<HTMLButtonElement>(null);
  const drawerClose = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const current = navigationItemForPath(groups, location.pathname);

  useEffect(() => {
    if (mobileOpen) drawerClose.current?.focus();
  }, [mobileOpen]);
  useEffect(() => {
    if (!window.matchMedia) return;
    const desktop = window.matchMedia('(min-width: 851px)');
    function onDesktop(event: MediaQueryListEvent) {
      if (event.matches) {
        setMobileOpen(false);
        if (drawer.current?.contains(document.activeElement)) {
          desktopCollapse.current?.focus();
        }
      }
    }
    desktop.addEventListener('change', onDesktop);
    return () => desktop.removeEventListener('change', onDesktop);
  }, []);
  useEffect(() => {
    if (!mobileOpen) return;
    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        mobileButton.current?.focus();
      }
      if (event.key === 'Tab' && drawer.current) {
        const focusable = Array.from(
          drawer.current.querySelectorAll<HTMLElement>('a, button'),
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    }
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, [mobileOpen]);

  const label =
    current?.label ??
    (location.pathname === '/components' ? 'Component library' : 'Access');
  return (
    <div className={cn('app-shell', collapsed && 'is-collapsed')}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <aside className="desktop-sidebar" aria-label="Sidebar">
        <SidebarContent
          collapsed={collapsed}
          groups={groups}
          staging={staging}
          onSignOut={onSignOut}
        />
        <button
          ref={desktopCollapse}
          className="sidebar-collapse"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <PanelLeftOpen size={19} />
          ) : (
            <PanelLeftClose size={19} />
          )}
          {!collapsed && <span>Collapse sidebar</span>}
        </button>
      </aside>
      {mobileOpen && (
        <div
          className="mobile-overlay"
          onClick={() => {
            setMobileOpen(false);
            mobileButton.current?.focus();
          }}
        />
      )}
      <aside
        ref={drawer}
        className={cn('mobile-sidebar', mobileOpen && 'mobile-sidebar-open')}
        aria-label="Mobile navigation"
        aria-hidden={!mobileOpen}
      >
        <button
          ref={drawerClose}
          className="mobile-close icon-button"
          onClick={() => {
            setMobileOpen(false);
            mobileButton.current?.focus();
          }}
          aria-label="Close navigation"
        >
          <X size={20} />
        </button>
        <SidebarContent
          collapsed={false}
          groups={groups}
          staging={staging}
          onSignOut={onSignOut}
          onNavigate={() => {
            setMobileOpen(false);
            mobileButton.current?.focus();
          }}
        />
      </aside>
      <div className="app-main">
        <header className="topbar">
          <button
            ref={mobileButton}
            className="mobile-menu icon-button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
          >
            <Menu size={21} />
          </button>
          <div className="breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">Workspace</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">{label}</span>
          </div>
          <div className="topbar-right">
            <span className="env-pill">
              <span />
              {demo
                ? 'LOCAL EMULATOR'
                : staging
                  ? ACTIVE_PROJECT_ID === FRESH_C7_PROJECT_ID
                    ? 'C7 STAGING'
                    : 'STAGING'
                  : 'LOCAL PREVIEW'}
            </span>
            <span className="preview-identity">
              {staging ? 'Signed in' : 'Preview identity'}{' '}
              <strong>{staging ? identityLabel : 'Unassigned'}</strong>
            </span>
            {staging && onSignOut && (
              <button className="topbar-signout" onClick={onSignOut}>
                Sign out
              </button>
            )}
          </div>
        </header>
        <main id="main-content" className="page-content">
          <Outlet />
        </main>
        <footer className="page-footer">
          <span>
            TrenNex Admin Studio ·{' '}
            {demo
              ? 'Demo emulator administrator workspace'
              : staging
                ? 'Staging administrator workspace'
                : 'Milestone C1'}
          </span>
          {!staging && (
            <Link to="/components">
              Component library{' '}
              <ChevronLeft className="footer-arrow" size={14} />
            </Link>
          )}
        </footer>
      </div>
    </div>
  );
}
