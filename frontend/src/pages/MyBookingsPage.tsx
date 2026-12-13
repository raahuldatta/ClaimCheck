import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { api, getErrorMessage } from '../lib/api';
import { formatCurrency, formatDate, hasEventStarted } from '../lib/eventHelpers';
import type { Booking } from '../types';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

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

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '.bookings-in',
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.4, stagger: 0.06, ease: 'power2.out' },
        );
      });
      return () => mm.revert();
    },
    { scope: pageRef },
  );

  useGSAP(
    () => {
      if (bookings.length === 0) return undefined;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '.booking-item',
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.4, stagger: 0.07, ease: 'power2.out' },
        );
      });
      return () => mm.revert();
    },
    { scope: listRef, dependencies: [bookings] },
  );

  async function handleCancel(bookingId: string) {
    if (!window.confirm('Cancel this booking? Your seats will be released.')) return;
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
    <div ref={pageRef} className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="bookings-in font-display text-3xl font-semibold text-foreground">My bookings</h1>
      <p className="bookings-in mt-1 text-muted-foreground">Everything you've booked, confirmed and cancelled.</p>

      {error && (
        <p role="alert" className="mt-4 rounded-full bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {isLoading ? (
        <p className="mt-10 text-center text-muted-foreground">Loading your bookings…</p>
      ) : bookings.length === 0 ? (
        <div className="surface mt-6 rounded-2xl px-6 py-10 text-center">
          <p className="font-display text-xl font-semibold text-foreground">You haven't booked anything yet</p>
          <p className="mt-2 text-sm text-muted-foreground">Explore upcoming events and reserve your seats.</p>
          <Link to="/events" className="mt-5 inline-block cursor-pointer rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent">
            Browse events
          </Link>
        </div>
      ) : (
        <ul ref={listRef} className="mt-6 flex flex-col gap-4">
          {bookings.map((booking) => {
            const hasStarted = hasEventStarted(booking.event.dateTime);
            const canCancel = booking.status === 'CONFIRMED' && !hasStarted;

            return (
              <li
                key={booking.id}
                className="booking-item surface flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-display text-lg font-semibold text-card-foreground">{booking.event.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {booking.event.venue} · {formatDate(booking.event.dateTime)}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {booking.tickets} ticket(s) · {formatCurrency(booking.totalPrice)} · booked{' '}
                    {formatDate(booking.bookedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full bg-muted px-2.5 py-1 text-xs font-medium ${
                      booking.status === 'CONFIRMED' ? 'text-foreground' : 'font-semibold text-destructive'
                    }`}
                  >
                    {booking.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
                  </span>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="cursor-pointer rounded-full border border-destructive px-3 py-2 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-60"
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
