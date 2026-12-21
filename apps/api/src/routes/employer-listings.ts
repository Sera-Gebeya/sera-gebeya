/**
 * An employer's own job listings. The company is always the logged-in employer's own; a listing
 * from any other company answers 404, exactly like one that doesn't exist.
 */
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import {
  createListingSchema,
  deadlineProblem,
  listingInputSchema,
  todayInAddis,
  type DisplayStatus,
  type OwnListing,
} from '@sera/shared';
import type { Db } from '../db/client';
import { listingSkills, listings, skills, type Company } from '../db/schema';
import { requireRole } from '../auth/session';
import { HttpError } from '../lib/errors';
import { ownCompany } from './companies';

type ListingRow = typeof listings.$inferSelect;
type ListingInputOut = z.output<typeof listingInputSchema>;

function displayStatus(l: ListingRow, today: string): DisplayStatus {
  return l.status === 'LIVE' && l.deadline < today ? 'EXPIRED' : l.status;
}

async function withSkills(db: Db, rows: ListingRow[]): Promise<OwnListing[]> {
  const ids = rows.map((r) => r.id);
  const skillRows = ids.length
    ? await db
        .select({
          listingId: listingSkills.listingId,
          skillId: listingSkills.skillId,
          name: skills.name,
          required: listingSkills.required,
        })
        .from(listingSkills)
        .innerJoin(skills, eq(skills.id, listingSkills.skillId))
        .where(inArray(listingSkills.listingId, ids))
        .orderBy(desc(listingSkills.required), asc(skills.name))
    : [];
  const today = todayInAddis();
  return rows.map((l) => ({
    id: l.id,
    title: l.title,
    kind: l.kind,
    employmentType: l.employmentType,
    workMode: l.workMode,
    location: l.location,
    salaryMin: l.salaryMin,
    salaryMax: l.salaryMax,
    salaryNegotiable: l.salaryNegotiable,
    currency: l.currency,
    experienceLevel: l.experienceLevel,
    deadline: l.deadline,
    description: l.description,
    status: l.status,
    displayStatus: displayStatus(l, today),
    publishedAt: l.publishedAt?.toISOString() ?? null,
    updatedAt: l.updatedAt.toISOString(),
    skills: skillRows
      .filter((s) => s.listingId === l.id)
      .map(({ skillId, name, required }) => ({ skillId, name, required })),
  }));
}

/** Rejects skill ids that aren't in the skills table (400, on the skills field). */
async function checkSkills(db: Db, input: ListingInputOut) {
  const ids = input.skills.map((s) => s.skillId);
  const found = await db.select({ id: skills.id }).from(skills).where(inArray(skills.id, ids));
  if (found.length !== ids.length) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Some fields need fixing.', {
      skills: 'Choose skills from the list',
    });
  }
}

/** Publishing needs a verified company and a deadline in the allowed window. */
function assertCanPublish(company: Company, deadline: string) {
  if (company.verificationStatus !== 'VERIFIED') {
    throw new HttpError(
      403,
      'COMPANY_NOT_VERIFIED',
      'You can publish once your company is verified. Save it as a draft for now.',
    );
  }
  const problem = deadlineProblem(deadline, todayInAddis());
  if (problem)
    throw new HttpError(400, 'VALIDATION_ERROR', 'Some fields need fixing.', { deadline: problem });
}

function columns(input: ListingInputOut) {
  return {
    title: input.title,
    description: input.description,
    kind: input.employmentType === 'INTERNSHIP' ? ('INTERNSHIP' as const) : ('JOB' as const),
    employmentType: input.employmentType,
    workMode: input.workMode,
    location: input.location,
    salaryMin: input.salaryMin,
    salaryMax: input.salaryMax,
    salaryNegotiable: input.salaryNegotiable,
    experienceLevel: input.experienceLevel,
    deadline: input.deadline,
  };
}

export function employerListingsRouter(db: Db): Router {
  const router = Router();
  const idParam = z.string().uuid();

  async function requireCompany(userId: string): Promise<Company> {
    const company = await ownCompany(db, userId);
    if (!company) throw new HttpError(404, 'NO_COMPANY', 'Set up your company first.');
    return company;
  }

  /** One of the employer's own listings, or 404. */
  async function ownListing(company: Company, rawId: string): Promise<ListingRow> {
    const id = idParam.safeParse(rawId);
    if (!id.success) throw new HttpError(404, 'NOT_FOUND', 'Job not found.');
    const [row] = await db
      .select()
      .from(listings)
      .where(and(eq(listings.id, id.data), eq(listings.companyId, company.id)));
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Job not found.');
    return row;
  }

  async function reply(id: string) {
    const [row] = await db.select().from(listings).where(eq(listings.id, id));
    return (await withSkills(db, [row!]))[0]!;
  }

  router.get('/employer/listings', requireRole('EMPLOYER'), async (req, res) => {
    const company = await ownCompany(db, req.user!.id);
    if (!company) return void res.json({ listings: [] });
    const rows = await db
      .select()
      .from(listings)
      .where(eq(listings.companyId, company.id))
      .orderBy(desc(listings.updatedAt))
      .limit(200);
    res.json({ listings: await withSkills(db, rows) });
  });

  router.post('/employer/listings', requireRole('EMPLOYER'), async (req, res) => {
    const { listing: input, publish } = createListingSchema.parse(req.body);
    const company = await requireCompany(req.user!.id);
    if (publish) assertCanPublish(company, input.deadline);
    await checkSkills(db, input);
    const id = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(listings)
        .values({
          ...columns(input),
          companyId: company.id,
          status: publish ? 'LIVE' : 'DRAFT',
          publishedAt: publish ? new Date() : null,
        })
        .returning({ id: listings.id });
      await tx.insert(listingSkills).values(input.skills.map((s) => ({ ...s, listingId: created!.id })));
      return created!.id;
    });
    res.status(201).json({ listing: await reply(id) });
  });

  router.get('/employer/listings/:id', requireRole('EMPLOYER'), async (req, res) => {
    const company = await requireCompany(req.user!.id);
    const row = await ownListing(company, req.params.id as string);
    res.json({ listing: (await withSkills(db, [row]))[0] });
  });

  router.patch('/employer/listings/:id', requireRole('EMPLOYER'), async (req, res) => {
    const input = listingInputSchema.parse(req.body);
    const company = await requireCompany(req.user!.id);
    const row = await ownListing(company, req.params.id as string);
    // A live job keeps its deadline rules: moving it into the past or too far ahead isn't allowed.
    if (row.status === 'LIVE' && input.deadline !== row.deadline) {
      const problem = deadlineProblem(input.deadline, todayInAddis());
      if (problem)
        throw new HttpError(400, 'VALIDATION_ERROR', 'Some fields need fixing.', { deadline: problem });
    }
    await checkSkills(db, input);
    await db.transaction(async (tx) => {
      await tx.update(listings).set(columns(input)).where(eq(listings.id, row.id));
      await tx.delete(listingSkills).where(eq(listingSkills.listingId, row.id));
      await tx.insert(listingSkills).values(input.skills.map((s) => ({ ...s, listingId: row.id })));
    });
    res.json({ listing: await reply(row.id) });
  });

  router.post('/employer/listings/:id/publish', requireRole('EMPLOYER'), async (req, res) => {
    const company = await requireCompany(req.user!.id);
    const row = await ownListing(company, req.params.id as string);
    if (row.status === 'LIVE' && row.deadline >= todayInAddis()) {
      throw new HttpError(409, 'ALREADY_LIVE', 'This job is already live.');
    }
    assertCanPublish(company, row.deadline);
    await db.update(listings).set({ status: 'LIVE', publishedAt: new Date() }).where(eq(listings.id, row.id));
    res.json({ listing: await reply(row.id) });
  });

  router.post('/employer/listings/:id/close', requireRole('EMPLOYER'), async (req, res) => {
    const company = await requireCompany(req.user!.id);
    const row = await ownListing(company, req.params.id as string);
    if (row.status !== 'LIVE') throw new HttpError(409, 'NOT_LIVE', 'Only a live job can be closed.');
    await db.update(listings).set({ status: 'CLOSED' }).where(eq(listings.id, row.id));
    res.json({ listing: await reply(row.id) });
  });

  return router;
}
