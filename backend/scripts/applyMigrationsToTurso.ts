/**
 * Applies every migration.sql file under prisma/migrations, in order,
 * directly to a remote libSQL/Turso database via @libsql/client.
 *
 * Why this exists: Prisma's own `migrate deploy`/`db push` reject any
 * datasource URL that isn't a local "file:" path when the schema's
 * provider is "sqlite" (P1012 - "the URL must start with the protocol
 * file:"), even though the app's own runtime client (src/lib/prisma.ts,
 * via @prisma/adapter-libsql) talks to Turso over the same libSQL
 * protocol just fine. The CLI's validation and the driver adapter's
 * capability are simply out of sync in this Prisma version - this script
 * is the workaround, and the one place a future schema change needs to
 * also be applied when deploying to Turso.
 *
 * Usage:
 *   TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... \
 *     npx tsx scripts/applyMigrationsToTurso.ts
 */
import fs from 'fs';
import path from 'path';
import { createClient } from '@libsql/client';

async function main() {
  const url = process.env.TURSO_DATABASE_URL ?? process.env.DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url) {
    throw new Error('Set TURSO_DATABASE_URL (or DATABASE_URL) to a libsql:// connection string.');
  }

  const client = createClient({ url, authToken });
  const migrationsDir = path.resolve(__dirname, '../prisma/migrations');
  const folders = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const folder of folders) {
    const sqlPath = path.join(migrationsDir, folder, 'migration.sql');
    if (!fs.existsSync(sqlPath)) continue;

    const sql = fs.readFileSync(sqlPath, 'utf-8');
    const statements = sql
      .split(';')
      .map((statement) => statement.trim())
      .filter(Boolean);

    console.log(`Applying ${folder} (${statements.length} statement(s))...`);
    for (const statement of statements) {
      await client.execute(statement);
    }
  }

  console.log(`Done - applied ${folders.length} migration(s) to ${url}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
