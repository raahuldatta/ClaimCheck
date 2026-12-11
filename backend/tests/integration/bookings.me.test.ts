import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';

async function createEvent(eventCode: string) {
  return prisma.event.create({
    data: {
      eventCode,
      name: 'Event',
      venue: 'Venue',
      category: 'concert',
      dateTime: new Date('2027-01-01T00:00:00.000Z'),
      price: 20,
      seatsAvailable: 100,
    },
  });
}

describe('GET /api/bookings/me', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects an unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/bookings/me');
    expect(res.status).toBe(401);
  });

  it("returns only the logged-in user's bookings", async () => {
    const { token: tokenA, userId: userIdA } = await createUserAndToken(Role.USER, 'alice');
    const { userId: userIdB } = await createUserAndToken(Role.USER, 'bob');
    const event = await createEvent('ME-1');

    await prisma.booking.create({
      data: { userId: userIdA, eventId: event.id, tickets: 2, totalPrice: 40 },
    });
    await prisma.booking.create({
      data: { userId: userIdB, eventId: event.id, tickets: 1, totalPrice: 20 },
    });

    const res = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ tickets: 2, totalPrice: 40 });
  });

  it('returns an empty array when the user has no bookings', async () => {
    const { token } = await createUserAndToken(Role.USER, 'nobody');
    const res = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});
