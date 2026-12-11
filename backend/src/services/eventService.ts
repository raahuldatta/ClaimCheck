import { Event } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ConflictError, ValidationError } from '../utils/errors';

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

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: string;
  maxPrice?: string;
}

export async function searchEvents(filters: EventSearchFilters): Promise<Event[]> {
  const { name, venue, category, dateFrom, dateTo, minPrice, maxPrice } = filters;

  const dateTime: { gte?: Date; lte?: Date } = {};
  if (dateFrom) dateTime.gte = new Date(dateFrom);
  if (dateTo) dateTime.lte = new Date(dateTo);

  const price: { gte?: number; lte?: number } = {};
  if (minPrice !== undefined) price.gte = Number(minPrice);
  if (maxPrice !== undefined) price.lte = Number(maxPrice);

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
