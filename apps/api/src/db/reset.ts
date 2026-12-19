/** Drops everything in the database and re-applies migrations. Local development only. */
import pg from 'pg';
import { runMigrations } from './migrate';
import { isMain } from '../lib/is-main';

export async function resetDatabase(databaseUrl: string): Promise<void> {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE;');
    await client.query('CREATE SCHEMA public;');
  } finally {
    await client.end();
  }
  await runMigrations(databaseUrl);
}

if (isMain(import.meta.url, 'reset')) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to reset a production database');
  await resetDatabase(url);
  console.log('Database reset.');
}
