const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';
const TMDB_BACKDROP_BASE_URL = 'https://image.tmdb.org/t/p/w1280';
const TMDB_PROFILE_BASE_URL = 'https://image.tmdb.org/t/p/w185';
const REQUEST_TIMEOUT_MS = 8_000;

/** Not configured (no API key) - callers should treat this as "no
    metadata available", not an error worth failing event creation over. */
export class TmdbNotConfiguredError extends Error {}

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
