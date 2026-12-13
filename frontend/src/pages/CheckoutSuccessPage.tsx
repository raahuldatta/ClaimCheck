import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Loader2, XCircle } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import type { Booking } from '../types';

type Status = 'confirming' | 'done' | 'error';

export function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const [status, setStatus] = useState<Status>(sessionId ? 'confirming' : 'error');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const successRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get<Booking>(`/payments/checkout-session/${sessionId}/confirm`);
        if (cancelled) return;
        setBooking(data);
        setStatus('done');
        window.setTimeout(() => successRef.current?.focus(), 50);
      } catch (err) {
        if (cancelled) return;
        setError(getErrorMessage(err));
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  if (status === 'confirming') {
    return (
      <div className="flex min-h-[82svh] items-center justify-center px-4">
        <p role="status" className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Confirming your payment…
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-[82svh] items-center justify-center px-4">
        <div className="surface-strong w-full max-w-md rounded-[2rem] p-8 text-center sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <XCircle className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-semibold text-foreground">Could not confirm payment</h1>
          <p role="alert" className="mt-3 text-sm text-muted-foreground">
            {error ?? 'This checkout link is missing its session id.'}
          </p>
          <Link to="/my-bookings" className="mt-7 inline-flex cursor-pointer rounded-full border border-border px-6 py-3 font-semibold text-foreground hover:bg-muted">
            Check my bookings
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-[82svh] items-center justify-center overflow-hidden px-4 py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {Array.from({ length: 38 }, (_, index) => (
          <span
            key={index}
            className="checkout-confetti"
            style={{
              left: `${(index * 29) % 100}%`,
              animationDelay: `${(index % 12) * 0.08}s`,
              backgroundColor: ['#c2410c', '#2e86ab', '#f2672b', '#1e5b74', '#f2a65c'][index % 5],
            }}
          />
        ))}
      </div>
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className="surface-strong relative z-10 w-full max-w-md rounded-[2rem] p-8 text-center sm:p-10"
      >
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-accent text-on-accent shadow-xl">
          <Check className="h-10 w-10" strokeWidth={2.5} />
        </div>
        <h1 className="mt-6 font-display text-3xl font-semibold text-foreground">Ticket bought successfully</h1>
        {booking && (
          <p className="mt-3 text-muted-foreground">
            {booking.event.name} · {new Date(booking.event.dateTime).toLocaleString()}
          </p>
        )}
        <p className="mt-2 text-sm text-muted-foreground">
          Your confirmation and ticket details have been sent to your account email.
        </p>
        <Link
          to="/my-bookings"
          className="mt-7 inline-flex cursor-pointer rounded-full bg-accent px-6 py-3 font-semibold text-on-accent hover:opacity-90"
        >
          View my tickets
        </Link>
      </div>
    </div>
  );
}
