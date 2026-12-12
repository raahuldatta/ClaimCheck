import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';

const validEvent = {
  eventCode: 'ROCK-2027-01',
  name: 'Rock Fest',
  venue: 'City Arena',
  category: 'concert',
  dateTime: '2027-06-01T19:00:00.000Z',
  price: 49.99,
  seatsAvailable: 200,
};

describe('POST /api/events', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows an admin to create an event', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(validEvent);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      eventCode: validEvent.eventCode,
      name: validEvent.name,
      seatsAvailable: validEvent.seatsAvailable,
    });
    expect(res.body.id).toBeDefined();
  });

  it('accepts an optional city and persists it', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, city: 'Mumbai' });

    expect(res.status).toBe(201);
    expect(res.body.city).toBe('Mumbai');
  });

  it('defaults city to null when omitted', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(validEvent);

    expect(res.status).toBe(201);
    expect(res.body.city).toBeNull();
  });

  it('rejects an unauthenticated request with 401', async () => {
    const res = await request(app).post('/api/events').send(validEvent);
    expect(res.status).toBe(401);
  });

  it('rejects a non-admin user with 403', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(validEvent);

    expect(res.status).toBe(403);
  });

  it('rejects a duplicate event code with 409 and a clear error', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    await request(app).post('/api/events').set('Authorization', `Bearer ${token}`).send(validEvent);

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, name: 'Rock Fest 2' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/event code/i);
  });

  it('rejects missing required fields with 400', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, name: undefined });

    expect(res.status).toBe(400);
  });

  it('rejects a negative price with 400', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, price: -5 });

    expect(res.status).toBe(400);
  });

  it('rejects a negative seatsAvailable with 400', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, seatsAvailable: -1 });

    expect(res.status).toBe(400);
  });
});
