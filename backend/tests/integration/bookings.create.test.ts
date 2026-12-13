import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';
import { generateSeatLayout } from '../../src/lib/seatLayout';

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

async function createSeatedEvent(seatsAvailable = 10, price = 400) {
  const event = await prisma.event.create({
    data: {
      eventCode: `SEATBOOK-${Math.random().toString(36).slice(2)}`,
      name: 'Seated Movie',
      venue: 'Venue',
      category: 'movie',
      dateTime: new Date('2027-01-01T00:00:00.000Z'),
      price,
      seatsAvailable,
    },
  });
  const blueprint = generateSeatLayout('movie', seatsAvailable, price)!;
  await prisma.seat.createMany({ data: blueprint.map((seat) => ({ ...seat, eventId: event.id })) });
  const seats = await prisma.seat.findMany({ where: { eventId: event.id }, orderBy: [{ row: 'asc' }, { number: 'asc' }] });
  return { event, seats };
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

describe('POST /api/events/:id/book with seatIds (movie/sports seat picker)', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('books the specific selected seats, marking them BOOKED and pricing by seat', async () => {
    const { token } = await createUserAndToken(Role.USER, 'buyer');
    const { event, seats } = await createSeatedEvent(20, 400);
    const chosen = seats.slice(0, 2);

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seatIds: chosen.map((s) => s.id) });

    expect(res.status).toBe(201);
    expect(res.body.tickets).toBe(2);
    expect(res.body.totalPrice).toBe(chosen[0].price + chosen[1].price);

    const bookedSeats = await prisma.seat.findMany({ where: { id: { in: chosen.map((s) => s.id) } } });
    expect(bookedSeats.every((s) => s.status === 'BOOKED' && s.bookingId === res.body.id)).toBe(true);

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(18);
  });

  it('rejects a seat id that does not belong to this event with 404', async () => {
    const { token } = await createUserAndToken(Role.USER, 'buyer');
    const { event: eventA } = await createSeatedEvent(5, 400);
    const { seats: seatsB } = await createSeatedEvent(5, 400);

    const res = await request(app)
      .post(`/api/events/${eventA.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seatIds: [seatsB[0].id] });

    expect(res.status).toBe(404);
  });

  it('rejects an empty seatIds array with 400', async () => {
    const { token } = await createUserAndToken(Role.USER, 'buyer');
    const { event } = await createSeatedEvent(5, 400);

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seatIds: [] });

    expect(res.status).toBe(400);
  });

  it('never double-books a seat when two bookings race for the same seat', async () => {
    const { token: tokenA } = await createUserAndToken(Role.USER, 'racer-a');
    const { token: tokenB } = await createUserAndToken(Role.USER, 'racer-b');
    const { event, seats } = await createSeatedEvent(5, 400);
    const seatId = seats[0].id;

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ seatIds: [seatId] }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ seatIds: [seatId] }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);

    const finalSeat = await prisma.seat.findUnique({ where: { id: seatId } });
    expect(finalSeat?.status).toBe('BOOKED');

    const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(finalEvent?.seatsAvailable).toBe(4);
  });
});
