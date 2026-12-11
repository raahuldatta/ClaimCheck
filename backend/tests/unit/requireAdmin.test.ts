import { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { requireAdmin } from '../../src/middleware/requireAdmin';

function mockRes(): Response {
  return {} as Response;
}

describe('requireAdmin middleware', () => {
  it('calls next() with no error for an ADMIN user', () => {
    const req = { user: { userId: 'admin-1', role: Role.ADMIN } } as Request;
    const next = jest.fn();

    requireAdmin(req, mockRes(), next);

    expect(next).toHaveBeenCalledWith();
  });

  it('calls next() with a ForbiddenError for a USER', () => {
    const req = { user: { userId: 'user-1', role: Role.USER } } as Request;
    const next = jest.fn();

    requireAdmin(req, mockRes(), next);

    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 403 });
  });

  it('calls next() with a ForbiddenError when req.user is missing', () => {
    const req = {} as Request;
    const next = jest.fn();

    requireAdmin(req, mockRes(), next);

    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 403 });
  });
});
