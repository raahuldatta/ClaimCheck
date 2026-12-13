import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BookingModal } from './BookingModal';
import type { Event } from '../types';

const event: Event = {
  id: '1',
  eventCode: 'EV-1',
  name: 'Jazz Evening',
  venue: 'Blue Note',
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
  price: 20,
  seatsAvailable: 2,
};

describe('BookingModal', () => {
  it('clamps the ticket stepper between 1 and seatsAvailable', async () => {
    render(<BookingModal event={event} onClose={vi.fn()} onCheckout={vi.fn()} />);

    const input = screen.getByLabelText(/number of tickets/i) as HTMLInputElement;
    expect(input.value).toBe('1');

    await userEvent.click(screen.getByRole('button', { name: /decrease/i }));
    expect(input.value).toBe('1');

    await userEvent.click(screen.getByRole('button', { name: /increase/i }));
    await userEvent.click(screen.getByRole('button', { name: /increase/i }));
    await userEvent.click(screen.getByRole('button', { name: /increase/i }));
    expect(input.value).toBe('2');
  });

  it('calls onCheckout with the selected ticket count', async () => {
    const onCheckout = vi.fn();
    render(<BookingModal event={event} onClose={vi.fn()} onCheckout={onCheckout} />);

    await userEvent.click(screen.getByRole('button', { name: /increase/i }));
    await userEvent.click(screen.getByRole('button', { name: /proceed to checkout/i }));

    expect(onCheckout).toHaveBeenCalledWith(2);
  });

  it('calls onClose when clicking outside the modal', async () => {
    const onClose = vi.fn();
    render(<BookingModal event={event} onClose={onClose} onCheckout={vi.fn()} />);

    // Closing plays a brief exit tween before unmounting, so onClose
    // fires on the tween's onComplete rather than synchronously.
    await userEvent.click(screen.getByRole('dialog'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
