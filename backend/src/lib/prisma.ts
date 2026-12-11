import { PrismaClient } from '@prisma/client';

// A single shared client avoids exhausting SQLite's connection pool
// across route handlers and test files.
export const prisma = new PrismaClient();
