import dotenv from 'dotenv';
import path from 'path';

// Loaded before any test file imports app code, so the Prisma client
// singleton picks up the test database URL instead of the dev one.
dotenv.config({ path: path.resolve(__dirname, '../.env.test'), quiet: true });
