import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';

async function seedEvents() {
  await prisma.event.createMany({
    data: [
      {
        eventCode: 'ROCK-1',
        name: 'Rock Night',
        venue: 'City Arena',
        city: 'Mumbai',
        category: 'concert',
        dateTime: new Date('2027-03-01T20:00:00.000Z'),
        price: 40,
        seatsAvailable: 100,
      },
      {
        eventCode: 'JAZZ-1',
        name: 'Jazz Evening',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: new Date('2027-05-01T20:00:00.000Z'),
        price: 80,
        seatsAvailable: 50,
      },
      {
        eventCode: 'CONF-1',
        name: 'Tech Conference',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: new Date('2027-07-01T09:00:00.000Z'),
        price: 150,
        seatsAvailable: 500,
      },
    ],
  });
}

async function search(token: string, query: string) {
  return request(app).get(`/api/events/search${query}`).set('Authorization', `Bearer ${token}`);
}

describe('GET /api/events/search', () => {
  let token: string;

  beforeEach(async () => {
    await resetDb();
    ({ token } = await createUserAndToken(Role.USER, 'searcher'));
    await seedEvents();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects an unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/events/search');
    expect(res.status).toBe(401);
  });

  it('filters by name (case-insensitive, partial match)', async () => {
    const res = await search(token, '?name=rock');
    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['ROCK-1']);
  });

  it('filters by category', async () => {
    const res = await search(token, '?category=concert');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  it('filters by venue', async () => {
    const res = await search(token, '?venue=Blue Note');
    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['JAZZ-1']);
  });

  it('filters by city', async () => {
    const res = await search(token, '?city=Mumbai');
    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['ROCK-1']);
  });

  it('filters by price range', async () => {
    const res = await search(token, '?minPrice=50&maxPrice=100');
    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['JAZZ-1']);
  });

  it('filters by date range', async () => {
    const res = await search(token, '?dateFrom=2027-04-01&dateTo=2027-06-01');
    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['JAZZ-1']);
  });

  it('includes events later on the selected end date', async () => {
    const res = await search(token, '?dateTo=2027-05-01');

    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['ROCK-1', 'JAZZ-1']);
  });

  it('excludes past events from filtered results', async () => {
    await prisma.event.create({
      data: {
        eventCode: 'PAST-1',
        name: 'Past Rock Night',
        venue: 'Old Arena',
        city: 'Mumbai',
        category: 'concert',
        dateTime: new Date('2020-03-01T20:00:00.000Z'),
        price: 40,
        seatsAvailable: 100,
      },
    });

    const res = await search(token, '?category=concert');

    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['ROCK-1', 'JAZZ-1']);
  });

  it('combines multiple filters with AND semantics', async () => {
    const res = await search(token, '?category=concert&minPrice=60');
    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['JAZZ-1']);
  });

  it('returns an empty array when nothing matches', async () => {
    const res = await search(token, '?name=nonexistent');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('rejects a non-numeric minPrice with 400 instead of crashing', async () => {
    const res = await search(token, '?minPrice=abc');
    expect(res.status).toBe(400);
  });

  it('rejects a non-numeric maxPrice with 400 instead of crashing', async () => {
    const res = await search(token, '?maxPrice=abc');
    expect(res.status).toBe(400);
  });

  it('rejects an unparseable dateFrom with 400 instead of crashing', async () => {
    const res = await search(token, '?dateFrom=not-a-date');
    expect(res.status).toBe(400);
  });

  it('rejects an unparseable dateTo with 400 instead of crashing', async () => {
    const res = await search(token, '?dateTo=not-a-date');
    expect(res.status).toBe(400);
  });
});
