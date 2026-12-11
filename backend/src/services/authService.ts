import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ConflictError, UnauthorizedError, ValidationError } from '../utils/errors';
import { signToken } from '../utils/jwt';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const SALT_ROUNDS = 10;

export interface AuthResult {
  user: {
    id: string;
    email: string;
    role: Role;
  };
  token: string;
}

function assertValidCredentials(email: unknown, password: unknown): void {
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email)) {
    throw new ValidationError('A valid email is required');
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new ValidationError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
}

export async function register(email: string, password: string, role?: string): Promise<AuthResult> {
  assertValidCredentials(email, password);

  const requestedRole = role === 'ADMIN' ? Role.ADMIN : Role.USER;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: { email, passwordHash, role: requestedRole },
  });

  return {
    user: { id: user.id, email: user.email, role: user.role },
    token: signToken({ userId: user.id, role: user.role }),
  };
}

export async function login(email: string, password: string): Promise<AuthResult> {
  assertValidCredentials(email, password);

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new UnauthorizedError();
  }

  return {
    user: { id: user.id, email: user.email, role: user.role },
    token: signToken({ userId: user.id, role: user.role }),
  };
}
