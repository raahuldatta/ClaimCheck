import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';

async function createEvent() {
  return prisma.event.create({
    data: {
      eventCode: 'DEL-1',
      name: 'Deletable Event',
      venue: 'Venue',
      category: 'concert',
      dateTime: new Date('2027-01-01T00:00:00.000Z'),
      price: 20,
      seatsAvailable: 100,
    },
  });
}

describe('DELETE /api/events/:id', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows an admin to delete an event', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    const event = await createEvent();

    const res = await request(app).delete(`/api/events/${event.id}`).set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(204);
    const stillThere = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stillThere).toBeNull();
  });

  it('rejects a non-admin user with 403', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    const event = await createEvent();

    const res = await request(app).delete(`/api/events/${event.id}`).set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('returns 404 for a non-existent event', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app).delete('/api/events/does-not-exist').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  it('rejects deleting an event that has bookings with a clean 409 instead of crashing', async () => {
    const { token, userId } = await createUserAndToken(Role.ADMIN, 'admin');
    const event = await createEvent();
    await prisma.booking.create({
      data: { userId, eventId: event.id, tickets: 1, totalPrice: 20 },
    });

    const res = await request(app).delete(`/api/events/${event.id}`).set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(409);
    expect(res.body.error).toBeDefined();
  });
});
