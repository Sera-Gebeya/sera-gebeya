import { createApp } from './app';
import { createDb } from './db/client';
import { loadEnv } from './env';
import { ConsoleEmailService, ResendEmailService } from './lib/email';

const env = loadEnv();
const { db, pool } = createDb(env.DATABASE_URL);
const email = env.RESEND_API_KEY
  ? new ResendEmailService(env.RESEND_API_KEY, env.EMAIL_FROM)
  : new ConsoleEmailService();

const production = env.NODE_ENV === 'production';
const app = createApp({
  db,
  email,
  webOrigin: env.WEB_ORIGIN,
  production,
  // Limits are always on in production. Off locally so testing by hand doesn't lock you out.
  rateLimit: production,
  trustProxy: env.TRUST_PROXY,
});

const server = app.listen(env.PORT, () => {
  console.log(`Sera Gebeya API listening on http://localhost:${env.PORT}/api/v1`);
});

const shutdown = () => {
  server.close(() => void pool.end());
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
