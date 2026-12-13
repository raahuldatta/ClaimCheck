import { useEffect, useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { X } from 'lucide-react';
import type { Event, TmdbCastMember } from '../types';
import { formatCurrency, formatDate, formatRuntime, hasEventStarted } from '../lib/eventHelpers';
import { prefersReducedMotion } from '../lib/motion';

const CATEGORY_LABELS: Record<string, string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
  movie: 'Movie',
};

interface EventDetailModalProps {
  event: Event;
  onClose: () => void;
  onBookTickets: () => void;
}

/** Full detail view for one event, opened by clicking its card. Mirrors
    BookingModal's entrance/exit tween so the two modals feel like the same
    system, but lays out as details-on-the-left, a single "Book Tickets"
    CTA on the right - the booking itself (ticket count, confirm) still
    happens in BookingModal once that's clicked. */
export function EventDetailModal({ event, onClose, onBookTickets }: EventDetailModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const isClosingRef = useRef(false);

  const hasStarted = hasEventStarted(event.dateTime);
  const isSoldOut = event.seatsAvailable <= 0;
  const bookingDisabled = hasStarted || isSoldOut;
  let cast: TmdbCastMember[] = [];
  if (event.category === 'movie' && event.tmdbCastJson) {
    try {
      cast = JSON.parse(event.tmdbCastJson) as TmdbCastMember[];
    } catch {
      cast = [];
    }
  }

  const { contextSafe } = useGSAP(
    () => {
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

  useEffect(() => {
    closeButtonRef.current?.focus();
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') handleClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleClose]);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 backdrop-blur-sm px-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${event.name} details`}
      onClick={handleClose}
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="surface-strong max-h-[92svh] w-full max-w-5xl overflow-y-auto rounded-2xl p-6 sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-muted px-2.5 py-1 font-medium uppercase tracking-wide">
              {CATEGORY_LABELS[event.category] ?? event.category}
            </span>
            <span>{event.eventCode}</span>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="cursor-pointer rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {event.category === 'movie' && event.tmdbBackdropUrl && (
          <div
            className="mt-5 h-44 rounded-xl bg-cover bg-center sm:h-56"
            style={{ backgroundImage: `linear-gradient(to right, rgba(10,16,38,.86) 0%, rgba(10,16,38,.68) 32%, rgba(10,16,38,.38) 58%, rgba(10,16,38,.18) 100%), url(${event.tmdbBackdropUrl})` }}
          />
        )}

        <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-[auto_1fr_auto]">
          {event.posterUrl && (
            <img
              src={event.posterUrl}
              alt={`${event.name} poster`}
              className="h-56 w-36 shrink-0 self-start rounded-xl object-cover shadow-md"
            />
          )}

          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="font-display text-2xl font-semibold text-card-foreground sm:text-3xl">{event.name}</h2>
              {typeof event.tmdbRating === 'number' && (
                <span className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                  ★ {event.tmdbRating.toFixed(1)}
                  <span className="text-muted-foreground">/10</span>
                </span>
              )}
            </div>

            {event.tagline && <p className="text-sm font-medium text-accent-ink italic">"{event.tagline}"</p>}

            {(event.overview ?? event.description) && (
              <p className="text-sm text-muted-foreground">{event.overview ?? event.description}</p>
            )}

            <dl className="mt-1 flex flex-col gap-2 text-sm">
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted-foreground">Venue</dt>
                <dd className="text-foreground">{event.city ? `${event.venue} · ${event.city}` : event.venue}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted-foreground">When</dt>
                <dd className="text-foreground">{formatDate(event.dateTime)}</dd>
              </div>
              {event.tmdbGenres && (
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-muted-foreground">Genres</dt>
                  <dd className="text-foreground">{event.tmdbGenres}</dd>
                </div>
              )}
              {typeof event.runtimeMinutes === 'number' && (
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-muted-foreground">Runtime</dt>
                  <dd className="text-foreground">{formatRuntime(event.runtimeMinutes)}</dd>
                </div>
              )}
              {event.releaseDate && (
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-muted-foreground">Released</dt>
                  <dd className="text-foreground">{event.releaseDate}</dd>
                </div>
              )}
              {event.tmdbDirectorName && (
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-muted-foreground">Director</dt>
                  <dd className="text-foreground">{event.tmdbDirectorName}</dd>
                </div>
              )}
              {typeof event.tmdbVoteCount === 'number' && (
                <div className="flex gap-2">
                  <dt className="w-20 shrink-0 text-muted-foreground">Interest</dt>
                  <dd className="text-foreground">{event.tmdbVoteCount.toLocaleString()} TMDB ratings</dd>
                </div>
              )}
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted-foreground">Price</dt>
                <dd className="text-foreground">{formatCurrency(event.price)} / ticket</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted-foreground">Seats</dt>
                <dd className="text-foreground">{isSoldOut ? 'Sold out' : `${event.seatsAvailable} available`}</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col items-stretch justify-end gap-2 border-t border-border pt-4 sm:w-48 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
            <p className="font-display text-xl font-semibold tabular-nums text-accent-ink sm:text-right">
              {formatCurrency(event.price)}
            </p>
            <p className="text-xs text-muted-foreground sm:text-right">per ticket</p>
            <button
              type="button"
              disabled={bookingDisabled}
              onClick={onBookTickets}
              className="mt-2 cursor-pointer rounded-full bg-accent px-5 py-2.5 font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
            >
              {hasStarted ? 'Started' : isSoldOut ? 'Sold out' : 'Book Tickets'}
            </button>
          </div>
        </div>

        {event.category === 'movie' && (event.tmdbDirectorName || cast.length > 0) && (
          <section className="mt-8 border-t border-border pt-6">
            {event.tmdbDirectorName && (
              <div className="mb-5 flex items-center gap-3">
                {event.tmdbDirectorPhotoUrl ? (
                  <img
                    src={event.tmdbDirectorPhotoUrl}
                    alt={event.tmdbDirectorName}
                    className="h-14 w-14 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-muted font-display text-lg">
                    {event.tmdbDirectorName.charAt(0)}
                  </span>
                )}
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Director</p>
                  <p className="font-medium text-foreground">{event.tmdbDirectorName}</p>
                </div>
              </div>
            )}

            {cast.length > 0 && (
              <div>
                <h3 className="mb-3 font-display text-lg font-semibold text-foreground">Top Billed Cast</h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                  {cast.slice(0, 12).map((member) => (
                    <div key={`${member.name}-${member.character ?? ''}`} className="surface overflow-hidden rounded-xl">
                      {member.profileUrl ? (
                        <img src={member.profileUrl} alt={member.name} className="h-36 w-full object-cover" />
                      ) : (
                        <div className="flex h-36 items-center justify-center bg-muted font-display text-3xl text-muted-foreground">
                          {member.name.charAt(0)}
                        </div>
                      )}
                      <div className="p-2.5">
                        <p className="line-clamp-1 text-sm font-semibold text-foreground">{member.name}</p>
                        {member.character && (
                          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{member.character}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
