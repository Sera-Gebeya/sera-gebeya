/**
 * Company onboarding and verification.
 *
 * Employers manage their own company: it is always found from the session, never from an id
 * in the request. Admins review submitted companies. Anyone can read a verified company's page.
 */
import { and, asc, eq, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import {
  adminCompaniesQuery,
  companyInputSchema,
  rejectCompanySchema,
  type AdminCompany,
  type OwnCompany,
  type PublicCompany,
} from '@sera/shared';
import type { Db } from '../db/client';
import { companies, companyMembers, users, type Company } from '../db/schema';
import { requireRole } from '../auth/session';
import { isUniqueViolation } from '../lib/db-errors';
import type { EmailService } from '../lib/email';
import { HttpError } from '../lib/errors';
import { queryOpenListings } from './listings';

export interface CompaniesDeps {
  db: Db;
  email: EmailService;
  webOrigin: string;
}

const iso = (d: Date | null) => d?.toISOString() ?? null;

export function toOwnCompany(c: Company): OwnCompany {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    industry: c.industry as OwnCompany['industry'],
    size: c.size as OwnCompany['size'],
    location: c.location,
    website: c.website,
    description: c.description,
    tinOrRegNo: c.tinOrRegNo,
    contactName: c.contactName,
    contactPhone: c.contactPhone,
    verificationStatus: c.verificationStatus,
    submittedAt: iso(c.submittedAt),
    reviewedAt: iso(c.reviewedAt),
    rejectionReason: c.rejectionReason,
    verifiedAt: iso(c.verifiedAt),
  };
}

function toPublicCompany(c: Company): PublicCompany {
  return {
    name: c.name,
    slug: c.slug,
    industry: c.industry as PublicCompany['industry'],
    size: c.size as PublicCompany['size'],
    location: c.location,
    website: c.website,
    description: c.description,
    verifiedAt: iso(c.verifiedAt),
  };
}

/** A URL-safe slug from the name. Names written only in Ge'ez get a neutral base. */
function slugBase(name: string): string {
  const base = name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || 'company';
}

async function uniqueSlug(db: Db, name: string): Promise<string> {
  const base = slugBase(name);
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    const [taken] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.slug, candidate));
    if (!taken) return candidate;
  }
  throw new HttpError(500, 'SLUG', 'Could not create a page address. Please try again.');
}

/** The company the logged-in employer belongs to, or undefined. */
export async function ownCompany(db: Db, userId: string): Promise<Company | undefined> {
  const [row] = await db
    .select({ company: companies })
    .from(companyMembers)
    .innerJoin(companies, eq(companies.id, companyMembers.companyId))
    .where(eq(companyMembers.userId, userId));
  return row?.company;
}

const idParam = z.string().uuid();

export function companiesRouter({ db, email, webOrigin }: CompaniesDeps): Router {
  const router = Router();

  // ───────────── Employer: their own company ─────────────

  router.get('/employer/company', requireRole('EMPLOYER'), async (req, res) => {
    const company = await ownCompany(db, req.user!.id);
    res.json({ company: company ? toOwnCompany(company) : null });
  });

  router.post('/employer/company', requireRole('EMPLOYER'), async (req, res) => {
    const input = companyInputSchema.parse(req.body);
    if (await ownCompany(db, req.user!.id)) {
      throw new HttpError(409, 'COMPANY_EXISTS', 'You already have a company. Edit it instead.');
    }
    const slug = await uniqueSlug(db, input.name);
    try {
      const company = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(companies)
          .values({ ...input, slug, verificationStatus: 'PENDING', submittedAt: new Date() })
          .returning();
        await tx
          .insert(companyMembers)
          .values({ companyId: created!.id, userId: req.user!.id, role: 'OWNER' });
        return created!;
      });
      res.status(201).json({ company: toOwnCompany(company) });
    } catch (err) {
      // Two submits at once: the unique index on company_members.user_id stops the second.
      if (isUniqueViolation(err)) {
        throw new HttpError(409, 'COMPANY_EXISTS', 'You already have a company. Edit it instead.');
      }
      throw err;
    }
  });

  router.patch('/employer/company', requireRole('EMPLOYER'), async (req, res) => {
    const input = companyInputSchema.parse(req.body);
    const current = await ownCompany(db, req.user!.id);
    if (!current) throw new HttpError(404, 'NO_COMPANY', 'Set up your company first.');

    const identityChanged = input.name !== current.name || input.tinOrRegNo !== current.tinOrRegNo;
    const resubmit =
      current.verificationStatus === 'REJECTED' ||
      current.verificationStatus === 'UNSUBMITTED' ||
      (current.verificationStatus === 'VERIFIED' && identityChanged);

    const [updated] = await db
      .update(companies)
      .set({
        ...input,
        ...(resubmit
          ? {
              verificationStatus: 'PENDING' as const,
              submittedAt: new Date(),
              rejectionReason: null,
              verifiedAt: null,
              reviewedAt: null,
              reviewedBy: null,
            }
          : {}),
      })
      .where(eq(companies.id, current.id))
      .returning();
    res.json({
      company: toOwnCompany(updated!),
      backToReview: resubmit && current.verificationStatus === 'VERIFIED',
    });
  });

  // ───────────── Admin: verification queue ─────────────

  router.get('/admin/companies', requireRole('ADMIN'), async (req, res) => {
    const { status } = adminCompaniesQuery.parse(req.query);
    const rows = await db
      .select({ company: companies, ownerName: users.name, ownerEmail: users.email })
      .from(companies)
      .leftJoin(
        companyMembers,
        and(eq(companyMembers.companyId, companies.id), eq(companyMembers.role, 'OWNER')),
      )
      .leftJoin(users, eq(users.id, companyMembers.userId))
      .where(eq(companies.verificationStatus, status))
      .orderBy(sql`${companies.submittedAt} asc nulls last`, asc(companies.createdAt))
      .limit(100);
    const list: AdminCompany[] = rows.map((r) => ({
      ...toOwnCompany(r.company),
      createdAt: r.company.createdAt.toISOString(),
      owner: r.ownerEmail ? { name: r.ownerName ?? '', email: r.ownerEmail } : null,
    }));
    res.json({ companies: list });
  });

  /** Moves a PENDING company to VERIFIED or REJECTED and emails its owner. */
  async function decide(
    id: string,
    adminId: string,
    decision: { status: 'VERIFIED'; reason?: undefined } | { status: 'REJECTED'; reason: string },
  ) {
    const now = new Date();
    const [updated] = await db
      .update(companies)
      .set({
        verificationStatus: decision.status,
        reviewedAt: now,
        reviewedBy: adminId,
        verifiedAt: decision.status === 'VERIFIED' ? now : null,
        rejectionReason: decision.status === 'REJECTED' ? decision.reason : null,
      })
      .where(and(eq(companies.id, id), eq(companies.verificationStatus, 'PENDING')))
      .returning();
    if (!updated) {
      const [exists] = await db.select({ id: companies.id }).from(companies).where(eq(companies.id, id));
      if (!exists) throw new HttpError(404, 'NOT_FOUND', 'Company not found.');
      throw new HttpError(409, 'NOT_PENDING', 'This company is not waiting for review.');
    }

    const owners = await db
      .select({ email: users.email, name: users.name })
      .from(companyMembers)
      .innerJoin(users, eq(users.id, companyMembers.userId))
      .where(eq(companyMembers.companyId, id));
    for (const owner of owners) {
      const approved = decision.status === 'VERIFIED';
      await email.send({
        to: owner.email,
        subject: approved
          ? `${updated.name} is verified on Sera Gebeya`
          : `${updated.name} needs a few changes before verification`,
        text: approved
          ? `Selam ${owner.name},\n\nGood news: ${updated.name} is now verified on Sera Gebeya. Your company page is live at ${webOrigin}/companies/${updated.slug}\n\nYou'll be able to post jobs as soon as job posting opens.\n\nSera Gebeya`
          : `Selam ${owner.name},\n\nWe couldn't verify ${updated.name} yet. Here's what to fix:\n\n${decision.reason}\n\nUpdate your details and submit again here: ${webOrigin}/employer/company/edit\n\nSera Gebeya`,
      });
    }
    return updated;
  }

  router.post('/admin/companies/:id/approve', requireRole('ADMIN'), async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    if (!id.success) throw new HttpError(404, 'NOT_FOUND', 'Company not found.');
    const updated = await decide(id.data, req.user!.id, { status: 'VERIFIED' });
    res.json({ company: toOwnCompany(updated) });
  });

  router.post('/admin/companies/:id/reject', requireRole('ADMIN'), async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    if (!id.success) throw new HttpError(404, 'NOT_FOUND', 'Company not found.');
    const { reason } = rejectCompanySchema.parse(req.body);
    const updated = await decide(id.data, req.user!.id, { status: 'REJECTED', reason });
    res.json({ company: toOwnCompany(updated) });
  });

  // ───────────── Public: company page ─────────────

  router.get('/companies/:slug', async (req, res) => {
    const slug = String(req.params.slug).toLowerCase();
    const [company] = await db
      .select()
      .from(companies)
      .where(and(eq(companies.slug, slug), eq(companies.verificationStatus, 'VERIFIED')));
    if (!company) throw new HttpError(404, 'NOT_FOUND', 'Company not found.');
    const openRoles = await queryOpenListings(db, { companyId: company.id, limit: 20 });
    res.json({ company: toPublicCompany(company), listings: openRoles });
  });

  return router;
}
