import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import type { Event, TmdbCastMember } from '../types';
import { formatCurrency, formatDate, hasEventStarted } from '../lib/eventHelpers';
import { prefersReducedMotion } from '../lib/motion';
import { EventDetailModal } from './EventDetailModal';

const CATEGORY_LABELS: Record<string, string> = {
  concert: 'Concert',
  comedy: 'Comedy',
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
  const [showDetail, setShowDetail] = useState(false);
  let cast: TmdbCastMember[] = [];
  if (event.category === 'movie' && event.tmdbCastJson) {
    try {
      cast = (JSON.parse(event.tmdbCastJson) as TmdbCastMember[]).slice(0, 3);
    } catch {
      cast = [];
    }
  }

  const { contextSafe } = useGSAP(() => {}, { scope: cardRef });
  const lift = contextSafe(() => {
    if (prefersReducedMotion()) return;
    gsap.to(cardRef.current, { y: -5, scale: 1.01, duration: 0.25, ease: 'power2.out' });
  });
  const drop = contextSafe(() => {
    gsap.to(cardRef.current, { y: 0, scale: 1, duration: 0.25, ease: 'power2.out' });
  });

  return (
    <>
      <article
        ref={cardRef}
        onMouseEnter={lift}
        onMouseLeave={drop}
        onClick={() => setShowDetail(true)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setShowDetail(true);
          }
        }}
        tabIndex={0}
        aria-label={`View details for ${event.name}`}
        className="event-card surface flex min-h-[25rem] cursor-pointer flex-col gap-4 rounded-2xl p-6"
      >
        <div className="flex gap-4">
          {event.posterUrl && (
            <img
              src={event.posterUrl}
              alt=""
              className="h-28 w-20 shrink-0 rounded-xl object-cover"
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-start justify-between gap-2 text-xs text-muted-foreground">
              <span>{CATEGORY_LABELS[event.category] ?? event.category}</span>
              <span>{event.eventCode}</span>
            </div>

            <h3 className="font-display text-xl font-semibold text-card-foreground">{event.name}</h3>
            <p className="text-sm text-muted-foreground">
              {event.city ? `${event.venue} · ${event.city}` : event.venue}
            </p>
            <p className="text-sm text-muted-foreground">{formatDate(event.dateTime)}</p>
          </div>
        </div>

        {(event.overview ?? event.description) && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{event.overview ?? event.description}</p>
        )}

        {event.category === 'movie' && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/50 px-3 py-2">
            <div className="flex items-center gap-2">
              {typeof event.tmdbRating === 'number' && (
                <span className="rounded-full bg-accent px-2 py-1 text-xs font-semibold text-on-accent">
                  ★ {event.tmdbRating.toFixed(1)}
                </span>
              )}
              {typeof event.tmdbVoteCount === 'number' && (
                <span className="text-xs text-muted-foreground">
                  {event.tmdbVoteCount.toLocaleString()} ratings
                </span>
              )}
            </div>
            {cast.length > 0 && (
              <div className="flex -space-x-2">
                {cast.map((member) =>
                  member.profileUrl ? (
                    <img
                      key={member.name}
                      src={member.profileUrl}
                      alt={member.name}
                      title={member.name}
                      className="h-8 w-8 rounded-full border-2 border-card object-cover"
                    />
                  ) : (
                    <span
                      key={member.name}
                      title={member.name}
                      className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold"
                    >
                      {member.name.charAt(0)}
                    </span>
                  ),
                )}
              </div>
            )}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between pt-2">
          <div>
            <p className="font-display text-2xl font-semibold tabular-nums text-card-foreground">
              {formatCurrency(event.price)}
            </p>
            <p className={`text-xs ${isSoldOut ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>
              {isSoldOut ? 'Sold out' : `${event.seatsAvailable} seat(s) left`}
            </p>
          </div>

          <button
            type="button"
            disabled={bookingDisabled}
            onClick={(e) => {
              e.stopPropagation();
              onBook(event);
            }}
            className="cursor-pointer rounded-full bg-accent px-4 py-2 font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
          >
            {hasStarted ? 'Started' : isSoldOut ? 'Sold out' : 'Book'}
          </button>
        </div>
      </article>

      {showDetail && (
        <EventDetailModal
          event={event}
          onClose={() => setShowDetail(false)}
          onBookTickets={() => {
            setShowDetail(false);
            onBook(event);
          }}
        />
      )}
    </>
  );
}
