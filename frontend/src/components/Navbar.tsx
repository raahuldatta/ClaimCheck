import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import {
  CalendarDays,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  TicketCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from './ThemeToggle';

function NavTab({
  to,
  children,
  icon,
  mobile = false,
  onNavigate,
}: {
  to: string;
  children: string;
  icon?: ReactNode;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      className={({ isActive }) =>
        `relative flex items-center gap-2 rounded-full text-sm font-medium transition-colors ${
          mobile ? 'px-3 py-2.5' : 'px-3 py-2'
        } ${isActive ? '' : 'hover:bg-muted'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="nav-active-pill"
              className="absolute inset-0 rounded-full bg-primary shadow-sm"
              transition={{ duration: 0.2 }}
            />
          )}
          {icon && (
            <span className={`relative z-10 h-4 w-4 ${isActive ? 'text-on-primary' : 'text-muted-foreground'}`}>
              {icon}
            </span>
          )}
          <span className={`relative z-10 ${isActive ? 'text-on-primary' : 'text-foreground'}`}>{children}</span>
        </>
      )}
    </NavLink>
  );
}

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const headerRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Mounted once for the lifetime of the app shell (Navbar never unmounts
  // between route changes), so this is a one-time "the app has loaded"
  // entrance, not something that replays on every navigation.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(headerRef.current, { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' });
      });
      return () => mm.revert();
    },
    { scope: headerRef },
  );

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <header
      ref={headerRef}
      className="surface-strong sticky top-3 z-40 mx-3 mt-3 rounded-2xl sm:mx-6 sm:mt-5 sm:top-5 sm:rounded-full"
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
        <NavLink
          to="/"
          className="flex items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-on-primary shadow-sm">
            <TicketCheck className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="font-display text-base font-semibold tracking-tight text-foreground sm:text-lg">
            ClaimCheck
          </span>
        </NavLink>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />

          {user ? (
            <>
              <div className="hidden items-center gap-1 md:flex">
                <NavTab to="/events" icon={<CalendarDays className="h-4 w-4" />}>Events</NavTab>
                <NavTab to="/my-bookings" icon={<TicketCheck className="h-4 w-4" />}>My Bookings</NavTab>
                <NavTab to="/ask-ai" icon={<Sparkles className="h-4 w-4" />}>Ask AI</NavTab>
                {user.role === 'ADMIN' && (
                  <NavTab to="/admin" icon={<ShieldCheck className="h-4 w-4" />}>Admin</NavTab>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="ml-1 flex cursor-pointer items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  title={`Log out ${user.email}`}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden lg:inline">Log out</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-border text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
                aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={menuOpen}
              >
                {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </>
          ) : (
            <>
              <NavLink
                to="/login"
                className="rounded-full px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Log in
              </NavLink>
              <NavLink
                to="/register"
                className="cursor-pointer rounded-full bg-accent px-3.5 py-2 text-sm font-semibold text-on-accent shadow-md transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4"
              >
                Register
              </NavLink>
            </>
          )}
        </div>
      </nav>

      {user && menuOpen && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="border-t border-border px-3 pb-3 pt-2 md:hidden"
        >
          <div className="grid gap-1">
            <NavTab mobile to="/events" icon={<CalendarDays className="h-4 w-4" />} onNavigate={() => setMenuOpen(false)}>Events</NavTab>
            <NavTab mobile to="/my-bookings" icon={<TicketCheck className="h-4 w-4" />} onNavigate={() => setMenuOpen(false)}>My Bookings</NavTab>
            <NavTab mobile to="/ask-ai" icon={<Sparkles className="h-4 w-4" />} onNavigate={() => setMenuOpen(false)}>Ask AI</NavTab>
            {user.role === 'ADMIN' && (
              <NavTab mobile to="/admin" icon={<ShieldCheck className="h-4 w-4" />} onNavigate={() => setMenuOpen(false)}>Admin</NavTab>
            )}
            <div className="mt-1 flex items-center justify-between border-t border-border px-3 pt-2">
              <span className="max-w-[190px] truncate text-xs text-muted-foreground">{user.email}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="flex cursor-pointer items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Log out
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </header>
  );
}
