import { NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';

function NavTab({ to, children }: { to: string; children: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `relative rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? '' : 'hover:bg-muted'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="nav-active-pill"
              className="absolute inset-0 rounded-md bg-primary"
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

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <header className="surface sticky top-0 z-40">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <NavLink to="/" className="font-display text-lg font-semibold text-foreground">
          ClaimCheck
        </NavLink>

        {user ? (
          <div className="flex items-center gap-1 sm:gap-2">
            <NavTab to="/events">Events</NavTab>
            <NavTab to="/my-bookings">My Bookings</NavTab>
            {user.role === 'ADMIN' && <NavTab to="/admin">Admin</NavTab>}
            <span className="hidden px-2 text-sm text-muted-foreground sm:inline">{user.email}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="cursor-pointer rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Log out
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 sm:gap-3">
            <NavLink
              to="/login"
              className="rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Log in
            </NavLink>
            <NavLink
              to="/register"
              className="cursor-pointer rounded-md bg-accent px-4 py-2 text-sm font-semibold text-on-accent shadow-md transition-opacity hover:opacity-90"
            >
              Register
            </NavLink>
          </div>
        )}
      </nav>
    </header>
  );
}
