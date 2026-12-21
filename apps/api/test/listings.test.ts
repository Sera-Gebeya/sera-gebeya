import { sql } from 'drizzle-orm';
import supertest from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { companies, listingSkills, listings, skills } from '../src/db/schema';
import { db, makeApp, pool, truncateAll } from './helpers';

beforeEach(() => truncateAll());
afterAll(() => pool.end());

/** A date relative to today in Addis Ababa, as YYYY-MM-DD. */
async function addisDate(offsetDays: number) {
  const r = await db.execute(
    sql`select to_char((now() at time zone 'Africa/Addis_Ababa')::date + ${offsetDays}::int, 'YYYY-MM-DD') as d`,
  );
  return (r.rows[0] as { d: string }).d;
}

async function setup() {
  const [verified, pending] = await db
    .insert(companies)
    .values([
      { name: 'Gebeta Labs', slug: 'gebeta-labs', verificationStatus: 'VERIFIED' },
      { name: 'Abay Logistics', slug: 'abay-logistics', verificationStatus: 'PENDING' },
    ])
    .returning();
  const base = {
    description: 'x',
    kind: 'JOB' as const,
    employmentType: 'FULL_TIME' as const,
    workMode: 'HYBRID' as const,
    experienceLevel: 'ZERO_TO_ONE' as const,
    salaryMin: 18000,
    salaryMax: 24000,
  };
  const today = await addisDate(0);
  const later = await addisDate(10);
  const past = await addisDate(-1);
  const rows = await db
    .insert(listings)
    .values([
      {
        ...base,
        companyId: verified!.id,
        title: 'Junior Data Analyst',
        location: 'Addis Ababa',
        deadline: later,
        status: 'LIVE',
        publishedAt: new Date(Date.now() - 1000),
      },
      {
        ...base,
        companyId: verified!.id,
        title: 'Site Engineer',
        location: 'Hawassa',
        deadline: today,
        status: 'LIVE',
        publishedAt: new Date(),
      },
      {
        ...base,
        companyId: verified!.id,
        title: 'Expired Analyst',
        location: 'Addis Ababa',
        deadline: past,
        status: 'LIVE',
        publishedAt: new Date(),
      },
      {
        ...base,
        companyId: verified!.id,
        title: 'Draft Analyst',
        location: 'Addis Ababa',
        deadline: later,
        status: 'DRAFT',
      },
      {
        ...base,
        companyId: pending!.id,
        title: 'Unverified Analyst',
        location: 'Bahir Dar',
        deadline: later,
        status: 'LIVE',
        publishedAt: new Date(),
      },
    ])
    .returning();
  const [sqlSkill, python, powerBi] = await db
    .insert(skills)
    .values([
      { name: 'SQL', slug: 'sql', category: 'Data' },
      { name: 'Python', slug: 'python', category: 'Data' },
      { name: 'Power BI', slug: 'power-bi', category: 'Data' },
    ])
    .returning();
  await db.insert(listingSkills).values([
    { listingId: rows[0]!.id, skillId: powerBi!.id, required: false },
    { listingId: rows[0]!.id, skillId: sqlSkill!.id, required: true },
    { listingId: rows[0]!.id, skillId: python!.id, required: true },
  ]);
}

describe('GET /api/v1/listings/latest', () => {
  it('returns open jobs from verified companies, newest first, without logging in', async () => {
    await setup();
    const { app } = makeApp();
    const res = await supertest(app).get('/api/v1/listings/latest').expect(200);
    expect(res.body.totalOpen).toBe(2);
    expect(res.body.listings.map((l: { title: string }) => l.title)).toEqual([
      'Site Engineer',
      'Junior Data Analyst',
    ]);
    const analyst = res.body.listings[1];
    expect(analyst.company).toEqual({ name: 'Gebeta Labs', slug: 'gebeta-labs' });
    expect(analyst.skills).toEqual(['Python', 'SQL', 'Power BI']); // required first
    expect(analyst.deadline).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(analyst).not.toHaveProperty('description');
  });

  it('filters by title and by location, ignoring case', async () => {
    await setup();
    const { app } = makeApp();
    const byTitle = await supertest(app).get('/api/v1/listings/latest?q=analyst').expect(200);
    expect(byTitle.body.listings.map((l: { title: string }) => l.title)).toEqual(['Junior Data Analyst']);
    expect(byTitle.body.totalOpen).toBe(2);
    const byPlace = await supertest(app).get('/api/v1/listings/latest?location=hawassa').expect(200);
    expect(byPlace.body.listings.map((l: { title: string }) => l.title)).toEqual(['Site Engineer']);
  });

  it('treats % and _ in a search as plain text', async () => {
    await setup();
    const { app } = makeApp();
    const res = await supertest(app).get('/api/v1/listings/latest?q=%25').expect(200);
    expect(res.body.listings).toEqual([]);
  });

  it('respects the limit and rejects a bad one', async () => {
    await setup();
    const { app } = makeApp();
    const one = await supertest(app).get('/api/v1/listings/latest?limit=1').expect(200);
    expect(one.body.listings).toHaveLength(1);
    const bad = await supertest(app).get('/api/v1/listings/latest?limit=99').expect(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns an empty list when nothing is open', async () => {
    const { app } = makeApp();
    const res = await supertest(app).get('/api/v1/listings/latest').expect(200);
    expect(res.body).toEqual({ totalOpen: 0, listings: [] });
  });
});
