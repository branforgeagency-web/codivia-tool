/* CODIVIA platform — dashboard layout: header on top, sidebar on the left, and the
   current route's page in the center (loaded on demand). */
import { ErrorBoundary } from '../ui/ErrorBoundary.jsx';
import { RouteLoading } from '../ui/RouteLoading.jsx';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header.jsx';
import { Sidebar } from './Sidebar.jsx';

// Hamburger state. Desktop: the sidebar slides closed/open and the choice is remembered.
// Narrow screens (same breakpoint as the CSS): it is a drawer, closed by default and after each navigation.
const NAV_KEY = 'cv.sidebarOpen';
const NARROW = '(max-width: 820px)';
const isNarrow = () => window.matchMedia(NARROW).matches;
const savedOpen = () => window.localStorage.getItem(NAV_KEY) !== '0';

export function DashboardLayout({
  session,
  onLogout,
  // headerExtra,
  navItems,
  sidebarFooter,
  profilePath, // optional: the name in the header opens this page
  overlays,
}) {
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const [navOpen, setNavOpen] = useState(() => !isNarrow() && savedOpen());
  const toggleNav = useCallback(
    () =>
      setNavOpen((open) => {
        if (!isNarrow()) window.localStorage.setItem(NAV_KEY, open ? '0' : '1');
        return !open;
      }),
    [],
  );
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
    if (isNarrow()) setNavOpen(false);
  }, [pathname]);
  // Crossing the breakpoint: drawer starts closed on narrow, desktop goes back to the saved choice.
  useEffect(() => {
    const mq = window.matchMedia(NARROW);
    const onChange = () => setNavOpen(!mq.matches && savedOpen());
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  useEffect(() => {
    if (!navOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && isNarrow() && setNavOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen]);
  const currentPage = navItems.find(
    (item) => [item.path, ...(item.also || [])].some((p) => pathname === p || pathname.startsWith(p + '/')),
  );
  return (
    <div className={'dashboard-layout ' + (navOpen ? 'nav-open' : 'nav-closed')}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Header
        session={session}
        // extra={headerExtra}
        title={currentPage?.lbl || (pathname === profilePath ? 'My Profile' : undefined)}
        navOpen={navOpen}
        onToggleNav={toggleNav}
        profilePath={profilePath}
      />
      <div className="shell">
        <Sidebar items={navItems} open={navOpen} onToggle={toggleNav} onLogout={onLogout}>
          {sidebarFooter}
        </Sidebar>
        <button type="button" className="nav-backdrop" tabIndex={-1} aria-hidden={true} onClick={() => setNavOpen(false)} />
        <main className="main" id="main-content" ref={mainRef} tabIndex={-1}>
          <div className="page-content">
            {/* A page that crashes or fails to download shows its fallback here; header and sidebar keep working. */}
            <ErrorBoundary resetKey={pathname}>
              <Suspense fallback={<RouteLoading />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </div>
        </main>
      </div>
      {overlays}
    </div>
  );
}
