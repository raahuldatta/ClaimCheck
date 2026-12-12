import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { HomePage } from './HomePage';
import { AuthProvider } from '../context/AuthContext';
import { api } from '../lib/api';

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api');
  return {
    ...actual,
    api: { get: vi.fn(), post: vi.fn() },
  };
});

const STORAGE_KEY = 'event-ticket-auth';

const featuredEvent = {
  id: 'ev-1',
  eventCode: 'CONC-101',
  name: 'Harbor Lights — Indie Night',
  venue: 'The Crescent',
  city: null,
  category: 'concert',
  dateTime: '2027-06-01T19:00:00.000Z',
  price: 1499,
  seatsAvailable: 12,
};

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
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(api.get).mockReset();
    vi.mocked(api.get).mockResolvedValue({ data: [featuredEvent] });
  });

  it('leads with search, shows a live featured event, and offers to register when logged out', async () => {
    renderHome();

    expect(screen.getByRole('heading', { level: 1, name: /find your next night out/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/search by event name/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /concerts/i })).toBeInTheDocument();

    expect(await screen.findByText('Harbor Lights — Indie Night')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /how it works/i })).toBeInTheDocument();
    expect(screen.getByText(/do i need an account to book tickets/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /create a free account/i }).length).toBeGreaterThan(0);
  });

  it('does not prompt registration when already logged in', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: { id: '1', email: 'a@b.com', role: 'USER' }, token: 't' }),
    );
    renderHome();

    expect(await screen.findByText('Harbor Lights — Indie Night')).toBeInTheDocument();
    expect(screen.queryByText(/new here\?/i)).not.toBeInTheDocument();
  });
});
