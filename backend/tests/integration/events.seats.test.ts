import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';
import { generateSeatLayout } from '../../src/lib/seatLayout';

async function createEvent(overrides: Partial<{ category: string; price: number; seatsAvailable: number }> = {}) {
  const category = overrides.category ?? 'movie';
  const price = overrides.price ?? 400;
  const seatsAvailable = overrides.seatsAvailable ?? 30;

  const event = await prisma.event.create({
    data: {
      eventCode: `SEAT-${Math.random().toString(36).slice(2)}`,
      name: 'Seated Event',
      venue: 'Venue',
      category,
      dateTime: new Date('2027-01-01T00:00:00.000Z'),
      price,
      seatsAvailable,
    },
  });

  // Mirrors what eventService.createEvent does for movie/sports events -
  // these fixtures bypass the service layer (like every other test file's
  // createEvent helper), so the seat-generation side effect has to be
  // reproduced here explicitly.
  const blueprint = generateSeatLayout(category, seatsAvailable, price);
  if (blueprint) {
    await prisma.seat.createMany({ data: blueprint.map((seat) => ({ ...seat, eventId: event.id })) });
  }

  return event;
}

describe('GET /api/events/:id/seats', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('requires authentication', async () => {
    const event = await createEvent();
    const res = await request(app).get(`/api/events/${event.id}/seats`);
    expect(res.status).toBe(401);
  });

  it('returns a generated seat map for a movie event, sorted by row then number', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    const event = await createEvent({ category: 'movie', seatsAvailable: 25 });

    const res = await request(app).get(`/api/events/${event.id}/seats`).set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(25);
    expect(res.body.every((s: { status: string }) => s.status === 'AVAILABLE')).toBe(true);
    expect(res.body[0]).toMatchObject({ row: 'A', number: 1, section: null });
  });

  it('returns a generated seat map for a sports event, with sections', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    const event = await createEvent({ category: 'sports', seatsAvailable: 100 });

    const res = await request(app).get(`/api/events/${event.id}/seats`).set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(100);
    expect(res.body.some((s: { section: string | null }) => s.section !== null)).toBe(true);
  });

  it('returns an empty list for a category with no seat map (e.g. theatre)', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    const event = await createEvent({ category: 'theatre' });

    const res = await request(app).get(`/api/events/${event.id}/seats`).set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('returns 404 for a non-existent event', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    const res = await request(app).get('/api/events/does-not-exist/seats').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});
