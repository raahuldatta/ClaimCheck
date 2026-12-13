export type Role = 'USER' | 'ADMIN';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  email: string;
  role: Role;
  emailVerified: boolean;
}

export interface TmdbCastMember {
  name: string;
  character: string | null;
  profileUrl: string | null;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  // Real TMDB (The Movie Database) metadata - only ever set for category
  // "movie", and null when TMDB has no match or isn't configured.
  posterUrl: string | null;
  tmdbBackdropUrl?: string | null;
  overview: string | null;
  tmdbRating: number | null;
  tmdbVoteCount?: number | null;
  tmdbPopularity?: number | null;
  tmdbGenres: string | null;
  runtimeMinutes: number | null;
  releaseDate: string | null;
  tagline: string | null;
  tmdbCastJson?: string | null;
  tmdbDirectorName?: string | null;
  tmdbDirectorPhotoUrl?: string | null;
  tmdbOriginalTitle?: string | null;
  tmdbOriginalLanguage?: string | null;
  tmdbStatus?: string | null;
  tmdbImdbId?: string | null;
  // Short, organizer-written blurb for any non-movie category.
  description: string | null;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

export interface NearbyShowing extends Event {
  distanceKm: number;
}

export type SeatTier = 'standard' | 'premium';
export type SeatStatus = 'AVAILABLE' | 'BOOKED';

export interface Seat {
  id: string;
  eventId: string;
  section: string | null;
  row: string;
  number: number;
  tier: SeatTier;
  price: number;
  status: SeatStatus;
  bookingId: string | null;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  event: Event;
}

export interface PaginatedEvents {
  items: Event[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface EventSearchParams {
  name?: string;
  venue?: string;
  city?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface TmdbMovieRegion {
  code: string;
  name: string;
  nativeName: string;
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

export interface AskAiResponse {
  reply: string;
  filters: EventSearchParams;
  events: Event[];
  suggestedEvents?: SuggestedEvent[];
  webAnswer?: string | null;
  webResults?: WebSearchSource[];
  webSearchError?: string;
  interpretationError?: string;
}

export interface SuggestedEvent {
  name: string;
  venue: string;
  category: string | null;
}

export interface WebSearchSource {
  title: string;
  url: string;
  domain: string;
  content: string;
  publishedDate: string | null;
}
