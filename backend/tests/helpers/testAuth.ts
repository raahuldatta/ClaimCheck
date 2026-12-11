import { Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../../src/lib/prisma';
import { signToken } from '../../src/utils/jwt';

/** Creates a persisted user of the given role and returns a bearer token for it. */
export async function createUserAndToken(role: Role, emailPrefix: string): Promise<{ userId: string; token: string }> {
  const user = await prisma.user.create({
    data: {
      email: `${emailPrefix}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
      passwordHash: await bcrypt.hash('password123', 4),
      role,
    },
  });

  return { userId: user.id, token: signToken({ userId: user.id, role: user.role }) };
}
