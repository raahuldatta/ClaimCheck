import { prisma } from '../../src/lib/prisma';

/** Clears all tables between tests, respecting foreign key order. */
export async function resetDb(): Promise<void> {
  await prisma.seat.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
