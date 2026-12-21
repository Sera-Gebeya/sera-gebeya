import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type RequestHandler } from 'express';
import helmet from 'helmet';
import { authRouter } from './auth/routes';
import { loadSession } from './auth/session';
import type { Db } from './db/client';
import type { EmailService } from './lib/email';
import { HttpError, errorHandler } from './lib/errors';
import { dashboardsRouter } from './routes/dashboards';
import { companiesRouter } from './routes/companies';
import { employerListingsRouter } from './routes/employer-listings';
import { listingsRouter } from './routes/listings';

export interface AppDeps {
  db: Db;
  email: EmailService;
  webOrigin: string;
  production: boolean;
  rateLimit?: boolean;
  /** Number of proxies in front of the API in production (see TRUST_PROXY in env.ts). */
  trustProxy?: number;
}

/**
 * Cross-site request forgery guard: browsers can't send a JSON body cross-site without a
 * CORS preflight, and our CORS only allows the web app's origin. So every state-changing
 * request with a body must be JSON. Together with SameSite=Lax cookies this blocks CSRF.
 */
const requireJsonBody: RequestHandler = (req, _res, next) => {
  const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  const hasBody = Number(req.headers['content-length'] ?? 0) > 0 || req.headers['transfer-encoding'];
  if (unsafe && hasBody && !req.is('application/json')) {
    return next(new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send requests as JSON.'));
  }
  next();
};

export function createApp(deps: AppDeps) {
  const app = express();
  // Behind proxies in production: needed for real client IPs (rate limits) and secure cookies.
  if (deps.production) app.set('trust proxy', deps.trustProxy ?? 1);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: deps.webOrigin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(requireJsonBody);
  app.use(loadSession(deps.db));

  const api = express.Router();
  api.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  api.use(
    '/auth',
    authRouter({
      db: deps.db,
      email: deps.email,
      webOrigin: deps.webOrigin,
      secureCookies: deps.production,
      rateLimit: deps.rateLimit ?? true,
    }),
  );
  api.use(listingsRouter(deps.db));
  api.use(companiesRouter({ db: deps.db, email: deps.email, webOrigin: deps.webOrigin }));
  api.use(employerListingsRouter(deps.db));
  api.use(dashboardsRouter(deps.db));
  api.use((_req, _res, next) => next(new HttpError(404, 'NOT_FOUND', 'Not found.')));

  app.use('/api/v1', api);
  app.use(errorHandler);
  return app;
}
