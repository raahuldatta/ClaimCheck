import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';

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

describe('GET /api/events', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects an unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('returns only upcoming events, ordered soonest-first', async () => {
    const { token } = await createUserAndToken(Role.USER, 'viewer');
    await createEvent({ eventCode: 'FUTURE-LATE', name: 'Later', dateTime: new Date('2027-12-01T00:00:00.000Z') });
    await createEvent({ eventCode: 'FUTURE-SOON', name: 'Soon', dateTime: new Date('2027-01-01T00:00:00.000Z') });
    await createEvent({ eventCode: 'PAST', name: 'Old News', dateTime: new Date('2020-01-01T00:00:00.000Z') });

    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.map((e: { name: string }) => e.name)).toEqual(['Soon', 'Later']);
  });
});
