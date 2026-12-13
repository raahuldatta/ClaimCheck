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
    expect(screen.getByText(/concerts.*mumbai.*this weekend/i)).toBeInTheDocument();
  });

  it('fills the input when a suggestion is clicked', async () => {
    renderAskAiPage();
    await userEvent.click(screen.getByText(/concerts.*mumbai.*this weekend/i));
    expect(screen.getByPlaceholderText(/search events by artist/i)).toHaveValue(
      'Which concerts are happening in Mumbai this weekend?',
    );
  });

  it('asks the backend and renders the reply and matching events', async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: {
        reply: 'Found 1 concert in Mumbai: Harbor Lights.',
        filters: { city: 'Mumbai' },
        events: [event],
        suggestedEvents: [
          { name: 'Weekend jazz night', venue: 'a downtown live-music bar', category: 'concert' },
        ],
        webAnswer: 'Riya Kapoor is scheduled at The Arena; verify details with the ticket seller.',
        webResults: [
          {
            title: 'Riya Kapoor live in Mumbai',
            url: 'https://tickets.example/events/riya-kapoor',
            domain: 'tickets.example',
            content: 'Event listing for the Mumbai show.',
            publishedDate: '2026-12-10',
          },
        ],
      },
    });
    renderAskAiPage();

    await userEvent.type(screen.getByPlaceholderText(/search events by artist/i), 'concerts in Mumbai');
    await userEvent.click(screen.getByRole('button', { name: /send message/i }));

    expect(api.post).toHaveBeenCalledWith('/ai/ask', { message: 'concerts in Mumbai' });
    expect(await screen.findByText(/found 1 concert in mumbai/i)).toBeInTheDocument();
    expect(screen.getByText('Harbor Lights')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /unconfirmed event ideas/i })).toHaveTextContent(
      /not confirmed or bookable/i,
    );
    expect(screen.getByText('Weekend jazz night')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Web research' })).toHaveTextContent(
      /not bookable here/i,
    );
    expect(screen.getByRole('link', { name: 'Riya Kapoor live in Mumbai' })).toHaveAttribute(
      'href',
      'https://tickets.example/events/riya-kapoor',
    );
  });

  it('shows an error if the request fails', async () => {
    vi.mocked(api.post).mockRejectedValue(
      new AxiosError('Request failed', undefined, undefined, undefined, {
        data: { error: 'Ask AI is not configured yet' },
        status: 503,
      } as never),
    );
    renderAskAiPage();

    await userEvent.type(screen.getByPlaceholderText(/search events by artist/i), 'anything on?');
    await userEvent.click(screen.getByRole('button', { name: /send message/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/not configured/i);
  });
});
