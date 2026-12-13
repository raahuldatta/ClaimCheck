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

describe('Event list pagination', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('GET /api/events without ?page returns the plain array (back-compat)', async () => {
    const { token } = await createUserAndToken(Role.USER, 'viewer');
    await createEvent({ eventCode: 'A', name: 'A', dateTime: new Date('2027-01-01T00:00:00.000Z') });

    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('GET /api/events?page=1&pageSize=2 returns a paginated page, soonest first', async () => {
    const { token } = await createUserAndToken(Role.USER, 'viewer');
    await createEvent({ eventCode: 'C', name: 'Third', dateTime: new Date('2027-03-01T00:00:00.000Z') });
    await createEvent({ eventCode: 'A', name: 'First', dateTime: new Date('2027-01-01T00:00:00.000Z') });
    await createEvent({ eventCode: 'B', name: 'Second', dateTime: new Date('2027-02-01T00:00:00.000Z') });

    const page1 = await request(app)
      .get('/api/events')
      .query({ page: 1, pageSize: 2 })
      .set('Authorization', `Bearer ${token}`);

    expect(page1.status).toBe(200);
    expect(page1.body.total).toBe(3);
    expect(page1.body.totalPages).toBe(2);
    expect(page1.body.items.map((e: { name: string }) => e.name)).toEqual(['First', 'Second']);

    const page2 = await request(app)
      .get('/api/events')
      .query({ page: 2, pageSize: 2 })
      .set('Authorization', `Bearer ${token}`);

    expect(page2.body.items.map((e: { name: string }) => e.name)).toEqual(['Third']);
  });

  it('GET /api/events?page=1&sortBy=price-desc sorts before paginating', async () => {
    const { token } = await createUserAndToken(Role.USER, 'viewer');
    await createEvent({ eventCode: 'CHEAP', name: 'Cheap', price: 5 });
    await createEvent({ eventCode: 'PRICEY', name: 'Pricey', price: 50 });

    const res = await request(app)
      .get('/api/events')
      .query({ page: 1, sortBy: 'price-desc' })
      .set('Authorization', `Bearer ${token}`);

    expect(res.body.items.map((e: { name: string }) => e.name)).toEqual(['Pricey', 'Cheap']);
  });

  it('rejects an invalid page number', async () => {
    const { token } = await createUserAndToken(Role.USER, 'viewer');

    const res = await request(app)
      .get('/api/events')
      .query({ page: 0 })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
  });

  it('GET /api/events/search?page=1 also paginates filtered results', async () => {
    const { token } = await createUserAndToken(Role.USER, 'viewer');
    await createEvent({ eventCode: 'ROCK-1', name: 'Rock night', category: 'concert' });
    await createEvent({ eventCode: 'JAZZ-1', name: 'Jazz night', category: 'concert' });

    const res = await request(app)
      .get('/api/events/search')
      .query({ category: 'concert', page: 1, pageSize: 1 })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items).toHaveLength(1);
  });
});
