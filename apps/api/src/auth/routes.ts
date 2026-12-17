import { and, eq, gt } from 'drizzle-orm';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  type UserDto,
} from '@sera/shared';
import type { Db } from '../db/client';
import { authTokens, candidateProfiles, sessions, users, type User } from '../db/schema';
import { generateToken, getDummyHash, hashPassword, hashToken, verifyPassword } from '../lib/crypto';
import type { EmailService } from '../lib/email';
import { HttpError } from '../lib/errors';
import { SESSION_COOKIE, cookieOptions, createSession, requireAuth } from './session';

const VERIFY_HOURS = 24;
const RESET_MINUTES = 60;

export interface AuthDeps {
  db: Db;
  email: EmailService;
  webOrigin: string;
  secureCookies: boolean;
  /** Turn off in most tests so they don't trip the limits. */
  rateLimit: boolean;
}

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    emailVerified: user.emailVerifiedAt !== null,
    locale: user.locale,
    createdAt: user.createdAt.toISOString(),
  };
}

function limiter(enabled: boolean, limit: number) {
  if (!enabled) return (_req: unknown, _res: unknown, next: () => void) => next();
  return rateLimit({
    windowMs: 15 * 60_000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please wait a few minutes.' },
      });
    },
  });
}

/** Postgres "unique_violation". Drizzle wraps driver errors, so also look at err.cause. */
function isUniqueViolation(err: unknown): boolean {
  let current: unknown = err;
  for (let depth = 0; depth < 3 && typeof current === 'object' && current !== null; depth++) {
    if ((current as { code?: unknown }).code === '23505') return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

export function authRouter(deps: AuthDeps): Router {
  const { db, email, webOrigin, secureCookies } = deps;
  const router = Router();
  // Each endpoint gets its own bucket (per IP, per 15 minutes).
  const limits = {
    register: limiter(deps.rateLimit, 10),
    login: limiter(deps.rateLimit, 10),
    verify: limiter(deps.rateLimit, 30),
    resend: limiter(deps.rateLimit, 5),
    forgot: limiter(deps.rateLimit, 5),
    reset: limiter(deps.rateLimit, 10),
  };

  async function issueToken(userId: string, type: 'EMAIL_VERIFY' | 'PASSWORD_RESET', ttlMs: number) {
    await db.delete(authTokens).where(and(eq(authTokens.userId, userId), eq(authTokens.type, type)));
    const token = generateToken();
    await db.insert(authTokens).values({
      userId,
      type,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + ttlMs),
    });
    return token;
  }

  async function sendVerification(user: User) {
    const token = await issueToken(user.id, 'EMAIL_VERIFY', VERIFY_HOURS * 3_600_000);
    await email.send({
      to: user.email,
      subject: 'Confirm your email for Sera Gebeya',
      text: `Selam ${user.name},\n\nConfirm your email to finish setting up your Sera Gebeya account:\n${webOrigin}/verify-email?token=${token}\n\nThis link expires in ${VERIFY_HOURS} hours. If you didn't sign up, you can ignore this email.`,
    });
  }

  /** Finds a valid, unexpired token row and the user it belongs to. */
  async function consumeToken(token: string, type: 'EMAIL_VERIFY' | 'PASSWORD_RESET') {
    const [row] = await db
      .select()
      .from(authTokens)
      .where(
        and(
          eq(authTokens.tokenHash, hashToken(token)),
          eq(authTokens.type, type),
          gt(authTokens.expiresAt, new Date()),
        ),
      )
      .limit(1);
    if (!row) throw new HttpError(400, 'INVALID_TOKEN', 'This link is invalid or has expired.');
    await db.delete(authTokens).where(and(eq(authTokens.userId, row.userId), eq(authTokens.type, type)));
    return row.userId;
  }

  router.post('/register', limits.register, async (req, res) => {
    const input = registerSchema.parse(req.body);
    const passwordHash = await hashPassword(input.password);
    let user: User;
    try {
      user = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(users)
          .values({
            email: input.email,
            name: input.name,
            role: input.role,
            locale: input.locale,
            passwordHash,
          })
          .returning();
        if (!created) throw new Error('Insert returned no user');
        if (created.role === 'CANDIDATE') {
          await tx.insert(candidateProfiles).values({ userId: created.id });
        }
        return created;
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new HttpError(409, 'EMAIL_TAKEN', 'An account with this email already exists.', {
          email: 'An account with this email already exists.',
        });
      }
      throw err;
    }
    await sendVerification(user);
    const token = await createSession(db, user.id, req.get('user-agent'));
    res.cookie(SESSION_COOKIE, token, cookieOptions(secureCookies));
    res.status(201).json({ user: toUserDto(user) });
  });

  router.post('/login', limits.login, async (req, res) => {
    const input = loginSchema.parse(req.body);
    const [user] = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
    // Same work and same message whether or not the email exists.
    const ok = user
      ? await verifyPassword(user.passwordHash, input.password)
      : await verifyPassword(await getDummyHash(), input.password).then(() => false);
    if (!user || !ok) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    const token = await createSession(db, user.id, req.get('user-agent'));
    res.cookie(SESSION_COOKIE, token, cookieOptions(secureCookies));
    res.json({ user: toUserDto(user) });
  });

  router.post('/logout', async (req, res) => {
    if (req.sessionId) await db.delete(sessions).where(eq(sessions.id, req.sessionId));
    const { maxAge: _maxAge, ...clearOpts } = cookieOptions(secureCookies);
    res.clearCookie(SESSION_COOKIE, clearOpts);
    res.status(204).end();
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: toUserDto(req.user!) });
  });

  router.post('/verify-email', limits.verify, async (req, res) => {
    const { token } = verifyEmailSchema.parse(req.body);
    const userId = await consumeToken(token, 'EMAIL_VERIFY');
    const [user] = await db
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    res.json({ user: user ? toUserDto(user) : null });
  });

  router.post('/resend-verification', limits.resend, requireAuth, async (req, res) => {
    const user = req.user!;
    if (!user.emailVerifiedAt) await sendVerification(user);
    res.json({ ok: true });
  });

  router.post('/forgot-password', limits.forgot, async (req, res) => {
    const input = forgotPasswordSchema.parse(req.body);
    const [user] = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
    if (user) {
      const token = await issueToken(user.id, 'PASSWORD_RESET', RESET_MINUTES * 60_000);
      await email.send({
        to: user.email,
        subject: 'Reset your Sera Gebeya password',
        text: `Selam ${user.name},\n\nUse this link to choose a new password:\n${webOrigin}/reset-password?token=${token}\n\nThis link expires in ${RESET_MINUTES} minutes. If you didn't ask for this, you can ignore this email; your password stays the same.`,
      });
    }
    // Same answer either way, so this can't be used to find out who has an account.
    res.json({ ok: true });
  });

  router.post('/reset-password', limits.reset, async (req, res) => {
    const input = resetPasswordSchema.parse(req.body);
    const userId = await consumeToken(input.token, 'PASSWORD_RESET');
    const passwordHash = await hashPassword(input.password);
    await db.transaction(async (tx) => {
      // Receiving the email proves they own the address.
      const [current] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
      await tx
        .update(users)
        .set({ passwordHash, emailVerifiedAt: current?.emailVerifiedAt ?? new Date() })
        .where(eq(users.id, userId));
      // Log out every device that used the old password.
      await tx.delete(sessions).where(eq(sessions.userId, userId));
    });
    res.json({ ok: true });
  });

  return router;
}
