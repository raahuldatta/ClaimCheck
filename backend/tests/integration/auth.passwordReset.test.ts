import request from 'supertest';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import * as accountMail from '../../src/lib/accountMail';

jest.mock('../../src/lib/accountMail');
const sendPasswordResetEmailMock = accountMail.sendPasswordResetEmail as jest.Mock;

describe('Password reset', () => {
  beforeEach(async () => {
    await resetDb();
    sendPasswordResetEmailMock.mockReset().mockResolvedValue(undefined);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function requestReset(email: string): Promise<string> {
    const res = await request(app).post('/api/auth/forgot-password').send({ email });
    expect(res.status).toBe(200);
    return sendPasswordResetEmailMock.mock.calls[0][1] as string;
  }

  it('sends a reset email for a known account and the token resets the password', async () => {
    await request(app).post('/api/auth/register').send({ email: 'reset@example.com', password: 'original1' });

    const token = await requestReset('reset@example.com');
    expect(token).toEqual(expect.any(String));

    const resetRes = await request(app).post('/api/auth/reset-password').send({ token, password: 'newPassword1' });
    expect(resetRes.status).toBe(200);

    const loginOld = await request(app).post('/api/auth/login').send({ email: 'reset@example.com', password: 'original1' });
    expect(loginOld.status).toBe(401);

    const loginNew = await request(app).post('/api/auth/login').send({ email: 'reset@example.com', password: 'newPassword1' });
    expect(loginNew.status).toBe(200);
  });

  it('returns 200 without sending an email for an unknown account (no enumeration)', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@example.com' });

    expect(res.status).toBe(200);
    expect(sendPasswordResetEmailMock).not.toHaveBeenCalled();
  });

  it('rejects an invalid or already-used token', async () => {
    const res = await request(app).post('/api/auth/reset-password').send({ token: 'not-a-real-token', password: 'newPassword1' });
    expect(res.status).toBe(400);
  });

  it('rejects a token that has expired', async () => {
    await request(app).post('/api/auth/register').send({ email: 'expired@example.com', password: 'original1' });
    const token = await requestReset('expired@example.com');

    await prisma.user.update({
      where: { email: 'expired@example.com' },
      data: { passwordResetExpiresAt: new Date(Date.now() - 1000) },
    });

    const res = await request(app).post('/api/auth/reset-password').send({ token, password: 'newPassword1' });
    expect(res.status).toBe(400);
  });

  it('rejects a new password shorter than 6 characters', async () => {
    await request(app).post('/api/auth/register').send({ email: 'short@example.com', password: 'original1' });
    const token = await requestReset('short@example.com');

    const res = await request(app).post('/api/auth/reset-password').send({ token, password: '123' });
    expect(res.status).toBe(400);
  });

  it('cannot be reused once the password has been reset', async () => {
    await request(app).post('/api/auth/register').send({ email: 'onceonly@example.com', password: 'original1' });
    const token = await requestReset('onceonly@example.com');

    await request(app).post('/api/auth/reset-password').send({ token, password: 'newPassword1' });
    const reuse = await request(app).post('/api/auth/reset-password').send({ token, password: 'anotherPass1' });

    expect(reuse.status).toBe(400);
  });
});
