import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';

const USER_LAT = 17.3843;
const USER_LNG = 78.4583;

async function seedShowings() {
  await prisma.event.createMany({
    data: [
      {
        eventCode: 'MOVI-NEAR-1',
        name: 'Test Movie',
        venue: 'Theatre A',
        city: 'Hyderabad',
        category: 'movie',
        dateTime: new Date('2027-01-20T15:00:00.000Z'),
        price: 300,
        seatsAvailable: 100,
        latitude: USER_LAT + 0.01, // ~1.1km away
        longitude: USER_LNG,
      },
      {
        eventCode: 'MOVI-NEAR-2',
        name: 'Test Movie',
        venue: 'Theatre B',
        city: 'Hyderabad',
        category: 'movie',
        dateTime: new Date('2027-01-20T18:00:00.000Z'),
        price: 350,
        seatsAvailable: 80,
        latitude: USER_LAT + 0.03, // ~3.3km away
        longitude: USER_LNG,
      },
      {
        eventCode: 'MOVI-FAR-1',
        name: 'Test Movie',
        venue: 'Theatre C',
        city: 'Hyderabad',
        category: 'movie',
        dateTime: new Date('2027-01-20T20:00:00.000Z'),
        price: 400,
        seatsAvailable: 50,
        latitude: USER_LAT + 0.1, // ~11km away - outside the default 5km radius
        longitude: USER_LNG,
      },
      {
        eventCode: 'MOVI-OTHER-1',
        name: 'A Different Movie',
        venue: 'Theatre A',
        city: 'Hyderabad',
        category: 'movie',
        dateTime: new Date('2027-01-20T15:00:00.000Z'),
        price: 300,
        seatsAvailable: 100,
        latitude: USER_LAT,
        longitude: USER_LNG,
      },
      {
        eventCode: 'MOVI-NO-COORDS-1',
        name: 'Test Movie',
        venue: 'Theatre D',
        city: 'Hyderabad',
        category: 'movie',
        dateTime: new Date('2027-01-20T21:00:00.000Z'),
        price: 300,
        seatsAvailable: 100,
      },
    ],
  });
}

describe('GET /api/events/nearby', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/api/events/nearby').query({ name: 'Test Movie', lat: USER_LAT, lng: USER_LNG });
    expect(res.status).toBe(401);
  });

  it('returns only showings of the named movie within the default 5km radius, nearest first', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedShowings();

    const res = await request(app)
      .get('/api/events/nearby')
      .set('Authorization', `Bearer ${token}`)
      .query({ name: 'Test Movie', lat: USER_LAT, lng: USER_LNG });

    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['MOVI-NEAR-1', 'MOVI-NEAR-2']);
    expect(res.body[0].distanceKm).toBeLessThan(res.body[1].distanceKm);
  });

  it('respects a custom radiusKm', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedShowings();

    const res = await request(app)
      .get('/api/events/nearby')
      .set('Authorization', `Bearer ${token}`)
      .query({ name: 'Test Movie', lat: USER_LAT, lng: USER_LNG, radiusKm: 20 });

    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'MOVI-NEAR-1',
      'MOVI-NEAR-2',
      'MOVI-FAR-1',
    ]);
  });

  it('returns geotagged events of any title or category when name is omitted (general "near you" browse)', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedShowings();

    const res = await request(app)
      .get('/api/events/nearby')
      .set('Authorization', `Bearer ${token}`)
      .query({ lat: USER_LAT, lng: USER_LNG });

    expect(res.status).toBe(200);
    expect(res.body.map((e: { eventCode: string }) => e.eventCode).sort()).toEqual(
      ['MOVI-NEAR-1', 'MOVI-NEAR-2', 'MOVI-OTHER-1'].sort(),
    );
  });

  it('requires lat and lng', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');

    const res = await request(app).get('/api/events/nearby').set('Authorization', `Bearer ${token}`).query({});

    expect(res.status).toBe(400);
  });

  it('rejects an out-of-range latitude', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');

    const res = await request(app)
      .get('/api/events/nearby')
      .set('Authorization', `Bearer ${token}`)
      .query({ name: 'Test Movie', lat: 999, lng: USER_LNG });

    expect(res.status).toBe(400);
  });
});
