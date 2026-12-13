import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ConflictError, ValidationError, UnauthorizedError } from '../utils/errors';
import { signToken } from '../utils/jwt';
import { generateToken, hashToken } from '../utils/tokens';
import { sendPasswordResetEmail, sendVerificationEmail } from '../lib/accountMail';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const SALT_ROUNDS = 10;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export interface AuthResult {
  user: {
    id: string;
    email: string;
    role: Role;
    emailVerified: boolean;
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

async function sendVerificationEmailSafely(email: string, rawToken: string): Promise<void> {
  try {
    await sendVerificationEmail(email, rawToken);
  } catch (error) {
    console.error('[auth] Failed to send verification email:', error);
  }
}

async function sendPasswordResetEmailSafely(email: string, rawToken: string): Promise<void> {
  try {
    await sendPasswordResetEmail(email, rawToken);
  } catch (error) {
    console.error('[auth] Failed to send password reset email:', error);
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
  const verificationToken = generateToken();
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      role: requestedRole,
      emailVerificationTokenHash: hashToken(verificationToken),
    },
  });
  await sendVerificationEmailSafely(user.email, verificationToken);

  return {
    user: { id: user.id, email: user.email, role: user.role, emailVerified: user.emailVerified },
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
    user: { id: user.id, email: user.email, role: user.role, emailVerified: user.emailVerified },
    token: signToken({ userId: user.id, role: user.role }),
  };
}

/** Always succeeds from the caller's point of view, whether or not the
    email belongs to an account - revealing that would let anyone probe
    which emails are registered. */
export async function requestPasswordReset(email: unknown): Promise<void> {
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email)) {
    throw new ValidationError('A valid email is required');
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return;

  const rawToken = generateToken();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetTokenHash: hashToken(rawToken),
      passwordResetExpiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    },
  });
  await sendPasswordResetEmailSafely(user.email, rawToken);
}

export async function resetPassword(token: unknown, newPassword: unknown): Promise<void> {
  if (typeof token !== 'string' || !token) {
    throw new ValidationError('A reset token is required');
  }
  if (typeof newPassword !== 'string' || newPassword.length < MIN_PASSWORD_LENGTH) {
    throw new ValidationError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  const user = await prisma.user.findUnique({ where: { passwordResetTokenHash: hashToken(token) } });
  if (!user || !user.passwordResetExpiresAt || user.passwordResetExpiresAt.getTime() < Date.now()) {
    throw new ValidationError('This reset link is invalid or has expired');
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, passwordResetTokenHash: null, passwordResetExpiresAt: null },
  });
}

export async function verifyEmail(token: unknown): Promise<void> {
  if (typeof token !== 'string' || !token) {
    throw new ValidationError('A verification token is required');
  }

  const user = await prisma.user.findUnique({ where: { emailVerificationTokenHash: hashToken(token) } });
  if (!user) {
    throw new ValidationError('This verification link is invalid or has expired');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, emailVerificationTokenHash: null },
  });
}

export async function resendVerificationEmail(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.emailVerified) return;

  const rawToken = generateToken();
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerificationTokenHash: hashToken(rawToken) },
  });
  await sendVerificationEmailSafely(user.email, rawToken);
}
