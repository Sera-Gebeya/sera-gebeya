import { z } from 'zod';

export const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP'] as const;
export const WORK_MODES = ['ON_SITE', 'REMOTE', 'HYBRID'] as const;
export const LISTING_KINDS = ['JOB', 'INTERNSHIP'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type WorkMode = (typeof WORK_MODES)[number];
export type ListingKind = (typeof LISTING_KINDS)[number];

/** Query for GET /api/v1/listings/latest (public). */
export const latestListingsQuery = z.object({
  q: z.string().trim().max(80).optional(),
  location: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(8).default(4),
});
export type LatestListingsQuery = z.input<typeof latestListingsQuery>;

/** One job card as the public API returns it. Never includes the employer's private fields. */
export interface PublicListing {
  id: string;
  title: string;
  kind: ListingKind;
  employmentType: EmploymentType;
  workMode: WorkMode;
  location: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  /** Calendar date, YYYY-MM-DD. */
  deadline: string;
  publishedAt: string | null;
  company: { name: string; slug: string };
  /** Required skills first, then nice-to-haves. */
  skills: string[];
}

export interface LatestListingsResponse {
  /** All open listings from verified companies, ignoring the search. */
  totalOpen: number;
  listings: PublicListing[];
}
