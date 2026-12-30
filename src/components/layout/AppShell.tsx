import { useCallback, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Overlay } from '../ui/Overlay';
import { Header } from './Header';
import { PrimaryNav, Sidebar } from './Sidebar';

/** The new SIE application shell — sidebar + header + routed page
 * content (`<Outlet />`). Rendered once as the router's layout route
 * (see app/router.tsx) so it never remounts between Home/Events/Event
 * Detail navigations.
 *
 * Below the `md` breakpoint there is no room for the sidebar next to a
 * page, so the header shows a menu button that opens the same links. */
export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <div className="flex h-dvh bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMenu={() => setMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
      <Overlay isOpen={menuOpen} onClose={closeMenu} title="Menu" placement="left">
        <PrimaryNav onNavigate={closeMenu} className="-mx-3" />
      </Overlay>
    </div>
  );
}
