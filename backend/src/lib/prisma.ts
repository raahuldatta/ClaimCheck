import path from 'path';
import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';

/** A relative "file:" DATABASE_URL (the local-dev/test default) needs to
    resolve to the same path the Prisma CLI's migrate commands use, which
    is relative to prisma/schema.prisma - not to wherever the process
    happens to be run from. The libSQL client has no notion of that
    convention on its own, so relative file paths are anchored here
    explicitly. A remote Turso URL ("libsql://...") or an already-absolute
    path is passed through unchanged. */
function resolveDatabaseUrl(raw: string): string {
  if (!raw.startsWith('file:')) return raw;

  const filePath = raw.slice('file:'.length);
  if (path.isAbsolute(filePath)) return raw;

  return `file:${path.resolve(__dirname, '../../prisma', filePath)}`;
}

// A single shared client avoids exhausting the connection pool across
// route handlers and test files. Uses the libSQL driver adapter so the
// exact same code path works against a local SQLite file (every
// environment except production Vercel) and a remote Turso database (a
// "libsql://..." URL plus an auth token) - Vercel's serverless functions
// have an ephemeral filesystem that can't hold a local SQLite file.
// Vercel's Turso marketplace integration names its own env vars
// (TURSO_DATABASE_URL) rather than the generic DATABASE_URL local dev
// uses - support both so the same code runs in every environment.
const adapter = new PrismaLibSql({
  url: resolveDatabaseUrl(process.env.DATABASE_URL ?? process.env.TURSO_DATABASE_URL ?? 'file:./dev.db'),
  authToken: process.env.TURSO_AUTH_TOKEN,
});

export const prisma = new PrismaClient({ adapter });
