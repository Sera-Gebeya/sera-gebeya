import { eq } from 'drizzle-orm';
import supertest from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { companies, listings } from '../src/db/schema';
import { createUser, db, makeApp, pool, truncateAll } from './helpers';

beforeEach(() => truncateAll());
afterAll(() => pool.end());

const valid = {
  name: 'Gebeta Labs',
  industry: 'TECHNOLOGY',
  size: '11-50',
  location: 'Addis Ababa',
  website: 'gebetalabs.com',
  description: 'We build ordering and delivery software for restaurants across Addis Ababa.',
  tinOrRegNo: '0012345678',
  contactName: 'Dawit Alemu',
  contactPhone: '0911 234 567',
};

async function setup() {
  const ctx = makeApp();
  const login = async (role: 'CANDIDATE' | 'EMPLOYER' | 'ADMIN', email: string) => {
    await createUser(role, email);
    const a = ctx.agent();
    await a.post('/api/v1/auth/login').send({ email, password: 'secret123' }).expect(200);
    return a;
  };
  return { ...ctx, login };
}

describe('employer company', () => {
  it('creates a company, submits it for review, and allows only one', async () => {
    const { login } = await setup();
    const employer = await login('EMPLOYER', 'owner@example.com');

    const created = await employer.post('/api/v1/employer/company').send(valid).expect(201);
    expect(created.body.company).toMatchObject({
      name: 'Gebeta Labs',
      slug: 'gebeta-labs',
      verificationStatus: 'PENDING',
      contactPhone: '+251911234567',
      website: 'https://gebetalabs.com',
    });
    expect(created.body.company.submittedAt).toBeTruthy();

    const again = await employer
      .post('/api/v1/employer/company')
      .send({ ...valid, name: 'Second Co' })
      .expect(409);
    expect(again.body.error.code).toBe('COMPANY_EXISTS');

    const mine = await employer.get('/api/v1/employer/company').expect(200);
    expect(mine.body.company.name).toBe('Gebeta Labs');
  });

  it('returns null before setup, and rejects bad input with field errors', async () => {
    const { login } = await setup();
    const employer = await login('EMPLOYER', 'owner@example.com');
    expect((await employer.get('/api/v1/employer/company').expect(200)).body.company).toBeNull();
    const bad = await employer
      .post('/api/v1/employer/company')
      .send({ ...valid, tinOrRegNo: '123', contactPhone: '+1 202 555 0100' })
      .expect(400);
    expect(Object.keys(bad.body.error.fields)).toEqual(
      expect.arrayContaining(['tinOrRegNo', 'contactPhone']),
    );
  });

  it('is for employers only', async () => {
    const { app, login } = await setup();
    await supertest(app).get('/api/v1/employer/company').expect(401);
    const candidate = await login('CANDIDATE', 'cand@example.com');
    await candidate.post('/api/v1/employer/company').send(valid).expect(403);
  });

  it('gives two companies with the same name different addresses', async () => {
    const { login } = await setup();
    const a = await login('EMPLOYER', 'a@example.com');
    const b = await login('EMPLOYER', 'b@example.com');
    const one = await a.post('/api/v1/employer/company').send(valid).expect(201);
    const two = await b.post('/api/v1/employer/company').send(valid).expect(201);
    expect(one.body.company.slug).toBe('gebeta-labs');
    expect(two.body.company.slug).toMatch(/^gebeta-labs-[a-z0-9]{1,4}$/);
  });

  it("only ever touches the logged-in employer's own company", async () => {
    const { login } = await setup();
    const owner = await login('EMPLOYER', 'owner@example.com');
    const other = await login('EMPLOYER', 'other@example.com');
    await owner.post('/api/v1/employer/company').send(valid).expect(201);
    // The other employer has no company, so there is nothing for them to edit,
    // whatever they put in the body.
    await other
      .patch('/api/v1/employer/company')
      .send({ ...valid, name: 'Hijacked' })
      .expect(404);
    const [row] = await db.select().from(companies);
    expect(row!.name).toBe('Gebeta Labs');
  });
});

describe('admin verification', () => {
  it('lists pending companies with their owner, for admins only', async () => {
    const { login } = await setup();
    const employer = await login('EMPLOYER', 'owner@example.com');
    await employer.post('/api/v1/employer/company').send(valid).expect(201);
    const admin = await login('ADMIN', 'admin@example.com');
    const queue = await admin.get('/api/v1/admin/companies').expect(200);
    expect(queue.body.companies).toHaveLength(1);
    expect(queue.body.companies[0].owner.email).toBe('owner@example.com');
    await employer.get('/api/v1/admin/companies').expect(403);
  });

  it('approves a company, emails the owner, and publishes its page', async () => {
    const { login, email, app } = await setup();
    const employer = await login('EMPLOYER', 'owner@example.com');
    const { body } = await employer.post('/api/v1/employer/company').send(valid).expect(201);
    const admin = await login('ADMIN', 'admin@example.com');

    await supertest(app).get('/api/v1/companies/gebeta-labs').expect(404); // not public while pending

    const approved = await admin.post(`/api/v1/admin/companies/${body.company.id}/approve`).expect(200);
    expect(approved.body.company.verificationStatus).toBe('VERIFIED');
    expect(email.last()?.to).toBe('owner@example.com');
    expect(email.last()?.subject).toContain('is verified');

    await admin.post(`/api/v1/admin/companies/${body.company.id}/approve`).expect(409);

    const page = await supertest(app).get('/api/v1/companies/gebeta-labs').expect(200);
    expect(page.body.company.name).toBe('Gebeta Labs');
    expect(page.body.company).not.toHaveProperty('tinOrRegNo');
    expect(page.body.company).not.toHaveProperty('contactPhone');
    expect(page.body.listings).toEqual([]);
  });

  it('rejects with a reason; the employer fixes it and it goes back to review', async () => {
    const { login, email } = await setup();
    const employer = await login('EMPLOYER', 'owner@example.com');
    const { body } = await employer.post('/api/v1/employer/company').send(valid).expect(201);
    const admin = await login('ADMIN', 'admin@example.com');

    await admin.post(`/api/v1/admin/companies/${body.company.id}/reject`).send({ reason: 'no' }).expect(400);
    const reason = 'The TIN does not match the business licence. Please check it.';
    const rejected = await admin
      .post(`/api/v1/admin/companies/${body.company.id}/reject`)
      .send({ reason })
      .expect(200);
    expect(rejected.body.company).toMatchObject({ verificationStatus: 'REJECTED', rejectionReason: reason });
    expect(email.last()?.text).toContain(reason);

    const fixed = await employer
      .patch('/api/v1/employer/company')
      .send({ ...valid, tinOrRegNo: '0099887766' })
      .expect(200);
    expect(fixed.body.company).toMatchObject({ verificationStatus: 'PENDING', rejectionReason: null });
  });

  it('404s an unknown or malformed id', async () => {
    const { login } = await setup();
    const admin = await login('ADMIN', 'admin@example.com');
    await admin.post('/api/v1/admin/companies/not-a-uuid/approve').expect(404);
    await admin.post('/api/v1/admin/companies/00000000-0000-0000-0000-000000000000/approve').expect(404);
  });
});

describe('editing a verified company', () => {
  async function verified() {
    const ctx = await setup();
    const employer = await ctx.login('EMPLOYER', 'owner@example.com');
    const { body } = await employer.post('/api/v1/employer/company').send(valid).expect(201);
    const admin = await ctx.login('ADMIN', 'admin@example.com');
    await admin.post(`/api/v1/admin/companies/${body.company.id}/approve`).expect(200);
    return { ...ctx, employer, id: body.company.id as string };
  }

  it('stays verified when only the description changes', async () => {
    const { employer } = await verified();
    const res = await employer
      .patch('/api/v1/employer/company')
      .send({
        ...valid,
        description: 'We build ordering, delivery and payments software for restaurants in Addis.',
      })
      .expect(200);
    expect(res.body).toMatchObject({ backToReview: false, company: { verificationStatus: 'VERIFIED' } });
  });

  it('goes back to review when the name or TIN changes, and leaves the public page', async () => {
    const { employer, app, id } = await verified();
    const res = await employer
      .patch('/api/v1/employer/company')
      .send({ ...valid, name: 'Gebeta Labs PLC' })
      .expect(200);
    expect(res.body).toMatchObject({
      backToReview: true,
      company: { verificationStatus: 'PENDING', verifiedAt: null },
    });
    // The slug stays the same so links keep working; the page is hidden until it's re-approved.
    expect(res.body.company.slug).toBe('gebeta-labs');
    await supertest(app).get('/api/v1/companies/gebeta-labs').expect(404);
    const [row] = await db.select().from(companies).where(eq(companies.id, id));
    expect(row!.verificationStatus).toBe('PENDING');
  });

  it("shows the company's open roles on its page", async () => {
    const { app, id } = await verified();
    await db.insert(listings).values({
      companyId: id,
      title: 'Junior Backend Developer',
      description: 'x',
      kind: 'JOB',
      employmentType: 'FULL_TIME',
      workMode: 'HYBRID',
      location: 'Addis Ababa',
      experienceLevel: 'ZERO_TO_ONE',
      deadline: '2099-01-01',
      status: 'LIVE',
      publishedAt: new Date(),
    });
    const page = await supertest(app).get('/api/v1/companies/gebeta-labs').expect(200);
    expect(page.body.listings.map((l: { title: string }) => l.title)).toEqual(['Junior Backend Developer']);
  });
});
