import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, getErrorMessage } from '../lib/api';
import type {
  Event,
  EventSearchParams,
  PaginatedEvents,
  TmdbMovieRegion,
  TmdbUpcomingMovie,
  TmdbUpcomingMoviesPage,
} from '../types';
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

function formatReleaseDate(value: string | null): string {
  if (!value) return 'Release date not announced';
  return new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
}

function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function matchesReleaseDateRange(movie: TmdbUpcomingMovie, filters: EventSearchParams): boolean {
  if (!movie.releaseDate) return !filters.dateFrom && !filters.dateTo;
  if (filters.dateFrom && movie.releaseDate < filters.dateFrom) return false;
  if (filters.dateTo && movie.releaseDate > filters.dateTo) return false;
  return true;
}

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
  const [upcomingMovies, setUpcomingMovies] = useState<TmdbUpcomingMovie[]>([]);
  const [movieRegions, setMovieRegions] = useState<TmdbMovieRegion[]>([]);
  const [movieRegion, setMovieRegion] = useState('');
  const [movieError, setMovieError] = useState<string | null>(null);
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
  const movieCategorySelected = filters.category === 'movie';

  useEffect(() => {
    if (!movieCategorySelected) {
      setMovieRegions([]);
      setMovieRegion('');
      setMovieError(null);
      return;
    }

    let active = true;
    api
      .get<TmdbMovieRegion[]>('/public/movies/regions')
      .then(({ data }) => {
        if (active) setMovieRegions(data);
      })
      .catch((err: unknown) => {
        if (active) setMovieError(getErrorMessage(err));
      });

    return () => {
      active = false;
    };
  }, [movieCategorySelected]);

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
    setMovieError(null);
    const hasFilters = Object.values(activeFilters).some((v) => v);
    const params = { ...activeFilters, sortBy: activeSortBy, page: activePage, pageSize: PAGE_SIZE };
    const eventRequest = api.get<PaginatedEvents>(hasFilters ? '/events/search' : '/events', { params });
    const movieRequest =
      activeFilters.category === 'movie'
        ? api.get<TmdbUpcomingMoviesPage>('/public/movies/upcoming', {
            params: {
              page: activePage,
              ...(movieRegion ? { region: movieRegion } : {}),
              ...(activeFilters.name?.trim() ? { query: activeFilters.name.trim() } : {}),
            },
          })
        : Promise.resolve(null);

    const [eventResult, movieResult] = await Promise.allSettled([eventRequest, movieRequest]);

    if (eventResult.status === 'fulfilled') {
      setEvents(eventResult.value.data.items);
      setTotalEvents(eventResult.value.data.total);
    } else {
      setEvents([]);
      setTotalEvents(0);
      setError(getErrorMessage(eventResult.reason));
    }

    if (activeFilters.category === 'movie' && movieResult.status === 'fulfilled' && movieResult.value) {
      setUpcomingMovies(movieResult.value.data.movies);
      setTotalPages(Math.max(eventResult.status === 'fulfilled' ? eventResult.value.data.totalPages : 1, movieResult.value.data.totalPages));
    } else if (activeFilters.category === 'movie') {
      setUpcomingMovies([]);
      setTotalPages(eventResult.status === 'fulfilled' ? eventResult.value.data.totalPages : 1);
      if (movieResult.status === 'rejected') setMovieError(getErrorMessage(movieResult.reason));
    } else {
      setUpcomingMovies([]);
      setTotalPages(eventResult.status === 'fulfilled' ? eventResult.value.data.totalPages : 1);
    }

    setIsLoading(false);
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
    setMovieRegion('');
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
        <input id="event-name-filter" type="text" placeholder={movieCategorySelected ? 'Movie title' : 'Event name'} value={filters.name ?? ''} onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))} className="rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground" />
        <label className="sr-only" htmlFor="event-venue-filter">Venue</label>
        <input id="event-venue-filter" type="text" placeholder="Venue" value={filters.venue ?? ''} onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))} className="rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground" />
        <label className="sr-only" htmlFor="event-city-filter">City</label>
        <input id="event-city-filter" type="text" placeholder="City" value={filters.city ?? ''} onChange={(e) => setFilters((f) => ({ ...f, city: e.target.value }))} className="rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground" />
        <label className="sr-only" htmlFor="event-category-filter">Category</label>
        <select id="event-category-filter" value={filters.category ?? ''} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value || undefined }))} className="cursor-pointer rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
        </select>
        {movieCategorySelected && (
          <label className="text-xs text-muted-foreground" htmlFor="movie-release-region">
            Release region
            <select
              id="movie-release-region"
              value={movieRegion}
              onChange={(e) => setMovieRegion(e.target.value)}
              className="mt-1 block w-full cursor-pointer rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground"
            >
              <option value="">All regions</option>
              {movieRegions.map((region) => (
                <option key={region.code} value={region.code}>{region.name}</option>
              ))}
            </select>
          </label>
        )}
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
      {movieError && movieCategorySelected && (
        <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          TMDB upcoming movie search failed: {movieError}
        </p>
      )}

      {isLoading ? (
        <p className="mt-10 text-center text-muted-foreground">Loading events…</p>
      ) : (
        <>
          {movieCategorySelected && (
            <section aria-labelledby="upcoming-movies-heading" className="mt-6">
              <div className="mb-4">
                <h2 id="upcoming-movies-heading" className="font-display text-2xl font-semibold text-foreground">
                  Coming soon
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Upcoming movie releases from TMDB{movieRegion ? ` · ${movieRegions.find((region) => region.code === movieRegion)?.name ?? movieRegion}` : ''}.
                  Venue, ticket price, and availability below apply only to local showtimes.
                </p>
              </div>
              {upcomingMovies.filter((movie) => matchesReleaseDateRange(movie, filters)).length > 0 ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {upcomingMovies
                    .filter((movie) => matchesReleaseDateRange(movie, filters))
                    .map((movie) => (
                      <article key={movie.id} className="surface flex min-h-48 gap-4 rounded-2xl p-4">
                        {movie.posterUrl && (
                          <img
                            src={movie.posterUrl}
                            alt={`Poster for ${movie.title}`}
                            loading="lazy"
                            className="w-24 shrink-0 self-start rounded-xl object-cover sm:w-28"
                          />
                        )}
                        <div className="flex min-w-0 flex-col">
                          <h3 className="font-display text-lg font-semibold text-foreground">{movie.title}</h3>
                          {movie.originalTitle !== movie.title && (
                            <p className="mt-1 text-sm text-muted-foreground">{movie.originalTitle}</p>
                          )}
                          <p className="mt-2 text-sm font-medium text-accent-ink">
                            {formatReleaseDate(movie.releaseDate)}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Original language: {languageName(movie.originalLanguage)}
                          </p>
                          <a
                            href={movie.tmdbUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-auto pt-3 text-sm font-semibold text-accent-ink underline underline-offset-2"
                          >
                            Details on TMDB
                          </a>
                        </div>
                      </article>
                    ))}
                </div>
              ) : (
                !movieError && (
                  <p className="surface rounded-2xl px-5 py-6 text-sm text-muted-foreground">
                    No upcoming TMDB releases match this movie title and release-date range.
                  </p>
                )
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                Release listings are provided by{' '}
                <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer" className="underline">
                  TMDB
                </a>
                . They are not local cinema listings or ticket offers.
              </p>
            </section>
          )}

          {events.length === 0 ? (
            <div className="surface mt-6 rounded-2xl px-6 py-10 text-center">
              <p className="font-display text-xl font-semibold text-foreground">
                {movieCategorySelected ? 'No local showtimes match these filters' : 'No events match these filters'}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Try widening the date, price, or location range.
              </p>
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

            </>
          )}
          {totalPages > 1 && (
            <nav aria-label="Search results pagination" className="mt-8 flex items-center justify-center gap-2">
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
