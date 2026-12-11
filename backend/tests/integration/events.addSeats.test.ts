import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';

async function createEvent(seatsAvailable = 100) {
  return prisma.event.create({
    data: {
      eventCode: 'SEATS-1',
      name: 'Seats Event',
      venue: 'Venue',
      category: 'concert',
      dateTime: new Date('2027-01-01T00:00:00.000Z'),
      price: 20,
      seatsAvailable,
    },
  });
}

describe('POST /api/events/:id/add-seats', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows an admin to add seats to an event', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    const event = await createEvent(100);

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.seatsAvailable).toBe(150);
  });

  it('rejects a non-admin user with 403', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 10 });

    expect(res.status).toBe(403);
  });

  it('rejects a zero or negative seat count with 400', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 0 });

    expect(res.status).toBe(400);
  });

  it('rejects a non-integer seat count with 400', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 2.5 });

    expect(res.status).toBe(400);
  });

  it('returns 404 for a non-existent event', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events/does-not-exist/add-seats')
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 10 });

    expect(res.status).toBe(404);
  });
});
