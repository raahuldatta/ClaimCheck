import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import type { Event } from '../types';
import { formatCurrency, formatDate, hasEventStarted } from '../lib/eventHelpers';
import { prefersReducedMotion } from '../lib/motion';

const CATEGORY_LABELS: Record<string, string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
  movie: 'Movie',
};

interface EventCardProps {
  event: Event;
  onBook: (event: Event) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const hasStarted = hasEventStarted(event.dateTime);
  const isSoldOut = event.seatsAvailable <= 0;
  const bookingDisabled = hasStarted || isSoldOut;
  const cardRef = useRef<HTMLElement>(null);

  const { contextSafe } = useGSAP(() => {}, { scope: cardRef });
  const lift = contextSafe(() => {
    if (prefersReducedMotion()) return;
    gsap.to(cardRef.current, { y: -5, scale: 1.01, duration: 0.25, ease: 'power2.out' });
  });
  const drop = contextSafe(() => {
    gsap.to(cardRef.current, { y: 0, scale: 1, duration: 0.25, ease: 'power2.out' });
  });

  return (
    <article
      ref={cardRef}
      onMouseEnter={lift}
      onMouseLeave={drop}
      className="event-card surface flex flex-col gap-3 rounded-2xl p-5"
    >
      <div className="flex items-start justify-between gap-2 text-xs text-muted-foreground">
        <span>{CATEGORY_LABELS[event.category] ?? event.category}</span>
        <span>{event.eventCode}</span>
      </div>

      <h3 className="font-display text-xl font-semibold text-card-foreground">{event.name}</h3>
      <p className="text-sm text-muted-foreground">{event.city ? `${event.venue} · ${event.city}` : event.venue}</p>
      <p className="text-sm text-muted-foreground">{formatDate(event.dateTime)}</p>

      <div className="mt-auto flex items-center justify-between pt-2">
        <div>
          <p className="font-display text-2xl font-semibold tabular-nums text-card-foreground">
            {formatCurrency(event.price)}
          </p>
          <p className="text-xs text-muted-foreground">
            {isSoldOut ? 'Sold out' : `${event.seatsAvailable} seat(s) left`}
          </p>
        </div>

        <button
          type="button"
          disabled={bookingDisabled}
          onClick={() => onBook(event)}
          className="cursor-pointer rounded-full bg-accent px-4 py-2 font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
        >
          {hasStarted ? 'Started' : isSoldOut ? 'Sold out' : 'Book'}
        </button>
      </div>
    </article>
  );
}
