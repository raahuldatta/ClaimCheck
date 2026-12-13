import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AskAiPage } from './AskAiPage';
import { api } from '../lib/api';

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api');
  return {
    ...actual,
    api: { post: vi.fn() },
  };
});

const event = {
  id: 'ev-1',
  eventCode: 'EV-1',
  name: 'Harbor Lights',
  venue: 'The Crescent',
  city: 'Mumbai',
  category: 'concert',
  dateTime: '2027-06-01T19:00:00.000Z',
  price: 1500,
  seatsAvailable: 10,
};

describe('AskAiPage', () => {
  function renderAskAiPage() {
    return render(
      <MemoryRouter>
        <AskAiPage />
      </MemoryRouter>,
    );
  }

  beforeEach(() => {
    vi.mocked(api.post).mockReset();
  });

  it('shows starter suggestions before anything is asked', () => {
    renderAskAiPage();
    expect(screen.getByText(/any concerts in mumbai next month/i)).toBeInTheDocument();
  });

  it('fills the input when a suggestion is clicked', async () => {
    renderAskAiPage();
    await userEvent.click(screen.getByText(/any concerts in mumbai next month/i));
    expect(screen.getByPlaceholderText(/ask about events/i)).toHaveValue('Any concerts in Mumbai next month?');
  });

  it('asks the backend and renders the reply and matching events', async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { reply: 'Found 1 concert in Mumbai: Harbor Lights.', filters: { city: 'Mumbai' }, events: [event] },
    });
    renderAskAiPage();

    await userEvent.type(screen.getByPlaceholderText(/ask about events/i), 'concerts in Mumbai');
    await userEvent.click(screen.getByRole('button', { name: /send message/i }));

    expect(api.post).toHaveBeenCalledWith('/ai/ask', { message: 'concerts in Mumbai' });
    expect(await screen.findByText(/found 1 concert in mumbai/i)).toBeInTheDocument();
    expect(screen.getByText('Harbor Lights')).toBeInTheDocument();
  });

  it('shows an error if the request fails', async () => {
    vi.mocked(api.post).mockRejectedValue(
      new AxiosError('Request failed', undefined, undefined, undefined, {
        data: { error: 'Ask AI is not configured yet' },
        status: 503,
      } as never),
    );
    renderAskAiPage();

    await userEvent.type(screen.getByPlaceholderText(/ask about events/i), 'anything on?');
    await userEvent.click(screen.getByRole('button', { name: /send message/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/not configured/i);
  });
});
