import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, getErrorMessage } from '../lib/api';
import type { Event, EventSearchParams, PaginatedEvents } from '../types';
import { EventCard } from '../components/EventCard';
import { BookingModal } from '../components/BookingModal';
import { Seat3DPicker } from '../components/Seat3DPicker';
import { hasSeatMap } from '../lib/eventHelpers';

const CATEGORIES = ['concert', 'comedy', 'conference', 'sports', 'theatre', 'movie'];
const PAGE_SIZE = 12;
const SEARCH_PARAM_KEYS: (keyof EventSearchParams)[] = [
  'name',
  'venue',
  'city',
  'category',
  'dateFrom',
  'dateTo',
  'minPrice',
  'maxPrice',
];
type SortOption = 'date-asc' | 'date-desc' | 'price-asc' | 'price-desc' | 'name';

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
  const navigate = useNavigate();
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<EventSearchParams>(() => filtersFromSearchParams(searchParams));
  const [sortBy, setSortBy] = useState<SortOption>('date-asc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalEvents, setTotalEvents] = useState(0);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [bookingEvent, setBookingEvent] = useState<Event | null>(null);
  const [seatPickerEvent, setSeatPickerEvent] = useState<Event | null>(null);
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

  async function loadEvents(activeFilters: EventSearchParams, activeSortBy: SortOption, activePage: number) {
    setIsLoading(true);
    setError(null);
    try {
      const hasFilters = Object.values(activeFilters).some((v) => v);
      const params = { ...activeFilters, sortBy: activeSortBy, page: activePage, pageSize: PAGE_SIZE };
      const { data } = await api.get<PaginatedEvents>(hasFilters ? '/events/search' : '/events', { params });
      setEvents(data.items);
      setTotalPages(data.totalPages);
      setTotalEvents(data.total);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadEvents(filters, sortBy, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSortChange(next: SortOption) {
    setSortBy(next);
    setPage(1);
    loadEvents(filters, next, 1);
  }

  function goToPage(next: number) {
    if (next < 1 || next > totalPages || next === page) return;
    setPage(next);
    loadEvents(filters, sortBy, next);
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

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
    setFilterError(null);
    if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
      setFilterError('The start date must be before the end date.');
      return;
    }
    if (
      filters.minPrice &&
      filters.maxPrice &&
      Number(filters.minPrice) > Number(filters.maxPrice)
    ) {
      setFilterError('Minimum price cannot be higher than maximum price.');
      return;
    }
    setPage(1);
    loadEvents(filters, sortBy, 1);
  }

  function handleFilterReset() {
    setFilters({});
    setFilterError(null);
    setSortBy('date-asc');
    setPage(1);
    loadEvents({}, 'date-asc', 1);
  }

  function handleCheckoutBooking(tickets: number) {
    if (!bookingEvent) return;
    const event = bookingEvent;
    setBookingEvent(null);
    navigate('/checkout', {
      state: { event, tickets, totalPrice: event.price * tickets },
    });
  }

  function handleBookRequest(event: Event) {
    if (hasSeatMap(event.category)) setSeatPickerEvent(event);
    else setBookingEvent(event);
  }

  function handleCheckoutSeatBooking(seatIds: string[], totalPrice: number) {
    if (!seatPickerEvent) return;
    const event = seatPickerEvent;
    setSeatPickerEvent(null);
    navigate('/checkout', {
      state: { event, seatIds, totalPrice },
    });
  }

  return (
    <div ref={pageRef} className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="events-in font-display text-3xl font-semibold text-foreground">Upcoming events</h1>
      <p className="events-in mt-1 text-muted-foreground">Find your next concert, conference, game, or show.</p>

      <form
        onSubmit={handleFilterSubmit}
        className="events-in surface mt-6 grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="sr-only" htmlFor="event-name-filter">Event name</label>
        <input id="event-name-filter" type="text" placeholder="Event name" value={filters.name ?? ''} onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))} className="rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground" />
        <label className="sr-only" htmlFor="event-venue-filter">Venue</label>
        <input id="event-venue-filter" type="text" placeholder="Venue" value={filters.venue ?? ''} onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))} className="rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground" />
        <label className="sr-only" htmlFor="event-city-filter">City</label>
        <input id="event-city-filter" type="text" placeholder="City" value={filters.city ?? ''} onChange={(e) => setFilters((f) => ({ ...f, city: e.target.value }))} className="rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground" />
        <label className="sr-only" htmlFor="event-category-filter">Category</label>
        <select id="event-category-filter" value={filters.category ?? ''} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value || undefined }))} className="cursor-pointer rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
        </select>
        <label className="text-xs text-muted-foreground" htmlFor="event-date-from">From date
          <input id="event-date-from" type="date" value={filters.dateFrom ?? ''} onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value || undefined }))} className="mt-1 block w-full rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground" />
        </label>
        <label className="text-xs text-muted-foreground" htmlFor="event-date-to">To date
          <input id="event-date-to" type="date" value={filters.dateTo ?? ''} onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value || undefined }))} className="mt-1 block w-full rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground" />
        </label>
        <label className="sr-only" htmlFor="event-min-price">Minimum price</label>
        <input id="event-min-price" type="number" min={0} placeholder="Min price" value={filters.minPrice ?? ''} onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value || undefined }))} className="rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground" />
        <label className="sr-only" htmlFor="event-max-price">Maximum price</label>
        <input id="event-max-price" type="number" min={0} placeholder="Max price" value={filters.maxPrice ?? ''} onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value || undefined }))} className="rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground" />
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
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

      {filterError && (
        <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {filterError}
        </p>
      )}
      {error && (
        <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span>{error}</span>
          <button type="button" onClick={() => loadEvents(filters, sortBy, page)} className="cursor-pointer rounded-full border border-destructive/30 px-3 py-1.5 font-semibold">
            Retry
          </button>
        </div>
      )}

      {isLoading ? (
        <p className="mt-10 text-center text-muted-foreground">Loading events…</p>
      ) : events.length === 0 ? (
        <div className="surface mt-6 rounded-2xl px-6 py-10 text-center">
          <p className="font-display text-xl font-semibold text-foreground">No events match these filters</p>
          <p className="mt-2 text-sm text-muted-foreground">Try widening the date, price, or location range.</p>
          <button type="button" onClick={handleFilterReset} className="mt-5 cursor-pointer rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent">
            Clear all filters
          </button>
        </div>
      ) : (
        <>
          <div className="mt-6 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {totalEvents} {totalEvents === 1 ? 'event' : 'events'}
            </p>
            <label className="flex items-center gap-2 text-sm text-muted-foreground" htmlFor="event-sort">
              Sort
              <select id="event-sort" value={sortBy} onChange={(e) => handleSortChange(e.target.value as SortOption)} className="cursor-pointer rounded-full border border-border bg-muted px-3 py-2 text-foreground">
                <option value="date-asc">Soonest</option>
                <option value="date-desc">Latest</option>
                <option value="price-asc">Lowest price</option>
                <option value="price-desc">Highest price</option>
                <option value="name">Name A-Z</option>
              </select>
            </label>
          </div>
          <div ref={gridRef} className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={handleBookRequest} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav aria-label="Events pagination" className="mt-8 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => goToPage(page - 1)}
                disabled={page === 1}
                aria-label="Previous page"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <p className="min-w-[90px] text-center text-sm text-muted-foreground" aria-live="polite">
                Page {page} of {totalPages}
              </p>
              <button
                type="button"
                onClick={() => goToPage(page + 1)}
                disabled={page === totalPages}
                aria-label="Next page"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </nav>
          )}
        </>
      )}

      {bookingEvent && (
        <BookingModal event={bookingEvent} onClose={() => setBookingEvent(null)} onCheckout={handleCheckoutBooking} />
      )}
      {seatPickerEvent && (
        <Seat3DPicker
          event={seatPickerEvent}
          onClose={() => setSeatPickerEvent(null)}
          onCheckout={handleCheckoutSeatBooking}
        />
      )}
    </div>
  );
}
