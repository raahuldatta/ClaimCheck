import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from './EventCard';
import type { Event } from '../types';

function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: '1',
    eventCode: 'EV-1',
    name: 'Rock Night',
    venue: 'City Arena',
    city: 'Mumbai',
    latitude: null,
    longitude: null,
    posterUrl: null,
    overview: null,
    tmdbRating: null,
    tmdbGenres: null,
    runtimeMinutes: null,
    releaseDate: null,
    tagline: null,
    description: null,
    category: 'concert',
    dateTime: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
    price: 40,
    seatsAvailable: 10,
    ...overrides,
  };
}

describe('EventCard', () => {
  it('calls onBook with the event when Book is clicked', async () => {
    const onBook = vi.fn();
    const event = makeEvent();
    render(<EventCard event={event} onBook={onBook} />);

    await userEvent.click(screen.getByRole('button', { name: /book/i }));

    expect(onBook).toHaveBeenCalledWith(event);
  });

  it('disables the button and shows "Sold out" when seatsAvailable is 0', () => {
    const event = makeEvent({ seatsAvailable: 0 });
    render(<EventCard event={event} onBook={vi.fn()} />);

    const button = screen.getByRole('button', { name: /sold out/i });
    expect(button).toBeDisabled();
  });

  it('disables the button and shows "Started" for a past event', () => {
    const event = makeEvent({ dateTime: new Date(Date.now() - 1000 * 60 * 60).toISOString() });
    render(<EventCard event={event} onBook={vi.fn()} />);

    const button = screen.getByRole('button', { name: /started/i });
    expect(button).toBeDisabled();
  });

  it('enables the button for a future event with seats available', () => {
    render(<EventCard event={makeEvent()} onBook={vi.fn()} />);
    expect(screen.getByRole('button', { name: /^book$/i })).toBeEnabled();
  });

  it('opens a detail view with a Book Tickets button when the card is clicked', async () => {
    const event = makeEvent();
    render(<EventCard event={event} onBook={vi.fn()} />);

    await userEvent.click(screen.getByText(event.name));

    expect(screen.getByRole('button', { name: /book tickets/i })).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveTextContent(event.venue);
  });

  it('calls onBook and closes the detail view when Book Tickets is clicked', async () => {
    const onBook = vi.fn();
    const event = makeEvent();
    render(<EventCard event={event} onBook={onBook} />);

    await userEvent.click(screen.getByText(event.name));
    await userEvent.click(screen.getByRole('button', { name: /book tickets/i }));

    expect(onBook).toHaveBeenCalledWith(event);
    expect(screen.queryByRole('button', { name: /book tickets/i })).not.toBeInTheDocument();
  });

  it('does not open the detail view when the inline Book button is clicked', async () => {
    const onBook = vi.fn();
    const event = makeEvent();
    render(<EventCard event={event} onBook={onBook} />);

    await userEvent.click(screen.getByRole('button', { name: /^book$/i }));

    expect(onBook).toHaveBeenCalledWith(event);
    expect(screen.queryByRole('button', { name: /book tickets/i })).not.toBeInTheDocument();
  });
});
