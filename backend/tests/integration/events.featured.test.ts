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
});
