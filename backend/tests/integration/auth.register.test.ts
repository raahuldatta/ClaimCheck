import request from 'supertest';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';

describe('POST /api/auth/register', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers a new user and returns a token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'alice@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(res.body.user.id).toBeDefined();
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('ignores a requested admin role and prevents that account from using admin endpoints', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'admin@example.com',
      password: 'password123',
      role: 'ADMIN',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('USER');

    const adminAction = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${res.body.token}`)
      .send({});

    expect(adminAction.status).toBe(403);
  });

  it('rejects registration with a missing email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      password: 'password123',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it('rejects registration with a password shorter than 6 characters', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'bob@example.com',
      password: '123',
    });

    expect(res.status).toBe(400);
  });

  it('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send({
      email: 'dupe@example.com',
      password: 'password123',
    });

    const res = await request(app).post('/api/auth/register').send({
      email: 'dupe@example.com',
      password: 'anotherPassword',
    });

    expect(res.status).toBe(409);
    expect(res.body.error).toBeDefined();
  });
});
