import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, beforeEach } from 'vitest';
import { ProtectedRoute, AdminRoute } from './ProtectedRoute';
import { AuthProvider } from '../context/AuthContext';

const STORAGE_KEY = 'event-ticket-auth';

function renderWithAuth(initialPath: string, guard: 'protected' | 'admin') {
  const Guard = guard === 'protected' ? ProtectedRoute : AdminRoute;
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/events" element={<p>Events page</p>} />
          <Route element={<Guard />}>
            <Route path="/secret" element={<p>Secret page</p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => localStorage.clear());

  it('redirects to /login when there is no logged-in user', async () => {
    renderWithAuth('/secret', 'protected');
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });

  it('renders the route when a user is logged in', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: { id: '1', email: 'a@b.com', role: 'USER' }, token: 't' }),
    );
    renderWithAuth('/secret', 'protected');
    expect(await screen.findByText('Secret page')).toBeInTheDocument();
  });
});

describe('AdminRoute', () => {
  beforeEach(() => localStorage.clear());

  it('redirects a non-admin user to /events', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: { id: '1', email: 'a@b.com', role: 'USER' }, token: 't' }),
    );
    renderWithAuth('/secret', 'admin');
    expect(await screen.findByText('Events page')).toBeInTheDocument();
  });

  it('renders the route for an admin user', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: { id: '1', email: 'admin@b.com', role: 'ADMIN' }, token: 't' }),
    );
    renderWithAuth('/secret', 'admin');
    expect(await screen.findByText('Secret page')).toBeInTheDocument();
  });
});
