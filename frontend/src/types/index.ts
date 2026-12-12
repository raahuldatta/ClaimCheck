export type Role = 'USER' | 'ADMIN';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  email: string;
  role: Role;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  city: string | null;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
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

export interface AskAiResponse {
  reply: string;
  filters: EventSearchParams;
  events: Event[];
}
