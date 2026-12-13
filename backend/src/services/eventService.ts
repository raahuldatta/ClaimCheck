import { Event, Prisma, Seat } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';
import { requirePositiveInteger } from '../utils/validation';
import { haversineDistanceKm } from '../utils/geo';
import { generateSeatLayout } from '../lib/seatLayout';
import { searchMovie, TmdbNotConfiguredError } from '../lib/tmdbClient';

const PRISMA_FOREIGN_KEY_CONSTRAINT = 'P2003';
const PRISMA_UNIQUE_CONSTRAINT = 'P2002';

function throwDuplicateEventCodeError(err: unknown, eventCode: string): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === PRISMA_UNIQUE_CONSTRAINT) {
    throw new ConflictError(`An event with event code "${eventCode}" already exists`);
  }
  throw err;
}

export interface CreateEventInput {
  eventCode: unknown;
  name: unknown;
  venue: unknown;
  city?: unknown;
  description?: unknown;
  category: unknown;
  dateTime: unknown;
  price: unknown;
  seatsAvailable: unknown;
}

function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError(`${field} is required`);
  }
  return value;
}

/** City is optional metadata (for the Ask AI city search) - validated when
    present, but omitting it entirely is fine. */
function optionalNonEmptyString(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function requireValidDate(value: unknown, field: string): Date {
  const date = new Date(value as string);
  if (typeof value !== 'string' || Number.isNaN(date.getTime())) {
    throw new ValidationError(`${field} must be a valid ISO date-time string`);
  }
  return date;
}

function requireNonNegativeNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
    throw new ValidationError(`${field} must be a non-negative number`);
  }
  return value;
}

function requireNonNegativeInteger(value: unknown, field: string): number {
  const num = requireNonNegativeNumber(value, field);
  if (!Number.isInteger(num)) {
    throw new ValidationError(`${field} must be a whole number`);
  }
  return num;
}

export async function createEvent(input: CreateEventInput): Promise<Event> {
  const eventCode = requireNonEmptyString(input.eventCode, 'eventCode');
  const name = requireNonEmptyString(input.name, 'name');
  const venue = requireNonEmptyString(input.venue, 'venue');
  const city = optionalNonEmptyString(input.city, 'city');
  const description = optionalNonEmptyString(input.description, 'description');
  const category = requireNonEmptyString(input.category, 'category');
  const dateTime = requireValidDate(input.dateTime, 'dateTime');
  const price = requireNonNegativeNumber(input.price, 'price');
  const seatsAvailable = requireNonNegativeInteger(input.seatsAvailable, 'seatsAvailable');

  const existing = await prisma.event.findUnique({ where: { eventCode } });
  if (existing) {
    throw new ConflictError(`An event with event code "${eventCode}" already exists`);
  }

  // Real poster/overview/rating from TMDB, by exact title - only for
  // movie events, and never allowed to block event creation: a missing
  // key or a title TMDB doesn't have just leaves these fields null.
  let posterUrl: string | null = null;
  let tmdbBackdropUrl: string | null = null;
  let overview: string | null = null;
  let tmdbRating: number | null = null;
  let tmdbVoteCount: number | null = null;
  let tmdbPopularity: number | null = null;
  let tmdbGenres: string | null = null;
  let runtimeMinutes: number | null = null;
  let releaseDate: string | null = null;
  let tagline: string | null = null;
  let tmdbCastJson: string | null = null;
  let tmdbDirectorName: string | null = null;
  let tmdbDirectorPhotoUrl: string | null = null;
  let tmdbOriginalTitle: string | null = null;
  let tmdbOriginalLanguage: string | null = null;
  let tmdbStatus: string | null = null;
  let tmdbImdbId: string | null = null;
  if (category === 'movie') {
    try {
      const tmdb = await searchMovie(name);
      if (tmdb) {
        posterUrl = tmdb.posterUrl;
        tmdbBackdropUrl = tmdb.backdropUrl;
        overview = tmdb.overview;
        tmdbRating = tmdb.rating;
        tmdbVoteCount = tmdb.voteCount;
        tmdbPopularity = tmdb.popularity;
        tmdbGenres = tmdb.genres;
        runtimeMinutes = tmdb.runtimeMinutes;
        releaseDate = tmdb.releaseDate;
        tagline = tmdb.tagline;
        tmdbCastJson = tmdb.cast.length ? JSON.stringify(tmdb.cast) : null;
        tmdbDirectorName = tmdb.directorName;
        tmdbDirectorPhotoUrl = tmdb.directorPhotoUrl;
        tmdbOriginalTitle = tmdb.originalTitle;
        tmdbOriginalLanguage = tmdb.originalLanguage;
        tmdbStatus = tmdb.status;
        tmdbImdbId = tmdb.imdbId;
      }
    } catch (err) {
      if (!(err instanceof TmdbNotConfiguredError)) {
        console.error('[createEvent] TMDB lookup failed, continuing without poster/overview:', err);
      }
    }
  }

  let event: Event;
  try {
    event = await prisma.event.create({
      data: {
        eventCode,
        name,
        venue,
        city: city ?? null,
        description: description ?? null,
        category,
        dateTime,
        price,
        seatsAvailable,
        posterUrl,
        tmdbBackdropUrl,
        overview,
        tmdbRating,
        tmdbVoteCount,
        tmdbPopularity,
        tmdbGenres,
        runtimeMinutes,
        releaseDate,
        tagline,
        tmdbCastJson,
        tmdbDirectorName,
        tmdbDirectorPhotoUrl,
        tmdbOriginalTitle,
        tmdbOriginalLanguage,
        tmdbStatus,
        tmdbImdbId,
      },
    });
  } catch (err) {
    throwDuplicateEventCodeError(err, eventCode);
  }

  // Movie and sports events get a 3D-seat-map-ready seat layout generated
  // up front, sized to seatsAvailable - every other category has no Seat
  // rows at all and keeps the plain ticket-count booking flow.
  const blueprint = generateSeatLayout(category, seatsAvailable, price);
  if (blueprint) {
    await prisma.seat.createMany({
      data: blueprint.map((seat) => ({ ...seat, eventId: event.id })),
    });
  }

  return event;
}

export type EventSortOption = 'date-asc' | 'date-desc' | 'price-asc' | 'price-desc' | 'name';
const EVENT_SORT_OPTIONS: EventSortOption[] = ['date-asc', 'date-desc', 'price-asc', 'price-desc', 'name'];

export function isEventSortOption(value: unknown): value is EventSortOption {
  return typeof value === 'string' && (EVENT_SORT_OPTIONS as string[]).includes(value);
}

/** Applied in the controller after a list/search fetch, so pagination
    slices a sorted array instead of fetching unsorted and sorting a page
    out of order. Soonest-first (the services' own default order) when no
    sort, or an unrecognized one, is given. */
export function sortEvents(events: Event[], sortBy: unknown): Event[] {
  const option = isEventSortOption(sortBy) ? sortBy : 'date-asc';
  const sorted = [...events];
  switch (option) {
    case 'date-desc':
      sorted.sort((a, b) => b.dateTime.getTime() - a.dateTime.getTime());
      break;
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'name':
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      sorted.sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
  }
  return sorted;
}

export async function listUpcomingEvents(): Promise<Event[]> {
  return prisma.event.findMany({
    where: { dateTime: { gt: new Date() } },
    orderBy: { dateTime: 'asc' },
  });
}

const MAX_FEATURED_EVENTS = 4;

/** Public, unauthenticated read for the homepage's featured-events strip -
    same soonest-first upcoming query as listUpcomingEvents, capped to a
    handful. No field restriction: an Event has nothing sensitive on it,
    the same rows are already visible to any logged-in user via the regular
    list endpoint, and this is exactly what a public event listing shows on
    any real ticketing site without requiring an account first.

    Deduplicates by title within category "movie" - a popular movie can
    have many showings (different theatres/times) clustered in the
    soonest-upcoming window, and without this a "featured" strip meant to
    showcase variety would just be the same movie repeated. Fetches the
    full upcoming list rather than a DB-level LIMIT, since the dedup has
    to happen before the cap is applied - fine at this app's scale (at
    most a few dozen rows), not something that needs a cleverer query. */
export async function listFeaturedEvents(): Promise<Event[]> {
  const upcoming = await prisma.event.findMany({
    where: { dateTime: { gt: new Date() } },
    orderBy: { dateTime: 'asc' },
  });

  const seenMovieTitles = new Set<string>();
  const featured: Event[] = [];
  for (const event of upcoming) {
    if (event.category === 'movie') {
      if (seenMovieTitles.has(event.name)) continue;
      seenMovieTitles.add(event.name);
    }
    featured.push(event);
    if (featured.length === MAX_FEATURED_EVENTS) break;
  }
  return featured;
}

export interface UpdateEventInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
  city?: unknown;
  description?: unknown;
  category?: unknown;
  dateTime?: unknown;
  price?: unknown;
  seatsAvailable?: unknown;
}

export async function updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError('Event not found');
  }

  const data: Record<string, string | number | Date | null> = {};
  if (input.eventCode !== undefined) data.eventCode = requireNonEmptyString(input.eventCode, 'eventCode');
  if (input.name !== undefined) data.name = requireNonEmptyString(input.name, 'name');
  if (input.venue !== undefined) data.venue = requireNonEmptyString(input.venue, 'venue');
  if (input.city !== undefined) data.city = optionalNonEmptyString(input.city, 'city') ?? null;
  if (input.description !== undefined) data.description = optionalNonEmptyString(input.description, 'description') ?? null;
  if (input.category !== undefined) data.category = requireNonEmptyString(input.category, 'category');
  if (input.dateTime !== undefined) data.dateTime = requireValidDate(input.dateTime, 'dateTime');
  if (input.price !== undefined) data.price = requireNonNegativeNumber(input.price, 'price');
  if (input.seatsAvailable !== undefined) {
    data.seatsAvailable = requireNonNegativeInteger(input.seatsAvailable, 'seatsAvailable');
  }

  if (typeof data.eventCode === 'string') {
    const conflict = await prisma.event.findUnique({ where: { eventCode: data.eventCode } });
    if (conflict && conflict.id !== id) {
      throw new ConflictError(`An event with event code "${data.eventCode}" already exists`);
    }
  }

  try {
    return await prisma.event.update({ where: { id }, data });
  } catch (err) {
    if (typeof data.eventCode === 'string') {
      throwDuplicateEventCodeError(err, data.eventCode);
    }
    throw err;
  }
}

export async function deleteEvent(id: string): Promise<void> {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError('Event not found');
  }

  try {
    await prisma.event.delete({ where: { id } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === PRISMA_FOREIGN_KEY_CONSTRAINT) {
      throw new ConflictError('This event has existing bookings and cannot be deleted');
    }
    throw err;
  }
}

export async function addSeats(id: string, seats: unknown): Promise<Event> {
  const seatsToAdd = requirePositiveInteger(seats, 'seats');

  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError('Event not found');
  }

  // Uses Prisma's atomic `increment` (translates to seatsAvailable =
  // seatsAvailable + N in SQL) rather than existing.seatsAvailable +
  // seatsToAdd, so two concurrent add-seats calls can't lose an update.
  return prisma.event.update({
    where: { id },
    data: { seatsAvailable: { increment: seatsToAdd } },
  });
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  city?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: string;
  maxPrice?: string;
}

function parseDateParam(value: string, field: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError(`${field} must be a valid ISO date-time string`);
  }
  return date;
}

function parseDateToParam(value: string): Date {
  const date = parseDateParam(value, 'dateTo');
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    date.setUTCHours(23, 59, 59, 999);
  }
  return date;
}

function parseNumberParam(value: string, field: string): number {
  const num = Number(value);
  if (Number.isNaN(num)) {
    throw new ValidationError(`${field} must be a number`);
  }
  return num;
}

export async function searchEvents(filters: EventSearchFilters): Promise<Event[]> {
  const { name, venue, city, category, dateFrom, dateTo, minPrice, maxPrice } = filters;

  const now = new Date();
  const requestedStart = dateFrom ? parseDateParam(dateFrom, 'dateFrom') : now;
  const dateTime: { gte: Date; lte?: Date } = {
    gte: requestedStart > now ? requestedStart : now,
  };
  if (dateTo) dateTime.lte = parseDateToParam(dateTo);

  const price: { gte?: number; lte?: number } = {};
  if (minPrice !== undefined) price.gte = parseNumberParam(minPrice, 'minPrice');
  if (maxPrice !== undefined) price.lte = parseNumberParam(maxPrice, 'maxPrice');

  return prisma.event.findMany({
    where: {
      ...(name && { name: { contains: name } }),
      ...(venue && { venue: { contains: venue } }),
      ...(city && { city: { contains: city } }),
      ...(category && { category: { contains: category } }),
      ...(Object.keys(dateTime).length > 0 && { dateTime }),
      ...(Object.keys(price).length > 0 && { price }),
    },
    orderBy: { dateTime: 'asc' },
  });
}

const DEFAULT_NEARBY_RADIUS_KM = 5;

export interface NearbyEventQuery {
  // Exact title match - set when picking a specific movie's other
  // showings (theatre picker). Omitted for a general "near you" browse.
  name?: unknown;
  category?: unknown;
  lat?: unknown;
  lng?: unknown;
  radiusKm?: unknown;
}

export type NearbyEvent = Event & { distanceKm: number };

function requireLatitude(value: unknown): number {
  if (value === undefined || value === null || value === '') throw new ValidationError('lat is required');
  const lat = parseNumberParam(String(value), 'lat');
  if (lat < -90 || lat > 90) throw new ValidationError('lat must be between -90 and 90');
  return lat;
}

function requireLongitude(value: unknown): number {
  if (value === undefined || value === null || value === '') throw new ValidationError('lng is required');
  const lng = parseNumberParam(String(value), 'lng');
  if (lng < -180 || lng > 180) throw new ValidationError('lng must be between -180 and 180');
  return lng;
}

/** Geotagged events within radiusKm (default 5) of the given point, nearest
    first - optionally narrowed to one exact title (e.g. other showings of
    the same movie) and/or one category. SQLite has no geo functions, so
    this pulls every future, geotagged candidate and filters/sorts by
    haversine distance in application code - fine at the scale of "events
    near one point," not something that needs a spatial index. */
export async function findNearbyEvents(query: NearbyEventQuery): Promise<NearbyEvent[]> {
  const name = query.name !== undefined ? requireNonEmptyString(query.name, 'name') : undefined;
  const category = query.category !== undefined ? requireNonEmptyString(query.category, 'category') : undefined;
  const lat = requireLatitude(query.lat);
  const lng = requireLongitude(query.lng);
  const radiusKm = query.radiusKm !== undefined ? parseNumberParam(String(query.radiusKm), 'radiusKm') : DEFAULT_NEARBY_RADIUS_KM;
  if (radiusKm <= 0) throw new ValidationError('radiusKm must be a positive number');

  const candidates = await prisma.event.findMany({
    where: {
      ...(name && { name }),
      ...(category && { category }),
      dateTime: { gt: new Date() },
      latitude: { not: null },
      longitude: { not: null },
    },
    orderBy: { dateTime: 'asc' },
  });

  return candidates
    .map((event) => ({
      ...event,
      distanceKm: haversineDistanceKm(lat, lng, event.latitude as number, event.longitude as number),
    }))
    .filter((event) => event.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/** The seat map for one event - empty for any category that never got one
    generated (anything but movie/sports), not an error, since the frontend
    uses that to decide whether to render the 3D seat picker at all versus
    the plain ticket-count flow. */
export async function listSeatsForEvent(eventId: string): Promise<Seat[]> {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  return prisma.seat.findMany({
    where: { eventId },
    orderBy: [{ section: 'asc' }, { row: 'asc' }, { number: 'asc' }],
  });
}
