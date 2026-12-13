import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, beforeEach } from 'vitest';
import { Navbar } from './Navbar';
import { AuthProvider } from '../context/AuthContext';

const STORAGE_KEY = 'event-ticket-auth';

function renderNavbar() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <Navbar />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Navbar', () => {
  beforeEach(() => localStorage.clear());

  it('shows Log in and Register when logged out', async () => {
    renderNavbar();
    expect(await screen.findByRole('link', { name: /log in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /register/i })).toBeInTheDocument();
    expect(screen.queryByText(/log out/i)).not.toBeInTheDocument();
  });

  it('shows nav links and Log out for a logged-in user, but not Admin for a USER', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: { id: '1', email: 'a@b.com', role: 'USER' }, token: 't' }),
    );
    renderNavbar();

    expect(await screen.findByRole('link', { name: /events/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log out/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
  });

  it('shows the Admin link for an ADMIN user', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: { id: '1', email: 'admin@b.com', role: 'ADMIN' }, token: 't' }),
    );
    renderNavbar();

    expect(await screen.findByRole('link', { name: /^admin$/i })).toBeInTheDocument();
  });

  it('opens and closes the responsive navigation menu', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: { id: '1', email: 'a@b.com', role: 'USER' }, token: 't' }),
    );
    renderNavbar();

    const menuButton = screen.getByRole('button', { name: /open navigation menu/i });
    fireEvent.click(menuButton);

    expect(screen.getByRole('button', { name: /close navigation menu/i })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('link', { name: /my bookings/i }).length).toBeGreaterThan(1);

    fireEvent.click(screen.getByRole('button', { name: /close navigation menu/i }));
    expect(screen.getByRole('button', { name: /open navigation menu/i })).toHaveAttribute('aria-expanded', 'false');
  });
});
