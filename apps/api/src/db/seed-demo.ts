/**
 * Demo data for the live site, run on every API start in production.
 * Safe by design: it does nothing unless SEED_DEMO_DATA=true, and it only seeds a database
 * that has no users yet, so it can never wipe real accounts.
 */
import { count } from 'drizzle-orm';
import { isMain } from '../lib/is-main';
import { createDb, type Db } from './client';
import { users } from './schema';
import { seed } from './seed';

export type SeedDemoResult = 'disabled' | 'skipped-not-empty' | 'seeded';

export async function seedDemoIfEmpty(db: Db, enabled: boolean): Promise<SeedDemoResult> {
  if (!enabled) return 'disabled';
  const [row] = await db.select({ n: count() }).from(users);
  if ((row?.n ?? 0) > 0) return 'skipped-not-empty';
  await seed(db);
  return 'seeded';
}

if (isMain(import.meta.url, 'seed-demo')) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const { db, pool } = createDb(url);
  try {
    const result = await seedDemoIfEmpty(db, process.env.SEED_DEMO_DATA === 'true');
    const messages: Record<SeedDemoResult, string> = {
      disabled: 'Demo data: off (set SEED_DEMO_DATA=true to add it to an empty database).',
      'skipped-not-empty': 'Demo data: database already has users, nothing changed.',
      seeded: 'Demo data: added to the empty database.',
    };
    console.log(messages[result]);
  } finally {
    await pool.end();
  }
}
