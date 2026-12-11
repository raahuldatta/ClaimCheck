import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';

async function createEvent() {
  return prisma.event.create({
    data: {
      eventCode: 'ORIG-1',
      name: 'Original Name',
      venue: 'Original Venue',
      category: 'concert',
      dateTime: new Date('2027-01-01T00:00:00.000Z'),
      price: 20,
      seatsAvailable: 100,
    },
  });
}

describe('PUT /api/events/:id', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows an admin to update an event', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    const event = await createEvent();

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Name', price: 25 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Updated Name', price: 25, venue: 'Original Venue' });
  });

  it('rejects a non-admin user with 403', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    const event = await createEvent();

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Hacked' });

    expect(res.status).toBe(403);
  });

  it('returns 404 for a non-existent event', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .put('/api/events/does-not-exist')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Whatever' });

    expect(res.status).toBe(404);
  });

  it('rejects changing the event code to one that already exists on another event', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    const event = await createEvent();
    await prisma.event.create({
      data: {
        eventCode: 'TAKEN',
        name: 'Other Event',
        venue: 'Other Venue',
        category: 'sports',
        dateTime: new Date('2027-02-01T00:00:00.000Z'),
        price: 15,
        seatsAvailable: 50,
      },
    });

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ eventCode: 'TAKEN' });

    expect(res.status).toBe(409);
  });

  it('rejects an invalid price with 400', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    const event = await createEvent();

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ price: -1 });

    expect(res.status).toBe(400);
  });
});
