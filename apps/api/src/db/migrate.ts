/** Applies pending migrations from apps/api/drizzle. Run with `pnpm db:migrate` (or dist/migrate.js in production). */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDb } from './client';
import { syncSkillCatalog } from './skills-catalog';
import { isMain } from '../lib/is-main';

/**
 * The migrations folder is apps/api/drizzle. From the source file (src/db/migrate.ts) that is
 * two levels up; from the compiled file (dist/migrate.js) it is one level up.
 */
export function findMigrationsDir(moduleUrl: string = import.meta.url): string {
  const candidates = ['../../drizzle', '../drizzle'].map((rel) => fileURLToPath(new URL(rel, moduleUrl)));
  const found = candidates.find((dir) => existsSync(`${dir}/meta/_journal.json`));
  if (!found) throw new Error(`Migrations folder not found. Looked in: ${candidates.join(', ')}`);
  return found;
}

export async function runMigrations(databaseUrl: string): Promise<void> {
  const { db, pool } = createDb(databaseUrl);
  try {
    await migrate(db, { migrationsFolder: findMigrationsDir() });
    const added = await syncSkillCatalog(db);
    if (added > 0) console.log(`Added ${added} skills from the catalogue.`);
  } finally {
    await pool.end();
  }
}

if (isMain(import.meta.url, 'migrate')) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  await runMigrations(url);
  console.log('Migrations applied.');
}
