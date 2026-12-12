const DEFAULT_BASE_URL = 'https://developer.allevents.in/v1';
const REQUEST_TIMEOUT_MS = 8_000;
const CACHE_TTL_MS = 30 * 60 * 1000;

/** AllEvents isn't configured (no API key) - callers should treat this the
    same as "no external results", not an error. */
export class AllEventsNotConfiguredError extends Error {}

export interface ExternalEvent {
  externalId: string;
  name: string;
  url: string;
  venue: string;
  city: string | null;
  startAt: string;
  category: string | null;
  priceLabel: string | null;
  isFree: boolean | null;
}

interface AllEventsRawEvent {
  event_id: string;
  eventname: string;
  event_url: string;
  start_at: string;
  venue?: { name?: string; city?: string };
  categories?: string[];
  price?: { label?: string | null; is_free?: boolean | null };
}

interface AllEventsListResponse {
  error: number;
  data?: AllEventsRawEvent[];
}

/** Keyed by the exact query string sent - this is a thin layer on top of
    the provider's own server-side cache (which is already confirmed free
    on a hit), just to avoid a network round-trip for an identical query
    repeated within this process's lifetime. Credits here are scarce (a
    small trial allowance), so both layers of caching matter. */
const cache = new Map<string, { expiresAt: number; events: ExternalEvent[] }>();

function mapEvent(raw: AllEventsRawEvent): ExternalEvent {
  return {
    externalId: raw.event_id,
    name: raw.eventname,
    url: raw.event_url,
    venue: raw.venue?.name ?? 'Venue TBA',
    city: raw.venue?.city ?? null,
    startAt: raw.start_at,
    category: raw.categories?.[0] ?? null,
    priceLabel: raw.price?.is_free ? 'Free' : (raw.price?.label ?? null),
    isFree: raw.price?.is_free ?? null,
  };
}

export interface ExternalEventQuery {
  city: string;
  country?: string;
  category?: string;
}

/** Real, live events for a city from AllEvents.in - read-only, never
    inserted as local Event rows (we don't control their seats, pricing,
    or booking). Returns [] rather than throwing on any upstream hiccup
    (rate limit, plan restriction, timeout) so Ask AI can always fall back
    to this safely without it ever breaking the feature. */
export async function fetchExternalEvents(query: ExternalEventQuery): Promise<ExternalEvent[]> {
  const apiKey = process.env.ALLEVENTS_API_KEY;
  if (!apiKey) {
    throw new AllEventsNotConfiguredError('ALLEVENTS_API_KEY is not set');
  }

  const baseUrl = process.env.ALLEVENTS_BASE_URL ?? DEFAULT_BASE_URL;
  const params = new URLSearchParams({
    city: query.city,
    country: query.country ?? 'India',
    reqRows: '5',
  });
  if (query.category) params.set('category', query.category);

  const cacheKey = params.toString();
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.events;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${baseUrl}/events/list_es?${params.toString()}`, {
      headers: { 'X-API-Key': apiKey },
      signal: controller.signal,
    });
    if (!res.ok) return [];

    const body = (await res.json()) as AllEventsListResponse;
    if (body.error !== 0 || !body.data) return [];

    const events = body.data.map(mapEvent);
    cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, events });
    return events;
  } catch {
    // Network error, timeout, or quota exhausted - Ask AI degrades to
    // local-only results rather than failing the request.
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
