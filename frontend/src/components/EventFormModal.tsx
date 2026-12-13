import { useRef, useState, type FormEvent } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import type { Event } from '../types';
import { getErrorMessage } from '../lib/api';
import { prefersReducedMotion } from '../lib/motion';

export interface EventFormValues {
  eventCode: string;
  name: string;
  venue: string;
  city: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

interface EventFormModalProps {
  initialEvent?: Event;
  onClose: () => void;
  onSubmit: (values: EventFormValues) => Promise<void>;
}

function toDateTimeLocal(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EventFormModal({ initialEvent, onClose, onSubmit }: EventFormModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<EventFormValues>({
    eventCode: initialEvent?.eventCode ?? '',
    name: initialEvent?.name ?? '',
    venue: initialEvent?.venue ?? '',
    city: initialEvent?.city ?? '',
    category: initialEvent?.category ?? 'concert',
    dateTime: toDateTimeLocal(initialEvent?.dateTime),
    price: initialEvent?.price ?? 0,
    seatsAvailable: initialEvent?.seatsAvailable ?? 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isClosingRef = useRef(false);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(overlayRef.current, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out' });
        gsap.fromTo(
          '.event-form-modal',
          { opacity: 0, scale: 0.94, y: 12 },
          { opacity: 1, scale: 1, y: 0, duration: 0.3, ease: 'power2.out' },
        );
      });
      return () => mm.revert();
    },
    { scope: overlayRef },
  );

  const handleClose = contextSafe(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    if (prefersReducedMotion()) {
      onClose();
      return;
    }

    gsap.to('.event-form-modal', { opacity: 0, scale: 0.94, y: 12, duration: 0.2, ease: 'power2.in' });
    gsap.to(overlayRef.current, { opacity: 0, duration: 0.2, ease: 'power2.in', onComplete: onClose });
  });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await onSubmit({
        ...values,
        dateTime: new Date(values.dateTime).toISOString(),
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-primary/40 px-4 py-8 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={initialEvent ? 'Edit event' : 'Create event'}
      onClick={handleClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="event-form-modal surface-strong w-full max-w-lg rounded-2xl p-6 sm:p-8"
      >
        <h2 className="font-display text-2xl font-semibold text-card-foreground">
          {initialEvent ? 'Edit event' : 'Create event'}
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
            Event code
            <input
              required
              value={values.eventCode}
              onChange={(e) => setValues((v) => ({ ...v, eventCode: e.target.value }))}
              className="rounded-xl border border-border bg-muted px-3 py-2 text-sm font-normal text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
            Category
            <select
              value={values.category}
              onChange={(e) => setValues((v) => ({ ...v, category: e.target.value }))}
              className="cursor-pointer rounded-xl border border-border bg-muted px-3 py-2 text-sm font-normal text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            >
              {['concert', 'comedy', 'conference', 'sports', 'theatre', 'movie'].map((c) => (
                <option key={c} value={c}>
                  {c[0].toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground sm:col-span-2">
            Name
            <input
              required
              value={values.name}
              onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
              className="rounded-xl border border-border bg-muted px-3 py-2 text-sm font-normal text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
            Venue
            <input
              required
              value={values.venue}
              onChange={(e) => setValues((v) => ({ ...v, venue: e.target.value }))}
              className="rounded-xl border border-border bg-muted px-3 py-2 text-sm font-normal text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
            City
            <input
              placeholder="Optional - powers Ask AI's city search"
              value={values.city}
              onChange={(e) => setValues((v) => ({ ...v, city: e.target.value }))}
              className="rounded-xl border border-border bg-muted px-3 py-2 text-sm font-normal text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
            Date & time
            <input
              required
              type="datetime-local"
              value={values.dateTime}
              onChange={(e) => setValues((v) => ({ ...v, dateTime: e.target.value }))}
              className="rounded-xl border border-border bg-muted px-3 py-2 text-sm font-normal text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
            Price (₹)
            <input
              required
              type="number"
              min={0}
              step="0.01"
              value={values.price}
              onChange={(e) => setValues((v) => ({ ...v, price: Number(e.target.value) }))}
              className="rounded-xl border border-border bg-muted px-3 py-2 text-sm font-normal text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
            Seats available
            <input
              required
              type="number"
              min={0}
              step="1"
              value={values.seatsAvailable}
              onChange={(e) => setValues((v) => ({ ...v, seatsAvailable: Number(e.target.value) }))}
              className="rounded-xl border border-border bg-muted px-3 py-2 text-sm font-normal text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-full bg-destructive/10 px-3 py-2 text-sm text-destructive">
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
            type="submit"
            disabled={isSubmitting}
            className="cursor-pointer rounded-full bg-accent px-4 py-2 font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Saving…' : initialEvent ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </form>
    </div>
  );
}
