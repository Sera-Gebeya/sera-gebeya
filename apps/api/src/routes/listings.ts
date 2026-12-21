/**
 * Public job listings. Read-only and safe to call without logging in: only LIVE listings
 * from VERIFIED companies whose deadline hasn't passed (in Addis Ababa time) are returned.
 */
import { and, asc, count, desc, eq, gte, ilike, inArray, sql, type SQL } from 'drizzle-orm';
import { Router } from 'express';
import { latestListingsQuery, type LatestListingsResponse } from '@sera/shared';
import type { Db } from '../db/client';
import { companies, listingSkills, listings, skills } from '../db/schema';

/** Escapes % and _ so a search for "50%" matches the literal text. */
function likePattern(text: string) {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export function listingsRouter(db: Db): Router {
  const router = Router();

  router.get('/listings/latest', async (req, res) => {
    const { q, location, limit } = latestListingsQuery.parse(req.query);

    const todayInAddis = sql`(now() at time zone 'Africa/Addis_Ababa')::date`;
    const open: SQL[] = [
      eq(listings.status, 'LIVE'),
      eq(companies.verificationStatus, 'VERIFIED'),
      gte(listings.deadline, todayInAddis),
    ];
    const filters: SQL[] = [...open];
    if (q) filters.push(ilike(listings.title, likePattern(q)));
    if (location) filters.push(ilike(listings.location, likePattern(location)));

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
      .limit(limit);

    const ids = rows.map((r) => r.id);
    const skillRows = ids.length
      ? await db
          .select({ listingId: listingSkills.listingId, name: skills.name, required: listingSkills.required })
          .from(listingSkills)
          .innerJoin(skills, eq(skills.id, listingSkills.skillId))
          .where(inArray(listingSkills.listingId, ids))
          .orderBy(desc(listingSkills.required), asc(skills.name))
      : [];

    const [total] = await db
      .select({ n: count() })
      .from(listings)
      .innerJoin(companies, eq(companies.id, listings.companyId))
      .where(and(...open));

    const body: LatestListingsResponse = {
      totalOpen: total?.n ?? 0,
      listings: rows.map(({ companyName, companySlug, ...r }) => ({
        ...r,
        publishedAt: r.publishedAt?.toISOString() ?? null,
        company: { name: companyName, slug: companySlug },
        skills: skillRows.filter((s) => s.listingId === r.id).map((s) => s.name),
      })),
    };
    res.json(body);
  });

  return router;
}
