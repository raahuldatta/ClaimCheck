import { NextFunction, Request, Response } from 'express';
import { Role } from '@prisma/client';
import { ForbiddenError } from '../utils/errors';

/** Must run after `authenticate`, which populates req.user. */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== Role.ADMIN) {
    next(new ForbiddenError('This action requires an admin account'));
    return;
  }
  next();
}
