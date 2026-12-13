import { useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Film, Search } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import type { TmdbMovieRegion, TmdbUpcomingMoviesPage } from '../types';

function formatReleaseDate(value: string | null): string {
  if (!value) return 'Release date not announced';
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00Z`));
}

function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

export function MoviesPage() {
  const [regions, setRegions] = useState<TmdbMovieRegion[]>([]);
  const [region, setRegion] = useState('');
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<TmdbUpcomingMoviesPage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get<TmdbMovieRegion[]>('/public/movies/regions')
      .then(({ data: availableRegions }) => {
        if (active) setRegions(availableRegions);
      })
      .catch((err: unknown) => {
        if (active) setError(getErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    api
      .get<TmdbUpcomingMoviesPage>('/public/movies/upcoming', {
        params: {
          page,
          ...(region ? { region } : {}),
          ...(query ? { query } : {}),
        },
      })
      .then(({ data: upcoming }) => {
        if (active) setData(upcoming);
      })
      .catch((err: unknown) => {
        if (active) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, query, region]);

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setQuery(queryInput.trim());
  }

  function changeRegion(nextRegion: string) {
    setPage(1);
    setRegion(nextRegion);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-on-accent">
          <Film className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-3xl font-semibold text-foreground">Upcoming movies</h1>
          <p className="text-sm text-muted-foreground">
            Explore announced releases across original languages, with regional release dates from TMDB.
          </p>
        </div>
      </div>

      <div className="surface mt-6 grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_minmax(14rem,0.65fr)]">
        <form onSubmit={submitSearch} className="flex min-w-0 gap-2">
          <label className="sr-only" htmlFor="movie-search">Search movie title</label>
          <input
            id="movie-search"
            value={queryInput}
            maxLength={100}
            onChange={(event) => setQueryInput(event.target.value)}
            placeholder="Search a movie title, e.g. Avengers: Doomsday"
            className="min-w-0 flex-1 rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground"
          />
          <button
            type="submit"
            aria-label="Search movies"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-on-primary"
          >
            <Search className="h-4 w-4" />
          </button>
        </form>

        <label className="flex items-center gap-3 text-sm text-muted-foreground" htmlFor="movie-region">
          Release location
          <select
            id="movie-region"
            value={region}
            onChange={(event) => changeRegion(event.target.value)}
            className="min-w-0 flex-1 cursor-pointer rounded-xl border border-border bg-muted px-3 py-2.5 text-foreground"
          >
            <option value="">All regions (primary release date)</option>
            {regions.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name} ({item.code})
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        TMDB lists movie release markets, not cinema addresses or showtimes. Dates and listings may change.
      </p>

      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {isLoading ? (
        <p className="mt-10 text-center text-muted-foreground">Loading upcoming movies…</p>
      ) : data?.movies.length ? (
        <>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.movies.map((movie) => (
              <article key={movie.id} className="surface flex min-h-64 gap-4 rounded-2xl p-4">
                {movie.posterUrl ? (
                  <img
                    src={movie.posterUrl}
                    alt={`Poster for ${movie.title}`}
                    loading="lazy"
                    className="w-24 shrink-0 self-start rounded-xl object-cover sm:w-28"
                  />
                ) : (
                  <div className="flex w-24 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground sm:w-28">
                    <Film className="h-8 w-8" />
                  </div>
                )}
                <div className="flex min-w-0 flex-col">
                  <h2 className="font-display text-lg font-semibold text-foreground">{movie.title}</h2>
                  {movie.originalTitle !== movie.title && (
                    <p className="mt-1 text-sm text-muted-foreground">{movie.originalTitle}</p>
                  )}
                  <p className="mt-2 text-sm font-medium text-accent-ink">
                    {formatReleaseDate(movie.releaseDate)}
                  </p>
                  <p className="mt-1 text-xs capitalize text-muted-foreground">
                    Original language: {languageName(movie.originalLanguage)}
                  </p>
                  {movie.releaseRegions.length > 0 && !region && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Upcoming in: {movie.releaseRegions.join(', ')}
                    </p>
                  )}
                  {movie.overview && (
                    <p className="mt-3 line-clamp-4 text-sm text-muted-foreground">{movie.overview}</p>
                  )}
                  <a
                    href={movie.tmdbUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-auto pt-4 text-sm font-semibold text-accent-ink underline underline-offset-2"
                  >
                    View on TMDB
                  </a>
                </div>
              </article>
            ))}
          </div>
          {data.totalPages > 1 && (
            <nav aria-label="Upcoming movies pagination" className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                aria-label="Previous movie page"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                Page {data.page} of {data.totalPages}
              </p>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => setPage((current) => current + 1)}
                aria-label="Next movie page"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </nav>
          )}
        </>
      ) : (
        !error && (
          <div className="surface mt-6 rounded-2xl px-6 py-10 text-center">
            <p className="font-display text-xl font-semibold text-foreground">No upcoming releases found</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Try another title or release region. TMDB only includes movies with announced release information.
            </p>
          </div>
        )
      )}

      <p className="mt-8 text-center text-xs text-muted-foreground">
        Movie data provided by{' '}
        <a
          href="https://www.themoviedb.org/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          The Movie Database (TMDB)
        </a>
        . This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
    </main>
  );
}
