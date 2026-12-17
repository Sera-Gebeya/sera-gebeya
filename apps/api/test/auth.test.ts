import { eq } from 'drizzle-orm';
import supertest from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { authTokens, candidateProfiles, users } from '../src/db/schema';
import { SESSION_COOKIE } from '../src/auth/session';
import { db, makeApp, pool, tokenFromEmail, truncateAll, validSignup } from './helpers';

beforeEach(() => truncateAll());
afterAll(() => pool.end());

describe('health', () => {
  it('responds', async () => {
    const { app } = makeApp();
    await supertest(app).get('/api/v1/health').expect(200, { ok: true });
  });
});

describe('register', () => {
  it('creates a candidate, logs them in and sends a verification email', async () => {
    const { agent, email } = makeApp();
    const a = agent();
    const res = await a.post('/api/v1/auth/register').send(validSignup).expect(201);

    expect(res.body.user).toMatchObject({
      email: 'hana@example.com',
      role: 'CANDIDATE',
      emailVerified: false,
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);

    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain(`${SESSION_COOKIE}=`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');

    await a.get('/api/v1/auth/me').expect(200);

    const [profile] = await db.select().from(candidateProfiles);
    expect(profile?.userId).toBe(res.body.user.id);

    expect(email.last()?.to).toBe('hana@example.com');
    expect(email.last()?.text).toContain('/verify-email?token=');
  });

  it('stores a password hash, never the password', async () => {
    const { agent } = makeApp();
    await agent().post('/api/v1/auth/register').send(validSignup).expect(201);
    const [row] = await db.select().from(users);
    expect(row?.passwordHash).not.toBe(validSignup.password);
    expect(row?.passwordHash.startsWith('$argon2id$')).toBe(true);
  });

  it('rejects a duplicate email regardless of case', async () => {
    const { agent } = makeApp();
    await agent().post('/api/v1/auth/register').send(validSignup).expect(201);
    const res = await agent()
      .post('/api/v1/auth/register')
      .send({ ...validSignup, email: 'HANA@example.com' })
      .expect(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('does not allow signing up as an admin', async () => {
    const { agent } = makeApp();
    await agent()
      .post('/api/v1/auth/register')
      .send({ ...validSignup, role: 'ADMIN' })
      .expect(400);
  });

  it('returns field errors for a weak password', async () => {
    const { agent } = makeApp();
    const res = await agent()
      .post('/api/v1/auth/register')
      .send({ ...validSignup, password: 'abc' })
      .expect(400);
    expect(res.body.error.fields.password).toBeDefined();
  });

  it('creates employers without a candidate profile', async () => {
    const { agent } = makeApp();
    await agent()
      .post('/api/v1/auth/register')
      .send({ ...validSignup, role: 'EMPLOYER' })
      .expect(201);
    expect(await db.select().from(candidateProfiles)).toHaveLength(0);
  });
});

describe('login and logout', () => {
  it('logs in with the right password and out again', async () => {
    const { agent } = makeApp();
    await agent().post('/api/v1/auth/register').send(validSignup).expect(201);

    const a = agent();
    await a.get('/api/v1/auth/me').expect(401);
    await a.post('/api/v1/auth/login').send({ email: 'Hana@Example.com', password: 'secret123' }).expect(200);
    await a.get('/api/v1/auth/me').expect(200);
    await a.post('/api/v1/auth/logout').expect(204);
    await a.get('/api/v1/auth/me').expect(401);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const { agent } = makeApp();
    await agent().post('/api/v1/auth/register').send(validSignup).expect(201);
    const wrong = await agent()
      .post('/api/v1/auth/login')
      .send({ email: 'hana@example.com', password: 'wrongpass1' })
      .expect(401);
    const unknown = await agent()
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrongpass1' })
      .expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('ignores a forged session cookie', async () => {
    const { app } = makeApp();
    await supertest(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `${SESSION_COOKIE}=${'x'.repeat(43)}`)
      .expect(401);
  });
});

describe('email verification', () => {
  it('verifies with the emailed link, once', async () => {
    const { agent, email } = makeApp();
    const a = agent();
    await a.post('/api/v1/auth/register').send(validSignup).expect(201);
    const token = tokenFromEmail(email.last()?.text);

    const res = await a.post('/api/v1/auth/verify-email').send({ token }).expect(200);
    expect(res.body.user.emailVerified).toBe(true);
    await a.post('/api/v1/auth/verify-email').send({ token }).expect(400);
  });

  it('rejects an expired link', async () => {
    const { agent, email } = makeApp();
    await agent().post('/api/v1/auth/register').send(validSignup).expect(201);
    const token = tokenFromEmail(email.last()?.text);
    await db.update(authTokens).set({ expiresAt: new Date(Date.now() - 1000) });
    const res = await agent().post('/api/v1/auth/verify-email').send({ token }).expect(400);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('resending replaces the old link', async () => {
    const { agent, email } = makeApp();
    const a = agent();
    await a.post('/api/v1/auth/register').send(validSignup).expect(201);
    const first = tokenFromEmail(email.last()?.text);
    await a.post('/api/v1/auth/resend-verification').expect(200);
    const second = tokenFromEmail(email.last()?.text);
    expect(second).not.toBe(first);
    await a.post('/api/v1/auth/verify-email').send({ token: first }).expect(400);
    await a.post('/api/v1/auth/verify-email').send({ token: second }).expect(200);
  });
});

describe('password reset', () => {
  it("doesn't reveal whether an email has an account", async () => {
    const { agent, email } = makeApp();
    const res = await agent()
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' })
      .expect(200);
    expect(res.body).toEqual({ ok: true });
    expect(email.sent).toHaveLength(0);
  });

  it('resets the password, logs out other devices and works only once', async () => {
    const { agent, email } = makeApp();
    const device = agent();
    await device.post('/api/v1/auth/register').send(validSignup).expect(201);

    await agent().post('/api/v1/auth/forgot-password').send({ email: 'hana@example.com' }).expect(200);
    const token = tokenFromEmail(email.last()?.text);
    expect(email.last()?.text).toContain('/reset-password?token=');

    await agent().post('/api/v1/auth/reset-password').send({ token, password: 'newpass456' }).expect(200);
    await agent().post('/api/v1/auth/reset-password').send({ token, password: 'another789' }).expect(400);

    await device.get('/api/v1/auth/me').expect(401);
    await agent()
      .post('/api/v1/auth/login')
      .send({ email: 'hana@example.com', password: 'secret123' })
      .expect(401);
    await agent()
      .post('/api/v1/auth/login')
      .send({ email: 'hana@example.com', password: 'newpass456' })
      .expect(200);

    const [user] = await db.select().from(users).where(eq(users.email, 'hana@example.com'));
    expect(user?.emailVerifiedAt).not.toBeNull();
  });
});

describe('request hardening', () => {
  it('rejects form-encoded posts (CSRF guard)', async () => {
    const { app } = makeApp();
    await supertest(app)
      .post('/api/v1/auth/login')
      .type('form')
      .send({ email: 'hana@example.com', password: 'secret123' })
      .expect(415);
  });

  it('rate-limits repeated login attempts', async () => {
    const { app } = makeApp({ rateLimit: true });
    const attempt = () =>
      supertest(app).post('/api/v1/auth/login').send({ email: 'x@example.com', password: 'wrongpass1' });
    for (let i = 0; i < 10; i++) await attempt().expect(401);
    await attempt().expect(429);
  });

  it('keeps a separate limit per endpoint, so failed logins never block sign-up', async () => {
    const { app } = makeApp({ rateLimit: true });
    for (let i = 0; i < 11; i++) {
      await supertest(app)
        .post('/api/v1/auth/login')
        .send({ email: 'x@example.com', password: 'wrongpass1' });
    }
    await supertest(app).post('/api/v1/auth/register').send(validSignup).expect(201);
  });

  it('returns JSON 404s for unknown API routes', async () => {
    const { app } = makeApp();
    const res = await supertest(app).get('/api/v1/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
