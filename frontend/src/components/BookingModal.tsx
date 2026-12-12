import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import type { Event } from '../types';
import { getErrorMessage } from '../lib/api';
import { formatCurrency } from '../lib/eventHelpers';
import { prefersReducedMotion } from '../lib/motion';

interface BookingModalProps {
  event: Event;
  onClose: () => void;
  onConfirm: (tickets: number) => Promise<void>;
}

export function BookingModal({ event, onClose, onConfirm }: BookingModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isClosingRef = useRef(false);

  const { contextSafe } = useGSAP(
    () => {
      // matchMedia skips the tween entirely under reduced-motion, so the
      // overlay/modal just render at their final (visible) state instead.
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(overlayRef.current, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out' });
        gsap.fromTo(
          modalRef.current,
          { opacity: 0, scale: 0.94, y: 12 },
          { opacity: 1, scale: 1, y: 0, duration: 0.3, ease: 'power2.out' },
        );
      });
      return () => mm.revert();
    },
    { scope: overlayRef },
  );

  // Mirrors the entrance: tweens out, then unmounts via the real onClose
  // once the animation completes, instead of vanishing instantly.
  const handleClose = contextSafe(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    if (prefersReducedMotion()) {
      onClose();
      return;
    }

    gsap.to(modalRef.current, { opacity: 0, scale: 0.94, y: 12, duration: 0.2, ease: 'power2.in' });
    gsap.to(overlayRef.current, { opacity: 0, duration: 0.2, ease: 'power2.in', onComplete: onClose });
  });

  function clamp(value: number): number {
    return Math.min(Math.max(value, 1), event.seatsAvailable);
  }

  async function handleConfirm() {
    setError(null);
    setIsSubmitting(true);
    try {
      await onConfirm(tickets);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 backdrop-blur-sm px-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Book tickets for ${event.name}`}
      onClick={handleClose}
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="surface-strong w-full max-w-md rounded-2xl p-6 sm:p-8"
      >
        <h2 className="font-display text-2xl font-semibold text-card-foreground">{event.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {event.venue} · {formatCurrency(event.price)} / ticket
        </p>

        <div className="mt-6">
          <label htmlFor="tickets" className="mb-2 block text-sm font-medium text-foreground">
            Number of tickets
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Decrease tickets"
              onClick={() => setTickets((t) => clamp(t - 1))}
              className="h-10 w-10 cursor-pointer rounded-full border border-border text-lg font-semibold text-foreground transition-colors hover:bg-muted"
            >
              −
            </button>
            <input
              id="tickets"
              type="number"
              min={1}
              max={event.seatsAvailable}
              value={tickets}
              onChange={(e) => setTickets(clamp(Number(e.target.value) || 1))}
              className="w-16 rounded-xl border border-border bg-muted px-2 py-2 text-center text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
            <button
              type="button"
              aria-label="Increase tickets"
              onClick={() => setTickets((t) => clamp(t + 1))}
              className="h-10 w-10 cursor-pointer rounded-full border border-border text-lg font-semibold text-foreground transition-colors hover:bg-muted"
            >
              +
            </button>
            <span className="ml-auto text-sm text-muted-foreground">{event.seatsAvailable} available</span>
          </div>
        </div>

        <p className="mt-4 font-display text-xl font-semibold tabular-nums text-accent-ink">
          Total: {formatCurrency(event.price * tickets)}
        </p>

        {error && (
          <p role="alert" className="mt-3 rounded-full bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="cursor-pointer rounded-full px-4 py-2 font-medium text-foreground transition-colors hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleConfirm}
            className="cursor-pointer rounded-full bg-accent px-4 py-2 font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Booking…' : 'Confirm booking'}
          </button>
        </div>
      </div>
    </div>
  );
}
