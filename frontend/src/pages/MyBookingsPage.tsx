import { useEffect, useState } from 'react';
import { api, getErrorMessage } from '../lib/api';
import type { Booking } from '../types';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  async function loadBookings() {
    setIsLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/bookings/me');
      setBookings(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadBookings();
  }, []);

  async function handleCancel(bookingId: string) {
    setCancellingId(bookingId);
    setError(null);
    try {
      await api.post(`/bookings/${bookingId}/cancel`);
      await loadBookings();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-foreground">My Bookings</h1>
      <p className="mt-1 text-muted-foreground">Everything you've booked, confirmed and cancelled.</p>

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {isLoading ? (
        <p className="mt-10 text-center text-muted-foreground">Loading your bookings…</p>
      ) : bookings.length === 0 ? (
        <p className="mt-10 text-center text-muted-foreground">You haven't booked anything yet.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-4">
          {bookings.map((booking) => {
            const hasStarted = new Date(booking.event.dateTime).getTime() <= Date.now();
            const canCancel = booking.status === 'CONFIRMED' && !hasStarted;

            return (
              <li
                key={booking.id}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-md sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-display text-lg font-bold text-card-foreground">{booking.event.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {booking.event.venue} · {formatDate(booking.event.dateTime)}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {booking.tickets} ticket(s) · ${booking.totalPrice.toFixed(2)} · booked{' '}
                    {formatDate(booking.bookedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                      booking.status === 'CONFIRMED'
                        ? 'bg-primary/15 text-primary'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {booking.status}
                  </span>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="cursor-pointer rounded-lg border border-destructive px-3 py-2 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {cancellingId === booking.id ? 'Cancelling…' : 'Cancel'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
