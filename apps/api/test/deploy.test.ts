import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { count } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { findMigrationsDir } from '../src/db/migrate';
import { users } from '../src/db/schema';
import { seedDemoIfEmpty } from '../src/db/seed-demo';
import { createUser, db, pool, truncateAll } from './helpers';

beforeEach(() => truncateAll());
afterAll(() => pool.end());

describe('findMigrationsDir', () => {
  it('finds apps/api/drizzle from the source file and from the compiled file', () => {
    const fromSource = findMigrationsDir(pathToFileURL(`${process.cwd()}/src/db/migrate.ts`).href);
    const fromDist = findMigrationsDir(pathToFileURL(`${process.cwd()}/dist/migrate.js`).href);
    expect(fromSource).toBe(fromDist);
    expect(existsSync(`${fromSource}/meta/_journal.json`)).toBe(true);
  });
});

describe('seedDemoIfEmpty', () => {
  const userCount = async () => (await db.select({ n: count() }).from(users))[0]?.n ?? 0;

  it('does nothing when switched off', async () => {
    expect(await seedDemoIfEmpty(db, false)).toBe('disabled');
    expect(await userCount()).toBe(0);
  });

  it('seeds an empty database', async () => {
    expect(await seedDemoIfEmpty(db, true)).toBe('seeded');
    expect(await userCount()).toBe(3);
  });

  it('never touches a database that already has users', async () => {
    await createUser('CANDIDATE', 'real.person@example.com');
    expect(await seedDemoIfEmpty(db, true)).toBe('skipped-not-empty');
    expect(await userCount()).toBe(1);
  });
});
