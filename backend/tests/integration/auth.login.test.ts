import request from 'supertest';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await resetDb();
    await request(app).post('/api/auth/register').send({
      email: 'carol@example.com',
      password: 'correct-password',
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('logs in with correct credentials and returns a token', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'carol@example.com',
      password: 'correct-password',
    });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('carol@example.com');
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('rejects an incorrect password with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'carol@example.com',
      password: 'wrong-password',
    });

    expect(res.status).toBe(401);
  });

  it('rejects a non-existent email with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'whatever1',
    });

    expect(res.status).toBe(401);
  });

  it('rejects a login request missing a password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'carol@example.com',
    });

    expect(res.status).toBe(400);
  });
});
