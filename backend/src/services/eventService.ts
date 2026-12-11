import { Event, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';
import { requirePositiveInteger } from '../utils/validation';

const PRISMA_FOREIGN_KEY_CONSTRAINT = 'P2003';

export interface CreateEventInput {
  eventCode: unknown;
  name: unknown;
  venue: unknown;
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
  const category = requireNonEmptyString(input.category, 'category');
  const dateTime = requireValidDate(input.dateTime, 'dateTime');
  const price = requireNonNegativeNumber(input.price, 'price');
  const seatsAvailable = requireNonNegativeInteger(input.seatsAvailable, 'seatsAvailable');

  const existing = await prisma.event.findUnique({ where: { eventCode } });
  if (existing) {
    throw new ConflictError(`An event with event code "${eventCode}" already exists`);
  }

  return prisma.event.create({
    data: { eventCode, name, venue, category, dateTime, price, seatsAvailable },
  });
}

export async function listUpcomingEvents(): Promise<Event[]> {
  return prisma.event.findMany({
    where: { dateTime: { gt: new Date() } },
    orderBy: { dateTime: 'asc' },
  });
}

export interface UpdateEventInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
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

  const data: Record<string, string | number | Date> = {};
  if (input.eventCode !== undefined) data.eventCode = requireNonEmptyString(input.eventCode, 'eventCode');
  if (input.name !== undefined) data.name = requireNonEmptyString(input.name, 'name');
  if (input.venue !== undefined) data.venue = requireNonEmptyString(input.venue, 'venue');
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

  return prisma.event.update({ where: { id }, data });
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

function parseNumberParam(value: string, field: string): number {
  const num = Number(value);
  if (Number.isNaN(num)) {
    throw new ValidationError(`${field} must be a number`);
  }
  return num;
}

export async function searchEvents(filters: EventSearchFilters): Promise<Event[]> {
  const { name, venue, category, dateFrom, dateTo, minPrice, maxPrice } = filters;

  const dateTime: { gte?: Date; lte?: Date } = {};
  if (dateFrom) dateTime.gte = parseDateParam(dateFrom, 'dateFrom');
  if (dateTo) dateTime.lte = parseDateParam(dateTo, 'dateTo');

  const price: { gte?: number; lte?: number } = {};
  if (minPrice !== undefined) price.gte = parseNumberParam(minPrice, 'minPrice');
  if (maxPrice !== undefined) price.lte = parseNumberParam(maxPrice, 'maxPrice');

  return prisma.event.findMany({
    where: {
      ...(name && { name: { contains: name } }),
      ...(venue && { venue: { contains: venue } }),
      ...(category && { category: { contains: category } }),
      ...(Object.keys(dateTime).length > 0 && { dateTime }),
      ...(Object.keys(price).length > 0 && { price }),
    },
    orderBy: { dateTime: 'asc' },
  });
}
