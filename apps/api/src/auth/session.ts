import { and, eq, gt } from 'drizzle-orm';
import type { CookieOptions, NextFunction, Request, RequestHandler, Response } from 'express';
import type { Role } from '@sera/shared';
import type { Db } from '../db/client';
import { sessions, users, type User } from '../db/schema';
import { generateToken, hashToken } from '../lib/crypto';
import { HttpError } from '../lib/errors';

export const SESSION_COOKIE = 'sg_session';
const SESSION_DAYS = 30;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by loadSession when a valid session cookie is present. */
      user?: User;
      sessionId?: string;
    }
  }
}

export function cookieOptions(secure: boolean): CookieOptions {
  return {
    httpOnly: true, // JavaScript in the page can't read it
    secure, // HTTPS only in production
    sameSite: 'lax', // not sent on cross-site POSTs
    path: '/',
    maxAge: SESSION_DAYS * 86_400_000,
  };
}

export async function createSession(db: Db, userId: string, userAgent?: string): Promise<string> {
  const token = generateToken();
  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000),
    userAgent: userAgent?.slice(0, 300),
  });
  return token;
}

/** Reads the session cookie and attaches req.user. Never fails the request by itself. */
export function loadSession(db: Db): RequestHandler {
  return async (req, _res, next) => {
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    if (typeof token !== 'string' || token.length < 20) return next();
    try {
      const [row] = await db
        .select({ session: sessions, user: users })
        .from(sessions)
        .innerJoin(users, eq(users.id, sessions.userId))
        .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
        .limit(1);
      if (row) {
        req.user = row.user;
        req.sessionId = row.session.id;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) return next(new HttpError(401, 'UNAUTHENTICATED', 'Please log in.'));
  next();
}

/** Role check on the server. The UI hides buttons too, but this is what actually protects the data. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, 'UNAUTHENTICATED', 'Please log in.'));
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, 'FORBIDDEN', "You don't have access to this."));
    }
    next();
  };
}
