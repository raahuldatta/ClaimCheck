import request from 'supertest';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import * as accountMail from '../../src/lib/accountMail';

jest.mock('../../src/lib/accountMail');
const sendVerificationEmailMock = accountMail.sendVerificationEmail as jest.Mock;

describe('Email verification', () => {
  beforeEach(async () => {
    await resetDb();
    sendVerificationEmailMock.mockReset().mockResolvedValue(undefined);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers a new account as unverified and sends a verification email', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'new@example.com', password: 'password1' });

    expect(res.status).toBe(201);
    expect(res.body.user.emailVerified).toBe(false);
    expect(sendVerificationEmailMock).toHaveBeenCalledWith('new@example.com', expect.any(String));
  });

  it('verifies the account with the emailed token', async () => {
    await request(app).post('/api/auth/register').send({ email: 'verify@example.com', password: 'password1' });
    const token = sendVerificationEmailMock.mock.calls[0][1] as string;

    const verifyRes = await request(app).post('/api/auth/verify-email').send({ token });
    expect(verifyRes.status).toBe(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'verify@example.com' } });
    expect(user.emailVerified).toBe(true);
    expect(user.emailVerificationTokenHash).toBeNull();
  });

  it('rejects an invalid verification token', async () => {
    const res = await request(app).post('/api/auth/verify-email').send({ token: 'not-a-real-token' });
    expect(res.status).toBe(400);
  });

  it('lets a logged-in user request a new verification email', async () => {
    const register = await request(app).post('/api/auth/register').send({ email: 'resend@example.com', password: 'password1' });
    sendVerificationEmailMock.mockClear();

    const res = await request(app)
      .post('/api/auth/resend-verification')
      .set('Authorization', `Bearer ${register.body.token}`)
      .send();

    expect(res.status).toBe(200);
    expect(sendVerificationEmailMock).toHaveBeenCalledWith('resend@example.com', expect.any(String));
  });

  it('does not resend a verification email once the account is already verified', async () => {
    const register = await request(app).post('/api/auth/register').send({ email: 'already@example.com', password: 'password1' });
    const token = sendVerificationEmailMock.mock.calls[0][1] as string;
    await request(app).post('/api/auth/verify-email').send({ token });
    sendVerificationEmailMock.mockClear();

    const res = await request(app)
      .post('/api/auth/resend-verification')
      .set('Authorization', `Bearer ${register.body.token}`)
      .send();

    expect(res.status).toBe(200);
    expect(sendVerificationEmailMock).not.toHaveBeenCalled();
  });
});
