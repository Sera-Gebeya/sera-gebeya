import { eq } from 'drizzle-orm';
import supertest from 'supertest';
import { todayInAddis } from '@sera/shared';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { companies, listings, skills } from '../src/db/schema';
import { syncSkillCatalog } from '../src/db/skills-catalog';
import { createUser, db, makeApp, pool, truncateAll } from './helpers';

beforeEach(async () => {
  await truncateAll();
  await syncSkillCatalog(db);
});
afterAll(() => pool.end());

const addDays = (n: number) => {
  const d = new Date(`${todayInAddis()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const company = {
  name: 'Gebeta Labs',
  industry: 'TECHNOLOGY',
  size: '11-50',
  location: 'Addis Ababa',
  website: '',
  description: 'We build ordering and delivery software for restaurants across Addis Ababa.',
  tinOrRegNo: '0012345678',
  contactName: 'Dawit Alemu',
  contactPhone: '0911234567',
};

async function skillId(name: string) {
  const [row] = await db.select({ id: skills.id }).from(skills).where(eq(skills.name, name));
  return row!.id;
}

async function job(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Junior Backend Developer',
    employmentType: 'FULL_TIME',
    workMode: 'HYBRID',
    location: 'Addis Ababa',
    salaryMin: 28000,
    salaryMax: 35000,
    salaryNegotiable: false,
    experienceLevel: 'ZERO_TO_ONE',
    deadline: addDays(14),
    description:
      'You will build and test REST endpoints in Node.js and PostgreSQL for the ordering platform used by 400 restaurants.',
    skills: [
      { skillId: await skillId('Docker'), required: false },
      { skillId: await skillId('Node.js'), required: true },
    ],
    ...overrides,
  };
}

/** An employer with a company in the given state. */
async function employerWith(status: 'VERIFIED' | 'PENDING', email = 'owner@example.com') {
  const ctx = makeApp();
  await createUser('EMPLOYER', email);
  const agent = ctx.agent();
  await agent.post('/api/v1/auth/login').send({ email, password: 'secret123' }).expect(200);
  const { body } = await agent
    .post('/api/v1/employer/company')
    .send({ ...company, name: `${company.name} ${email}` })
    .expect(201);
  if (status === 'VERIFIED') {
    await db
      .update(companies)
      .set({ verificationStatus: 'VERIFIED', verifiedAt: new Date() })
      .where(eq(companies.id, body.company.id));
  }
  return { ...ctx, agent, companyId: body.company.id as string };
}

describe('posting a job', () => {
  it('saves a draft, publishes it, and shows it publicly with required skills first', async () => {
    const { agent, app } = await employerWith('VERIFIED');
    const draft = await agent
      .post('/api/v1/employer/listings')
      .send({ listing: await job() })
      .expect(201);
    expect(draft.body.listing).toMatchObject({ status: 'DRAFT', displayStatus: 'DRAFT', kind: 'JOB' });
    const id = draft.body.listing.id;

    await supertest(app).get(`/api/v1/listings/${id}`).expect(404); // drafts are private

    const live = await agent.post(`/api/v1/employer/listings/${id}/publish`).expect(200);
    expect(live.body.listing.status).toBe('LIVE');

    const page = await supertest(app).get(`/api/v1/listings/${id}`).expect(200);
    expect(page.body.listing).toMatchObject({ title: 'Junior Backend Developer', salaryMin: 28000 });
    expect(page.body.listing.skillsDetail).toEqual([
      { name: 'Node.js', required: true },
      { name: 'Docker', required: false },
    ]);
    const latest = await supertest(app).get('/api/v1/listings/latest').expect(200);
    expect(latest.body.listings.map((l: { id: string }) => l.id)).toContain(id);
  });

  it('can publish straight away, and makes internships from the type', async () => {
    const { agent } = await employerWith('VERIFIED');
    const res = await agent
      .post('/api/v1/employer/listings')
      .send({ listing: await job({ employmentType: 'INTERNSHIP' }), publish: true })
      .expect(201);
    expect(res.body.listing).toMatchObject({ status: 'LIVE', kind: 'INTERNSHIP' });
  });

  it('lets a pending company save drafts but not publish', async () => {
    const { agent } = await employerWith('PENDING');
    const draft = await agent
      .post('/api/v1/employer/listings')
      .send({ listing: await job() })
      .expect(201);
    const res = await agent.post(`/api/v1/employer/listings/${draft.body.listing.id}/publish`).expect(403);
    expect(res.body.error.code).toBe('COMPANY_NOT_VERIFIED');
    await agent
      .post('/api/v1/employer/listings')
      .send({ listing: await job(), publish: true })
      .expect(403);
  });

  it('needs a company first, and is for employers only', async () => {
    const ctx = makeApp();
    await createUser('EMPLOYER', 'new@example.com');
    const a = ctx.agent();
    await a.post('/api/v1/auth/login').send({ email: 'new@example.com', password: 'secret123' }).expect(200);
    const res = await a
      .post('/api/v1/employer/listings')
      .send({ listing: await job() })
      .expect(404);
    expect(res.body.error.code).toBe('NO_COMPANY');

    await createUser('CANDIDATE', 'cand@example.com');
    const c = ctx.agent();
    await c.post('/api/v1/auth/login').send({ email: 'cand@example.com', password: 'secret123' }).expect(200);
    await c.get('/api/v1/employer/listings').expect(403);
    await supertest(ctx.app).get('/api/v1/employer/listings').expect(401);
  });

  it('checks the deadline window when publishing', async () => {
    const { agent } = await employerWith('VERIFIED');
    const today = await agent
      .post('/api/v1/employer/listings')
      .send({ listing: await job({ deadline: todayInAddis() }), publish: true })
      .expect(400);
    expect(today.body.error.fields.deadline).toBe('The deadline must be tomorrow or later');
    const far = await agent
      .post('/api/v1/employer/listings')
      .send({ listing: await job({ deadline: addDays(61) }), publish: true })
      .expect(400);
    expect(far.body.error.fields.deadline).toBe('The deadline can be at most 60 days away');
  });

  it('rejects skills that are not in the list', async () => {
    const { agent } = await employerWith('VERIFIED');
    const res = await agent
      .post('/api/v1/employer/listings')
      .send({ listing: await job({ skills: [{ skillId: crypto.randomUUID(), required: true }] }) })
      .expect(400);
    expect(res.body.error.fields.skills).toBe('Choose skills from the list');
  });

  it('accepts "negotiable" without a range and shows it publicly', async () => {
    const { agent, app } = await employerWith('VERIFIED');
    const res = await agent
      .post('/api/v1/employer/listings')
      .send({
        listing: await job({ salaryMin: null, salaryMax: null, salaryNegotiable: true }),
        publish: true,
      })
      .expect(201);
    const page = await supertest(app).get(`/api/v1/listings/${res.body.listing.id}`).expect(200);
    expect(page.body.listing).toMatchObject({ salaryMin: null, salaryMax: null, salaryNegotiable: true });
  });
});

describe('managing jobs', () => {
  it('closes and reopens a job', async () => {
    const { agent, app } = await employerWith('VERIFIED');
    const { body } = await agent
      .post('/api/v1/employer/listings')
      .send({ listing: await job(), publish: true })
      .expect(201);
    const id = body.listing.id;
    await agent.post(`/api/v1/employer/listings/${id}/close`).expect(200);
    await supertest(app).get(`/api/v1/listings/${id}`).expect(404);
    await agent.post(`/api/v1/employer/listings/${id}/close`).expect(409);
    await agent.post(`/api/v1/employer/listings/${id}/publish`).expect(200);
    await supertest(app).get(`/api/v1/listings/${id}`).expect(200);
  });

  it('marks a job past its deadline as expired, and an edited deadline revives it', async () => {
    const { agent, app, companyId } = await employerWith('VERIFIED');
    const [old] = await db
      .insert(listings)
      .values({
        companyId,
        title: 'Old job',
        description: 'x',
        kind: 'JOB',
        employmentType: 'FULL_TIME',
        workMode: 'ON_SITE',
        location: 'Addis Ababa',
        experienceLevel: 'NONE',
        salaryNegotiable: true,
        deadline: addDays(-2),
        status: 'LIVE',
        publishedAt: new Date(),
      })
      .returning();
    const mine = await agent.get('/api/v1/employer/listings').expect(200);
    expect(mine.body.listings[0].displayStatus).toBe('EXPIRED');
    await supertest(app).get(`/api/v1/listings/${old!.id}`).expect(404);

    await agent
      .patch(`/api/v1/employer/listings/${old!.id}`)
      .send(await job({ deadline: addDays(10) }))
      .expect(200);
    await supertest(app).get(`/api/v1/listings/${old!.id}`).expect(200);
  });

  it("never lets one employer see or change another company's job", async () => {
    const a = await employerWith('VERIFIED', 'a@example.com');
    const b = await employerWith('VERIFIED', 'b@example.com');
    const { body } = await a.agent
      .post('/api/v1/employer/listings')
      .send({ listing: await job(), publish: true })
      .expect(201);
    const id = body.listing.id;
    await b.agent.get(`/api/v1/employer/listings/${id}`).expect(404);
    await b.agent
      .patch(`/api/v1/employer/listings/${id}`)
      .send(await job({ title: 'Hijacked job title' }))
      .expect(404);
    await b.agent.post(`/api/v1/employer/listings/${id}/close`).expect(404);
    expect((await b.agent.get('/api/v1/employer/listings').expect(200)).body.listings).toEqual([]);
    const [row] = await db.select().from(listings).where(eq(listings.id, id));
    expect(row!.title).toBe('Junior Backend Developer');
  });

  it('hides live jobs when the company goes back to review', async () => {
    const { agent, app } = await employerWith('VERIFIED');
    const { body } = await agent
      .post('/api/v1/employer/listings')
      .send({ listing: await job(), publish: true })
      .expect(201);
    await agent
      .patch('/api/v1/employer/company')
      .send({ ...company, name: 'Gebeta Labs PLC' })
      .expect(200);
    await supertest(app).get(`/api/v1/listings/${body.listing.id}`).expect(404);
  });
});

describe('skill search', () => {
  it('matches names and aliases', async () => {
    const { app } = makeApp();
    const py = await supertest(app).get('/api/v1/skills?q=pyth').expect(200);
    expect(py.body.skills[0].name).toBe('Python');
    const alias = await supertest(app).get('/api/v1/skills?q=sklearn').expect(200);
    expect(alias.body.skills.map((s: { name: string }) => s.name)).toContain('scikit-learn');
  });
});
