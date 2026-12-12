import { useRef } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useAuth } from '../context/AuthContext';

function NavTab({ to, children }: { to: string; children: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `relative rounded-full px-3 py-2 text-sm font-medium transition-colors ${isActive ? '' : 'hover:bg-muted'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="nav-active-pill"
              className="absolute inset-0 rounded-full bg-primary"
              transition={{ duration: 0.2 }}
            />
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
  const headerRef = useRef<HTMLElement>(null);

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
      className="surface-strong sticky top-4 z-40 mx-4 mt-4 rounded-full sm:mx-6 sm:mt-6 sm:top-6"
    >
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-2.5 sm:px-6">
        <NavLink to="/" className="font-display text-lg font-semibold text-foreground">
          ClaimCheck
        </NavLink>

        {user ? (
          <div className="flex items-center gap-1 sm:gap-2">
            <NavTab to="/events">Events</NavTab>
            <NavTab to="/my-bookings">My Bookings</NavTab>
            <NavTab to="/ask-ai">Ask AI</NavTab>
            {user.role === 'ADMIN' && <NavTab to="/admin">Admin</NavTab>}
            <span className="hidden px-2 text-sm text-muted-foreground sm:inline">{user.email}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="cursor-pointer rounded-full border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Log out
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 sm:gap-3">
            <NavLink
              to="/login"
              className="rounded-full px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Log in
            </NavLink>
            <NavLink
              to="/register"
              className="cursor-pointer rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent shadow-md transition-opacity hover:opacity-90"
            >
              Register
            </NavLink>
          </div>
        )}
      </nav>
    </header>
  );
}
