/**
 * Public job listings. Read-only and safe to call without logging in: only LIVE listings
 * from VERIFIED companies whose deadline hasn't passed (in Addis Ababa time) are returned.
 */
import { and, asc, count, desc, eq, gte, ilike, inArray, sql, type SQL } from 'drizzle-orm';
import { Router } from 'express';
import {
  latestListingsQuery,
  type LatestListingsResponse,
  type PublicListing,
  type PublicListingDetail,
  type SkillOption,
} from '@sera/shared';
import { z } from 'zod';
import type { Db } from '../db/client';
import { companies, listingSkills, listings, skills } from '../db/schema';
import { HttpError } from '../lib/errors';

/** Escapes % and _ so a search for "50%" matches the literal text. */
function likePattern(text: string) {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Conditions every publicly visible listing meets. */
export function openListingConditions(): SQL[] {
  return [
    eq(listings.status, 'LIVE'),
    eq(companies.verificationStatus, 'VERIFIED'),
    gte(listings.deadline, sql`(now() at time zone 'Africa/Addis_Ababa')::date`),
  ];
}

/** Open listings, newest first, with their skills (required first). */
export async function queryOpenListings(
  db: Db,
  opts: { q?: string; location?: string; companyId?: string; limit: number },
): Promise<PublicListing[]> {
  const filters = openListingConditions();
  if (opts.q) filters.push(ilike(listings.title, likePattern(opts.q)));
  if (opts.location) filters.push(ilike(listings.location, likePattern(opts.location)));
  if (opts.companyId) filters.push(eq(listings.companyId, opts.companyId));

  const rows = await db
    .select({
      id: listings.id,
      title: listings.title,
      kind: listings.kind,
      employmentType: listings.employmentType,
      workMode: listings.workMode,
      location: listings.location,
      salaryMin: listings.salaryMin,
      salaryMax: listings.salaryMax,
      salaryNegotiable: listings.salaryNegotiable,
      currency: listings.currency,
      deadline: listings.deadline,
      publishedAt: listings.publishedAt,
      companyName: companies.name,
      companySlug: companies.slug,
    })
    .from(listings)
    .innerJoin(companies, eq(companies.id, listings.companyId))
    .where(and(...filters))
    .orderBy(desc(listings.publishedAt), asc(listings.deadline))
    .limit(opts.limit);

  const ids = rows.map((r) => r.id);
  const skillRows = ids.length
    ? await db
        .select({ listingId: listingSkills.listingId, name: skills.name, required: listingSkills.required })
        .from(listingSkills)
        .innerJoin(skills, eq(skills.id, listingSkills.skillId))
        .where(inArray(listingSkills.listingId, ids))
        .orderBy(desc(listingSkills.required), asc(skills.name))
    : [];

  return rows.map(({ companyName, companySlug, ...r }) => ({
    ...r,
    publishedAt: r.publishedAt?.toISOString() ?? null,
    company: { name: companyName, slug: companySlug },
    skills: skillRows.filter((s) => s.listingId === r.id).map((s) => s.name),
  }));
}

export function listingsRouter(db: Db): Router {
  const router = Router();

  router.get('/listings/latest', async (req, res) => {
    const { q, location, limit } = latestListingsQuery.parse(req.query);
    const [found, [total]] = await Promise.all([
      queryOpenListings(db, { q, location, limit }),
      db
        .select({ n: count() })
        .from(listings)
        .innerJoin(companies, eq(companies.id, listings.companyId))
        .where(and(...openListingConditions())),
    ]);
    const body: LatestListingsResponse = { totalOpen: total?.n ?? 0, listings: found };
    res.json(body);
  });

  /** A public job page: live, from a verified company, deadline not passed. Anything else is 404. */
  router.get('/listings/:id', async (req, res) => {
    const id = z.string().uuid().safeParse(req.params.id);
    if (!id.success) throw new HttpError(404, 'NOT_FOUND', 'Job not found.');
    const [row] = await db
      .select({ listing: listings, company: companies })
      .from(listings)
      .innerJoin(companies, eq(companies.id, listings.companyId))
      .where(and(eq(listings.id, id.data), ...openListingConditions()));
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Job not found.');
    const { listing: l, company: c } = row;
    const skillRows = await db
      .select({ name: skills.name, required: listingSkills.required })
      .from(listingSkills)
      .innerJoin(skills, eq(skills.id, listingSkills.skillId))
      .where(eq(listingSkills.listingId, l.id))
      .orderBy(desc(listingSkills.required), asc(skills.name));
    const body: PublicListingDetail = {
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
      deadline: l.deadline,
      publishedAt: l.publishedAt?.toISOString() ?? null,
      description: l.description,
      experienceLevel: l.experienceLevel,
      skills: skillRows.map((s) => s.name),
      skillsDetail: skillRows,
      company: {
        name: c.name,
        slug: c.slug,
        industry: c.industry,
        size: c.size,
        location: c.location,
        description: c.description,
      },
    };
    res.json({ listing: body });
  });

  /** Skill suggestions for pickers: name or alias contains the text. */
  router.get('/skills', async (req, res) => {
    const q = z
      .string()
      .trim()
      .max(60)
      .default('')
      .parse(req.query.q ?? '');
    const pattern = likePattern(q);
    const rows = await db
      .select({ id: skills.id, name: skills.name, category: skills.category })
      .from(skills)
      .where(
        q
          ? sql`(${skills.name} ilike ${pattern} or exists (select 1 from unnest(${skills.aliases}) a where a ilike ${pattern}))`
          : undefined,
      )
      .orderBy(sql`(${skills.name} ilike ${`${q}%`}) desc`, asc(skills.name))
      .limit(20);
    const body: { skills: SkillOption[] } = { skills: rows };
    res.json(body);
  });

  return router;
}
