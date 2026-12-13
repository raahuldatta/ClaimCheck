const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';
const TMDB_BACKDROP_BASE_URL = 'https://image.tmdb.org/t/p/w1280';
const TMDB_PROFILE_BASE_URL = 'https://image.tmdb.org/t/p/w185';
const REQUEST_TIMEOUT_MS = 8_000;
const UPCOMING_MOVIES_PAGE_SIZE = 20;

export interface TmdbMovieRegion {
  code: string;
  name: string;
  nativeName: string;
}

interface TmdbReleaseDatesResponse {
  results?: {
    iso_3166_1?: string;
    release_dates?: { release_date?: string; type?: number }[];
  }[];
}

export interface TmdbUpcomingMovie {
  id: number;
  title: string;
  originalTitle: string;
  originalLanguage: string;
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseDate: string | null;
  rating: number;
  voteCount: number;
  tmdbUrl: string;
  releaseRegions: string[];
}

export interface TmdbUpcomingMoviesPage {
  page: number;
  totalPages: number;
  totalResults: number;
  region: string | null;
  movies: TmdbUpcomingMovie[];
}

/** Not configured (no API key) - callers should treat this as "no
    metadata available", not an error worth failing event creation over. */
export class TmdbNotConfiguredError extends Error {}

export async function listMovieRegions(): Promise<TmdbMovieRegion[]> {
  const apiKey = getApiKey();
  if (regionsCache && regionsCache.expiresAt > Date.now()) return regionsCache.regions;

  const countries = await fetchTmdb<TmdbCountriesResponse[]>('/configuration/countries?language=en-US', apiKey);
  const regions = countries
    .filter(
      (country): country is Required<TmdbCountriesResponse> =>
        typeof country.iso_3166_1 === 'string' &&
        typeof country.english_name === 'string' &&
        typeof country.native_name === 'string',
    )
    .map((country) => ({
      code: country.iso_3166_1,
      name: country.english_name,
      nativeName: country.native_name,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  regionsCache = { expiresAt: Date.now() + REGIONS_CACHE_TTL_MS, regions };
  return regions;
}

export async function listUpcomingMovies(options: {
  page: number;
  region?: string;
  query?: string;
}): Promise<TmdbUpcomingMoviesPage> {
  const apiKey = getApiKey();
  const today = new Date().toISOString().slice(0, 10);
  if (options.query) {
    return searchUpcomingMovies(options.query, options.page, options.region, today, apiKey);
  }

  const params = new URLSearchParams({
    language: 'en-US',
    page: String(options.page),
    include_adult: 'false',
    include_video: 'false',
    'release_date.gte': today,
    sort_by: 'primary_release_date.asc',
  });
  if (options.region) params.set('region', options.region);

  const data = await fetchTmdb<TmdbUpcomingMoviesResponse>(`/discover/movie?${params.toString()}`, apiKey);
  const movies = (data.results ?? [])
    .filter((movie) => typeof movie.id === 'number' && typeof movie.title === 'string')
    .map((movie) => ({
      id: movie.id,
      title: movie.title!,
      originalTitle: movie.original_title ?? movie.title!,
      originalLanguage: movie.original_language ?? 'und',
      overview: movie.overview ?? '',
      posterUrl: movie.poster_path ? `${TMDB_IMAGE_BASE_URL}${movie.poster_path}` : null,
      backdropUrl: movie.backdrop_path ? `${TMDB_BACKDROP_BASE_URL}${movie.backdrop_path}` : null,
      releaseDate: movie.release_date || null,
      rating: typeof movie.vote_average === 'number' ? movie.vote_average : 0,
      voteCount: typeof movie.vote_count === 'number' ? movie.vote_count : 0,
      tmdbUrl: `https://www.themoviedb.org/movie/${movie.id}`,
      releaseRegions: options.region ? [options.region] : [],
    }));

  return {
    page: data.page ?? options.page,
    totalPages: Math.min(data.total_pages ?? 1, 500),
    totalResults: data.total_results ?? movies.length,
    region: options.region ?? null,
    movies,
  };
}

function isUpcomingDate(value: string | undefined, today: string): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}/.test(value) && value.slice(0, 10) >= today);
}

async function searchUpcomingMovies(
  query: string,
  page: number,
  region: string | undefined,
  today: string,
  apiKey: string,
): Promise<TmdbUpcomingMoviesPage> {
  const params = new URLSearchParams({
    query,
    language: 'en-US',
    page: String(page),
    include_adult: 'false',
  });
  const data = await fetchTmdb<TmdbUpcomingMoviesResponse>(`/search/movie?${params.toString()}`, apiKey);
  const results = (data.results ?? []).filter(
    (movie): movie is TmdbUpcomingMovieResult & { id: number; title: string } =>
      typeof movie.id === 'number' && typeof movie.title === 'string',
  );
  const releaseDates = await Promise.all(
    results.map(async (movie) => {
      try {
        return await fetchTmdb<TmdbReleaseDatesResponse>(`/movie/${movie.id}/release_dates`, apiKey);
      } catch {
        return { results: [] };
      }
    }),
  );

  const movies = results.flatMap((movie, index) => {
    const releases = releaseDates[index]?.results ?? [];
    const regionalReleases = region
      ? releases.filter((release) => release.iso_3166_1 === region)
      : releases;
    const futureRegionalDates = regionalReleases.flatMap((release) =>
      (release.release_dates ?? [])
        .filter((date) => isUpcomingDate(date.release_date, today))
        .map((date) => ({ date: date.release_date!.slice(0, 10), type: date.type ?? 0 })),
    );
    const futurePrimaryDate = isUpcomingDate(movie.release_date, today) ? movie.release_date : undefined;
    const futureRegionalDate = futureRegionalDates
      .sort((a, b) => {
        const aTheatrical = a.type === 2 || a.type === 3 ? 0 : 1;
        const bTheatrical = b.type === 2 || b.type === 3 ? 0 : 1;
        return aTheatrical - bTheatrical || a.date.localeCompare(b.date);
      })[0]?.date;
    const futureReleaseDate = region
      ? futureRegionalDate
      : futureRegionalDate ?? futurePrimaryDate;
    if (!futureReleaseDate) return [];

    const releaseRegions = releases
      .filter((release) =>
        (release.release_dates ?? []).some((date) => isUpcomingDate(date.release_date, today)),
      )
      .map((release) => release.iso_3166_1)
      .filter((code): code is string => typeof code === 'string')
      .sort();
    return [{
      id: movie.id,
      title: movie.title,
      originalTitle: movie.original_title ?? movie.title,
      originalLanguage: movie.original_language ?? 'und',
      overview: movie.overview ?? '',
      posterUrl: movie.poster_path ? `${TMDB_IMAGE_BASE_URL}${movie.poster_path}` : null,
      backdropUrl: movie.backdrop_path ? `${TMDB_BACKDROP_BASE_URL}${movie.backdrop_path}` : null,
      releaseDate: futureReleaseDate,
      rating: typeof movie.vote_average === 'number' ? movie.vote_average : 0,
      voteCount: typeof movie.vote_count === 'number' ? movie.vote_count : 0,
      tmdbUrl: `https://www.themoviedb.org/movie/${movie.id}`,
      releaseRegions,
    }];
  });

  return {
    page: data.page ?? page,
    totalPages: Math.min(data.total_pages ?? 1, 500),
    totalResults: movies.length,
    region: region ?? null,
    movies,
  };
}

export interface TmdbMovieDetails {
  posterUrl: string | null;
  backdropUrl: string | null;
  overview: string | null;
  rating: number | null;
  voteCount: number | null;
  popularity: number | null;
  genres: string | null;
  runtimeMinutes: number | null;
  releaseDate: string | null;
  tagline: string | null;
  originalTitle: string | null;
  originalLanguage: string | null;
  status: string | null;
  imdbId: string | null;
  directorName: string | null;
  directorPhotoUrl: string | null;
  cast: TmdbCastMember[];
}

export interface TmdbCastMember {
  name: string;
  character: string | null;
  profileUrl: string | null;
}

interface TmdbSearchResult {
  id: number;
  title: string;
  poster_path: string | null;
  overview: string;
  vote_average: number;
  video: boolean;
}

interface TmdbSearchResponse {
  results: TmdbSearchResult[];
}

interface TmdbUpcomingMovieResult {
  id: number;
  title?: string;
  original_title?: string;
  original_language?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  vote_average?: number;
  vote_count?: number;
}

interface TmdbUpcomingMoviesResponse {
  page?: number;
  total_pages?: number;
  total_results?: number;
  results?: TmdbUpcomingMovieResult[];
}

interface TmdbCountriesResponse {
  iso_3166_1?: string;
  english_name?: string;
  native_name?: string;
}

const REGIONS_CACHE_TTL_MS = 24 * 60 * 60 * 1_000;
let regionsCache: { expiresAt: number; regions: TmdbMovieRegion[] } | undefined;

function getApiKey(): string {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) throw new TmdbNotConfiguredError('TMDB_API_KEY is not set');
  return apiKey;
}

async function fetchTmdb<T>(path: string, apiKey: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const url = new URL(`${TMDB_BASE_URL}${path}`);
    url.searchParams.set('api_key', apiKey);
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`TMDB responded with ${response.status}`);
    }
    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof TmdbNotConfiguredError) throw err;
    throw new Error(err instanceof Error && err.name === 'AbortError' ? 'TMDB request timed out' : 'TMDB request failed');
  } finally {
    clearTimeout(timeout);
  }
}
interface TmdbMovieDetailsResponse {
  genres?: { name: string }[];
  runtime?: number;
  release_date?: string;
  tagline?: string;
  backdrop_path?: string | null;
  popularity?: number;
  vote_count?: number;
  original_title?: string;
  original_language?: string;
  status?: string;
  imdb_id?: string;
  credits?: {
    cast?: { name: string; character?: string; profile_path?: string | null }[];
    crew?: { name: string; job?: string; profile_path?: string | null }[];
  };
}

/** TMDB's own relevance ranking for a franchise title often surfaces
    unrelated tie-in entries first (featurettes, premiere-event "movies",
    fan edits) ranked by popularity rather than by matching what was
    actually asked for - an exact (case-insensitive), non-video title
    match is preferred over just taking result[0]. */
export function pickBestMatch(title: string, results: TmdbSearchResult[]): TmdbSearchResult | undefined {
  const real = results.filter((r) => !r.video);
  const exact = real.find((r) => r.title.toLowerCase() === title.toLowerCase());
  return exact ?? real[0] ?? results[0];
}

/** Search alone doesn't carry genres/runtime/tagline - a second call to
    the match's own detail endpoint fills those in. Returns an all-null
    object (never throws) on any failure, since the search result alone is
    still worth keeping. */
async function fetchDetails(id: number, apiKey: string): Promise<TmdbMovieDetailsResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(
      `${TMDB_BASE_URL}/movie/${id}?api_key=${apiKey}&append_to_response=credits`,
      { signal: controller.signal },
    );
    if (!res.ok) return {};
    return (await res.json()) as TmdbMovieDetailsResponse;
  } catch {
    return {};
  } finally {
    clearTimeout(timeout);
  }
}

/** Looks up real poster/overview/rating/genres/runtime/tagline for a movie
    by exact title. Returns null (never throws) for "not found" or any
    upstream hiccup - only configuration (missing API key) is signalled
    distinctly, since that's a setup problem the caller may want to log
    once rather than on every movie event created. */
export async function searchMovie(title: string): Promise<TmdbMovieDetails | null> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    throw new TmdbNotConfiguredError('TMDB_API_KEY is not set');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const url = `${TMDB_BASE_URL}/search/movie?api_key=${apiKey}&query=${encodeURIComponent(title)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const data = (await res.json()) as TmdbSearchResponse;
    const match = pickBestMatch(title, data.results ?? []);
    if (!match) return null;

    const details = await fetchDetails(match.id, apiKey);

    const cast = (details.credits?.cast ?? []).slice(0, 12).map((member) => ({
      name: member.name,
      character: member.character || null,
      profileUrl: member.profile_path ? `${TMDB_PROFILE_BASE_URL}${member.profile_path}` : null,
    }));
    const director = (details.credits?.crew ?? []).find((member) => member.job === 'Director');

    return {
      posterUrl: match.poster_path ? `${TMDB_IMAGE_BASE_URL}${match.poster_path}` : null,
      backdropUrl: details.backdrop_path ? `${TMDB_BACKDROP_BASE_URL}${details.backdrop_path}` : null,
      overview: match.overview || null,
      rating: match.vote_average || null,
      voteCount: typeof details.vote_count === 'number' ? details.vote_count : null,
      popularity: typeof details.popularity === 'number' ? details.popularity : null,
      genres: details.genres?.length ? details.genres.map((g) => g.name).join(', ') : null,
      runtimeMinutes: details.runtime || null,
      releaseDate: details.release_date || null,
      tagline: details.tagline || null,
      originalTitle: details.original_title || null,
      originalLanguage: details.original_language || null,
      status: details.status || null,
      imdbId: details.imdb_id || null,
      directorName: director?.name || null,
      directorPhotoUrl: director?.profile_path ? `${TMDB_PROFILE_BASE_URL}${director.profile_path}` : null,
      cast,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
