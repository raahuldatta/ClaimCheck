import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-primary text-on-primary' : 'text-foreground hover:bg-muted'
  }`;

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
          Marquee
        </NavLink>

        {user ? (
          <div className="flex items-center gap-1 sm:gap-2">
            <NavLink to="/events" className={linkClass}>
              Events
            </NavLink>
            <NavLink to="/my-bookings" className={linkClass}>
              My Bookings
            </NavLink>
            {user.role === 'ADMIN' && (
              <NavLink to="/admin" className={linkClass}>
                Admin
              </NavLink>
            )}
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
            <NavLink to="/login" className={linkClass}>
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
