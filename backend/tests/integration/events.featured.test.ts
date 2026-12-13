import request from 'supertest';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';

async function createEvent(overrides: Partial<Parameters<typeof prisma.event.create>[0]['data']> = {}) {
  return prisma.event.create({
    data: {
      eventCode: `CODE-${Math.random().toString(36).slice(2)}`,
      name: 'Some Event',
      venue: 'Some Venue',
      category: 'concert',
      dateTime: new Date('2027-01-01T10:00:00.000Z'),
      price: 10,
      seatsAvailable: 100,
      ...overrides,
    },
  });
}

describe('GET /api/public/events/featured', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns upcoming events with no Authorization header', async () => {
    await createEvent({ eventCode: 'FUTURE-SOON', name: 'Soon', dateTime: new Date('2027-01-01T00:00:00.000Z') });

    const res = await request(app).get('/api/public/events/featured');

    expect(res.status).toBe(200);
    expect(res.body.map((e: { name: string }) => e.name)).toEqual(['Soon']);
  });

  it('excludes events that have already started', async () => {
    await createEvent({ eventCode: 'PAST', name: 'Old News', dateTime: new Date('2020-01-01T00:00:00.000Z') });

    const res = await request(app).get('/api/public/events/featured');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('caps the response at 4 events, soonest first', async () => {
    for (let i = 0; i < 6; i += 1) {
      await createEvent({
        eventCode: `MANY-${i}`,
        name: `Event ${i}`,
        dateTime: new Date(2027, 0, i + 1),
      });
    }

    const res = await request(app).get('/api/public/events/featured');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(4);
    expect(res.body.map((e: { name: string }) => e.name)).toEqual(['Event 0', 'Event 1', 'Event 2', 'Event 3']);
  });

  it('shows only the soonest showing of a movie, not every theatre/showtime as a separate slot', async () => {
    await createEvent({
      eventCode: 'MOVIE-SOONEST',
      name: 'Avengers: Doomsday',
      category: 'movie',
      dateTime: new Date('2027-01-01T00:00:00.000Z'),
    });
    await createEvent({
      eventCode: 'MOVIE-LATER-1',
      name: 'Avengers: Doomsday',
      category: 'movie',
      dateTime: new Date('2027-01-02T00:00:00.000Z'),
    });
    await createEvent({
      eventCode: 'MOVIE-LATER-2',
      name: 'Avengers: Doomsday',
      category: 'movie',
      dateTime: new Date('2027-01-03T00:00:00.000Z'),
    });
    await createEvent({ eventCode: 'CONCERT-1', name: 'A Concert', dateTime: new Date('2027-01-04T00:00:00.000Z') });
    await createEvent({ eventCode: 'CONCERT-2', name: 'Another Concert', dateTime: new Date('2027-01-05T00:00:00.000Z') });

    const res = await request(app).get('/api/public/events/featured');

    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'MOVIE-SOONEST',
      'CONCERT-1',
      'CONCERT-2',
    ]);
  });

  it('does not deduplicate non-movie categories that happen to share a name', async () => {
    await createEvent({ eventCode: 'DERBY-1', name: 'City Derby', category: 'sports', dateTime: new Date('2027-01-01T00:00:00.000Z') });
    await createEvent({ eventCode: 'DERBY-2', name: 'City Derby', category: 'sports', dateTime: new Date('2027-01-02T00:00:00.000Z') });

    const res = await request(app).get('/api/public/events/featured');

    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['DERBY-1', 'DERBY-2']);
  });
});
