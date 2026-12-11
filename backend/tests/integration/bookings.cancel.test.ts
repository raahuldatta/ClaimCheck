import request from 'supertest';
import { Role, BookingStatus } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';

async function createEvent(dateTime: Date, seatsAvailable = 100) {
  return prisma.event.create({
    data: {
      eventCode: `CANCEL-${Math.random().toString(36).slice(2)}`,
      name: 'Event',
      venue: 'Venue',
      category: 'concert',
      dateTime,
      price: 20,
      seatsAvailable,
    },
  });
}

describe('POST /api/bookings/:id/cancel', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("cancels the user's own booking and returns the tickets to seatsAvailable", async () => {
    const { token, userId } = await createUserAndToken(Role.USER, 'owner');
    const event = await createEvent(new Date('2027-01-01T00:00:00.000Z'), 97);
    const booking = await prisma.booking.create({
      data: { userId, eventId: event.id, tickets: 3, totalPrice: 60 },
    });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CANCELLED');

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(100);
  });

  it("rejects cancelling another user's booking with 403", async () => {
    const { token: ownerToken, userId: ownerId } = await createUserAndToken(Role.USER, 'owner');
    const { token: intruderToken } = await createUserAndToken(Role.USER, 'intruder');
    const event = await createEvent(new Date('2027-01-01T00:00:00.000Z'));
    const booking = await prisma.booking.create({
      data: { userId: ownerId, eventId: event.id, tickets: 1, totalPrice: 20 },
    });
    void ownerToken;

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${intruderToken}`);

    expect(res.status).toBe(403);
  });

  it('returns 409 when cancelling an already-cancelled booking', async () => {
    const { token, userId } = await createUserAndToken(Role.USER, 'owner');
    const event = await createEvent(new Date('2027-01-01T00:00:00.000Z'));
    const booking = await prisma.booking.create({
      data: { userId, eventId: event.id, tickets: 1, totalPrice: 20, status: BookingStatus.CANCELLED },
    });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(409);
  });

  it('rejects cancelling a booking for an event that has already started', async () => {
    const { token, userId } = await createUserAndToken(Role.USER, 'owner');
    const event = await createEvent(new Date('2020-01-01T00:00:00.000Z'));
    const booking = await prisma.booking.create({
      data: { userId, eventId: event.id, tickets: 1, totalPrice: 20 },
    });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
  });

  it('returns 404 for a non-existent booking', async () => {
    const { token } = await createUserAndToken(Role.USER, 'owner');

    const res = await request(app)
      .post('/api/bookings/does-not-exist/cancel')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});
