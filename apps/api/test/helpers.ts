import { sql } from 'drizzle-orm';
import supertest from 'supertest';
import { createApp } from '../src/app';
import { createDb, type Db } from '../src/db/client';
import { users } from '../src/db/schema';
import { hashPassword } from '../src/lib/crypto';
import { MemoryEmailService } from '../src/lib/email';

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres@localhost:5432/sera_test';

const { db, pool } = createDb(TEST_DATABASE_URL);
export { db, pool };

export async function truncateAll(database: Db = db) {
  await database.execute(sql`TRUNCATE users, skills, companies RESTART IDENTITY CASCADE`);
}

export function makeApp(opts: { rateLimit?: boolean } = {}) {
  const email = new MemoryEmailService();
  const app = createApp({
    db,
    email,
    webOrigin: 'http://localhost:5173',
    production: false,
    rateLimit: opts.rateLimit ?? false,
  });
  return { app, email, agent: () => supertest.agent(app) };
}

/** Pulls the token out of a link like http://localhost:5173/verify-email?token=abc */
export function tokenFromEmail(text: string | undefined): string {
  const match = text?.match(/token=([A-Za-z0-9_-]+)/);
  if (!match?.[1]) throw new Error(`No token in email: ${text}`);
  return match[1];
}

export async function createUser(
  role: 'CANDIDATE' | 'EMPLOYER' | 'ADMIN',
  email: string,
  password = 'secret123',
) {
  const [user] = await db
    .insert(users)
    .values({ email, role, name: `${role} user`, passwordHash: await hashPassword(password) })
    .returning();
  return user!;
}

export const validSignup = {
  role: 'CANDIDATE' as const,
  name: 'Hana Tesfaye',
  email: 'hana@example.com',
  password: 'secret123',
};
