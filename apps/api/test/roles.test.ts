import supertest from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createUser, makeApp, pool, truncateAll } from './helpers';

beforeEach(() => truncateAll());
afterAll(() => pool.end());

async function loggedIn(role: 'CANDIDATE' | 'EMPLOYER' | 'ADMIN') {
  const { agent } = makeApp();
  const email = `${role.toLowerCase()}@example.com`;
  await createUser(role, email);
  const a = agent();
  await a.post('/api/v1/auth/login').send({ email, password: 'secret123' }).expect(200);
  return a;
}

const routes = {
  CANDIDATE: '/api/v1/candidate/overview',
  EMPLOYER: '/api/v1/employer/overview',
  ADMIN: '/api/v1/admin/overview',
} as const;

describe('role guards', () => {
  it('blocks anonymous users from every dashboard', async () => {
    const { app } = makeApp();
    for (const path of Object.values(routes)) {
      await supertest(app).get(path).expect(401);
    }
  });

  for (const role of ['CANDIDATE', 'EMPLOYER', 'ADMIN'] as const) {
    it(`lets ${role} into their own dashboard only`, async () => {
      const a = await loggedIn(role);
      for (const [owner, path] of Object.entries(routes)) {
        const res = await a.get(path);
        expect(res.status, `${role} → ${path}`).toBe(owner === role ? 200 : 403);
      }
    });
  }
});
