import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useSearchParams } from 'react-router-dom';
import { api, getErrorMessage } from '../lib/api';
import type { Event, EventSearchParams } from '../types';
import { EventCard } from '../components/EventCard';
import { BookingModal } from '../components/BookingModal';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'movie'];
const SEARCH_PARAM_KEYS: (keyof EventSearchParams)[] = ['name', 'venue', 'city', 'category', 'minPrice', 'maxPrice'];

// Seeds the filter form from the URL once, on first render - this is what
// lets the homepage's search bar and category chips link straight into a
// pre-filtered /events?category=... instead of landing on the unfiltered
// list every time.
function filtersFromSearchParams(params: URLSearchParams): EventSearchParams {
  const filters: EventSearchParams = {};
  for (const key of SEARCH_PARAM_KEYS) {
    const value = params.get(key);
    if (value) filters[key] = value;
  }
  return filters;
}

export function EventsPage() {
  const [searchParams] = useSearchParams();
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<EventSearchParams>(() => filtersFromSearchParams(searchParams));
  const [bookingEvent, setBookingEvent] = useState<Event | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '.events-in',
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.4, stagger: 0.06, ease: 'power2.out' },
        );
      });
      return () => mm.revert();
    },
    { scope: pageRef },
  );

  async function loadEvents(activeFilters: EventSearchParams) {
    setIsLoading(true);
    setError(null);
    try {
      const hasFilters = Object.values(activeFilters).some((v) => v);
      const { data } = hasFilters
        ? await api.get('/events/search', { params: activeFilters })
        : await api.get('/events');
      setEvents(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadEvents(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useGSAP(
    () => {
      if (events.length === 0) return undefined;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // fromTo (not from) so the end state is explicit - under React
        // StrictMode's dev-mode double-invoke, a `from()` tween re-created
        // mid-flight reads the element's *current* (still mid-tween)
        // opacity as its implicit target, which can strand cards at a
        // partial opacity forever instead of settling at 1.
        gsap.fromTo(
          '.event-card',
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.4,
            stagger: { each: 0.05, from: 'start' },
            ease: 'power2.out',
          },
        );
      });
      return () => mm.revert();
    },
    { scope: gridRef, dependencies: [events] },
  );

  function handleFilterSubmit(e: FormEvent) {
    e.preventDefault();
    loadEvents(filters);
  }

  function handleFilterReset() {
    setFilters({});
    loadEvents({});
  }

  async function handleConfirmBooking(tickets: number) {
    if (!bookingEvent) return;
    await api.post(`/events/${bookingEvent.id}/book`, { tickets });
    setBookingEvent(null);
    setNotice(`Booked ${tickets} ticket(s) for ${bookingEvent.name}.`);
    loadEvents(filters);
  }

  return (
    <div ref={pageRef} className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="events-in font-display text-3xl font-semibold text-foreground">Upcoming events</h1>
      <p className="events-in mt-1 text-muted-foreground">Find your next concert, conference, game, or show.</p>

      <form
        onSubmit={handleFilterSubmit}
        className="events-in surface mt-6 grid grid-cols-2 gap-3 rounded-2xl p-4 sm:grid-cols-3 lg:grid-cols-7"
      >
        <input
          type="text"
          placeholder="Name"
          value={filters.name ?? ''}
          onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
          className="col-span-2 rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground lg:col-span-1"
        />
        <input
          type="text"
          placeholder="Venue"
          value={filters.venue ?? ''}
          onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
          className="rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground"
        />
        <input
          type="text"
          placeholder="City"
          value={filters.city ?? ''}
          onChange={(e) => setFilters((f) => ({ ...f, city: e.target.value }))}
          className="rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground"
        />
        <select
          value={filters.category ?? ''}
          onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value || undefined }))}
          className="cursor-pointer rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c[0].toUpperCase() + c.slice(1)}
            </option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Min price"
          value={filters.minPrice ?? ''}
          onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value || undefined }))}
          className="rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground"
        />
        <input
          type="number"
          placeholder="Max price"
          value={filters.maxPrice ?? ''}
          onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value || undefined }))}
          className="rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground"
        />
        <div className="col-span-2 flex gap-2 sm:col-span-1 lg:col-span-1">
          <button
            type="submit"
            className="w-full cursor-pointer rounded-full bg-primary px-3 py-2 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
          >
            Search
          </button>
          <button
            type="button"
            onClick={handleFilterReset}
            className="cursor-pointer rounded-full border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            Reset
          </button>
        </div>
      </form>

      {notice && <p className="mt-4 rounded-full bg-muted px-3 py-2 text-sm text-foreground">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-full bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

      {isLoading ? (
        <p className="mt-10 text-center text-muted-foreground">Loading events…</p>
      ) : events.length === 0 ? (
        <p className="mt-10 text-center text-muted-foreground">No events match your search.</p>
      ) : (
        <div ref={gridRef} className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={setBookingEvent} />
          ))}
        </div>
      )}

      {bookingEvent && (
        <BookingModal event={bookingEvent} onClose={() => setBookingEvent(null)} onConfirm={handleConfirmBooking} />
      )}
    </div>
  );
}
