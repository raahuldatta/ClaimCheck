import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, beforeEach } from 'vitest';
import { HomePage } from './HomePage';
import { AuthProvider } from '../context/AuthContext';

const STORAGE_KEY = 'event-ticket-auth';

function renderHome() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <HomePage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('HomePage', () => {
  beforeEach(() => localStorage.clear());

  it('explains the product and offers Get started / login when logged out', async () => {
    renderHome();
    expect(screen.getByRole('heading', { level: 1, name: /book tickets/i })).toBeInTheDocument();
    expect(screen.getByText('Harbor Lights — Indie Night')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /how it works/i })).toBeInTheDocument();
    expect(screen.getByText(/do i need an account to book tickets/i)).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /get started/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /already have an account/i })).toBeInTheDocument();
  });

  it('offers a dashboard link instead when already logged in', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: { id: '1', email: 'a@b.com', role: 'USER' }, token: 't' }),
    );
    renderHome();

    expect(await screen.findByRole('link', { name: /go to your dashboard/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /get started/i })).not.toBeInTheDocument();
  });
});
