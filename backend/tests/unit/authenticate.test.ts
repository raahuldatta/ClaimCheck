import { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { authenticate } from '../../src/middleware/authenticate';
import { signToken } from '../../src/utils/jwt';

function mockRes(): Response {
  return {} as Response;
}

describe('authenticate middleware', () => {
  it('attaches req.user and calls next() for a valid token', () => {
    const token = signToken({ userId: 'user-1', role: Role.USER });
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const next = jest.fn();

    authenticate(req, mockRes(), next);

    expect(req.user).toMatchObject({ userId: 'user-1', role: Role.USER });
    expect(next).toHaveBeenCalledWith();
  });

  it('calls next() with an UnauthorizedError when the header is missing', () => {
    const req = { headers: {} } as Request;
    const next = jest.fn();

    authenticate(req, mockRes(), next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 401 });
  });

  it('calls next() with an UnauthorizedError for a malformed token', () => {
    const req = { headers: { authorization: 'Bearer not-a-real-token' } } as Request;
    const next = jest.fn();

    authenticate(req, mockRes(), next);

    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 401 });
  });
});
