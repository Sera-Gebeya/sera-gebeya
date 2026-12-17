/**
 * Phase 0 placeholder dashboards, one per role. Their real job right now is to prove
 * that each role is blocked from the others' data on the server.
 */
import { count, eq } from 'drizzle-orm';
import { Router } from 'express';
import type { Db } from '../db/client';
import { companies, companyMembers, users } from '../db/schema';
import { requireRole } from '../auth/session';

export function dashboardsRouter(db: Db): Router {
  const router = Router();

  router.get('/candidate/overview', requireRole('CANDIDATE'), (req, res) => {
    res.json({ role: 'CANDIDATE', name: req.user!.name });
  });

  router.get('/employer/overview', requireRole('EMPLOYER'), async (req, res) => {
    const memberships = await db
      .select({ name: companies.name, verificationStatus: companies.verificationStatus })
      .from(companyMembers)
      .innerJoin(companies, eq(companies.id, companyMembers.companyId))
      .where(eq(companyMembers.userId, req.user!.id));
    res.json({ role: 'EMPLOYER', name: req.user!.name, companies: memberships });
  });

  router.get('/admin/overview', requireRole('ADMIN'), async (_req, res) => {
    const [userCount] = await db.select({ n: count() }).from(users);
    const [pending] = await db
      .select({ n: count() })
      .from(companies)
      .where(eq(companies.verificationStatus, 'PENDING'));
    res.json({ role: 'ADMIN', users: userCount?.n ?? 0, pendingVerifications: pending?.n ?? 0 });
  });

  return router;
}
