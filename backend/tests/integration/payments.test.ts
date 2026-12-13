import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';
import { createFakeStripe } from '../helpers/fakeStripe';
import { setStripeClientForTesting } from '../../src/lib/stripe';

async function createEvent(overrides: Partial<Parameters<typeof prisma.event.create>[0]['data']> = {}) {
  return prisma.event.create({
    data: {
      eventCode: `CODE-${Math.random().toString(36).slice(2)}`,
      name: 'Some Concert',
      venue: 'Some Venue',
      category: 'concert',
      dateTime: new Date('2027-01-01T10:00:00.000Z'),
      price: 20,
      seatsAvailable: 10,
      ...overrides,
    },
  });
}

describe('Stripe Checkout payments', () => {
  let fake: ReturnType<typeof createFakeStripe>;

  beforeEach(async () => {
    await resetDb();
    fake = createFakeStripe();
    setStripeClientForTesting(fake.stripe);
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
  });

  afterAll(async () => {
    setStripeClientForTesting(null);
    await prisma.$disconnect();
  });

  describe('POST /api/events/:id/checkout-session', () => {
    it('creates a Checkout Session and returns its url', async () => {
      const { token } = await createUserAndToken(Role.USER, 'buyer');
      const event = await createEvent({ price: 25 });

      const res = await request(app)
        .post(`/api/events/${event.id}/checkout-session`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(200);
      expect(res.body.url).toEqual(expect.any(String));
      expect(fake.createSessionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          line_items: [expect.objectContaining({ quantity: 2 })],
        }),
      );
    });

    it('rejects more tickets than are available', async () => {
      const { token } = await createUserAndToken(Role.USER, 'buyer');
      const event = await createEvent({ seatsAvailable: 1 });

      const res = await request(app)
        .post(`/api/events/${event.id}/checkout-session`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 5 });

      expect(res.status).toBe(400);
    });

    it('404s for an unknown event', async () => {
      const { token } = await createUserAndToken(Role.USER, 'buyer');

      const res = await request(app)
        .post('/api/events/does-not-exist/checkout-session')
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/payments/checkout-session/:sessionId/confirm', () => {
    it('creates the booking once Stripe reports the session as paid', async () => {
      const { userId, token } = await createUserAndToken(Role.USER, 'buyer');
      const event = await createEvent({ price: 25, seatsAvailable: 10 });

      const checkout = await request(app)
        .post(`/api/events/${event.id}/checkout-session`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 2 });
      const sessionId = fake.createSessionMock.mock.results[0].value;
      const createdSessionId = (await sessionId).id;
      fake.markPaid(createdSessionId);

      const confirm = await request(app)
        .get(`/api/payments/checkout-session/${createdSessionId}/confirm`)
        .set('Authorization', `Bearer ${token}`);

      expect(confirm.status).toBe(200);
      expect(confirm.body.userId).toBe(userId);
      expect(confirm.body.tickets).toBe(2);
      expect(confirm.body.paymentReference).toBe(createdSessionId);

      const updatedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(updatedEvent.seatsAvailable).toBe(8);
      expect(checkout.status).toBe(200);
    });

    it('is idempotent - confirming twice returns the same booking, not two', async () => {
      const { token } = await createUserAndToken(Role.USER, 'buyer');
      const event = await createEvent();

      await request(app).post(`/api/events/${event.id}/checkout-session`).set('Authorization', `Bearer ${token}`).send({ tickets: 1 });
      const sessionId = (await fake.createSessionMock.mock.results[0].value).id;
      fake.markPaid(sessionId);

      const first = await request(app).get(`/api/payments/checkout-session/${sessionId}/confirm`).set('Authorization', `Bearer ${token}`);
      const second = await request(app).get(`/api/payments/checkout-session/${sessionId}/confirm`).set('Authorization', `Bearer ${token}`);

      expect(first.body.id).toBe(second.body.id);
      const bookingCount = await prisma.booking.count();
      expect(bookingCount).toBe(1);
    });

    it('rejects confirming a session that has not been paid', async () => {
      const { token } = await createUserAndToken(Role.USER, 'buyer');
      const event = await createEvent();

      await request(app).post(`/api/events/${event.id}/checkout-session`).set('Authorization', `Bearer ${token}`).send({ tickets: 1 });
      const sessionId = (await fake.createSessionMock.mock.results[0].value).id;

      const res = await request(app).get(`/api/payments/checkout-session/${sessionId}/confirm`).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
    });

    it("rejects confirming someone else's checkout session", async () => {
      const buyer = await createUserAndToken(Role.USER, 'buyer');
      const intruder = await createUserAndToken(Role.USER, 'intruder');
      const event = await createEvent();

      await request(app).post(`/api/events/${event.id}/checkout-session`).set('Authorization', `Bearer ${buyer.token}`).send({ tickets: 1 });
      const sessionId = (await fake.createSessionMock.mock.results[0].value).id;
      fake.markPaid(sessionId);

      const res = await request(app)
        .get(`/api/payments/checkout-session/${sessionId}/confirm`)
        .set('Authorization', `Bearer ${intruder.token}`);
      expect(res.status).toBe(403);
    });

    it('refunds automatically if the seats sold out while payment was processing', async () => {
      const { token } = await createUserAndToken(Role.USER, 'buyer');
      const event = await createEvent({ seatsAvailable: 1 });

      await request(app).post(`/api/events/${event.id}/checkout-session`).set('Authorization', `Bearer ${token}`).send({ tickets: 1 });
      const sessionId = (await fake.createSessionMock.mock.results[0].value).id;
      fake.markPaid(sessionId);

      // Someone else takes the last seat before this session is confirmed.
      await prisma.event.update({ where: { id: event.id }, data: { seatsAvailable: 0 } });

      const res = await request(app).get(`/api/payments/checkout-session/${sessionId}/confirm`).set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(409);
      expect(fake.refundCalls).toHaveLength(1);
    });
  });

  describe('POST /api/payments/webhook', () => {
    it('finalizes a booking from a signed checkout.session.completed event', async () => {
      const { token } = await createUserAndToken(Role.USER, 'buyer');
      const event = await createEvent();

      await request(app).post(`/api/events/${event.id}/checkout-session`).set('Authorization', `Bearer ${token}`).send({ tickets: 1 });
      const session = await fake.createSessionMock.mock.results[0].value;
      fake.markPaid(session.id);

      const webhookEvent = { type: 'checkout.session.completed', data: { object: fake.getSession(session.id) } };

      const res = await request(app)
        .post('/api/payments/webhook')
        .set('Content-Type', 'application/json')
        .set('stripe-signature', 'valid-signature')
        .send(JSON.stringify(webhookEvent));

      expect(res.status).toBe(200);
      const bookingCount = await prisma.booking.count();
      expect(bookingCount).toBe(1);
    });

    it('rejects a webhook with an invalid signature', async () => {
      const res = await request(app)
        .post('/api/payments/webhook')
        .set('Content-Type', 'application/json')
        .set('stripe-signature', 'wrong-signature')
        .send(JSON.stringify({ type: 'checkout.session.completed', data: { object: {} } }));

      expect(res.status).toBe(400);
    });
  });
});
