import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';

async function createEvent(overrides: Partial<{ seatsAvailable: number; price: number; dateTime: Date }> = {}) {
  return prisma.event.create({
    data: {
      eventCode: `BOOK-${Math.random().toString(36).slice(2)}`,
      name: 'Bookable Event',
      venue: 'Venue',
      category: 'concert',
      dateTime: overrides.dateTime ?? new Date('2027-01-01T00:00:00.000Z'),
      price: overrides.price ?? 20,
      seatsAvailable: overrides.seatsAvailable ?? 100,
    },
  });
}

describe('POST /api/events/:id/book', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('books tickets, decreasing seats and recording total price', async () => {
    const { token } = await createUserAndToken(Role.USER, 'buyer');
    const event = await createEvent({ seatsAvailable: 100, price: 25 });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ tickets: 3, totalPrice: 75, status: 'CONFIRMED' });

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(97);
  });

  it('rejects an unauthenticated request with 401', async () => {
    const event = await createEvent();
    const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it('rejects booking more tickets than seats available, leaving seats unchanged', async () => {
    const { token } = await createUserAndToken(Role.USER, 'buyer');
    const event = await createEvent({ seatsAvailable: 2 });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(400);
    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(2);
  });

  it('rejects a zero or negative ticket count with 400', async () => {
    const { token } = await createUserAndToken(Role.USER, 'buyer');
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 0 });

    expect(res.status).toBe(400);
  });

  it('rejects a non-integer ticket count with 400', async () => {
    const { token } = await createUserAndToken(Role.USER, 'buyer');
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1.5 });

    expect(res.status).toBe(400);
  });

  it('rejects booking an event that has already started', async () => {
    const { token } = await createUserAndToken(Role.USER, 'buyer');
    const event = await createEvent({ dateTime: new Date('2020-01-01T00:00:00.000Z') });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });

    expect(res.status).toBe(400);
  });

  it('returns 404 for a non-existent event', async () => {
    const { token } = await createUserAndToken(Role.USER, 'buyer');

    const res = await request(app)
      .post('/api/events/does-not-exist/book')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });

    expect(res.status).toBe(404);
  });

  it('never oversells seats when two bookings race for the last seat', async () => {
    const { token: tokenA } = await createUserAndToken(Role.USER, 'racer-a');
    const { token: tokenB } = await createUserAndToken(Role.USER, 'racer-b');
    const event = await createEvent({ seatsAvailable: 1 });

    const [resA, resB] = await Promise.all([
      request(app).post(`/api/events/${event.id}/book`).set('Authorization', `Bearer ${tokenA}`).send({ tickets: 1 }),
      request(app).post(`/api/events/${event.id}/book`).set('Authorization', `Bearer ${tokenB}`).send({ tickets: 1 }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 400]);

    const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(finalEvent?.seatsAvailable).toBe(0);
  });
});
