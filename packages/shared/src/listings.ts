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
  salaryNegotiable: boolean;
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

// ───────────────────────────── Posting a job ─────────────────────────────

export const EXPERIENCE_LEVELS = ['NONE', 'ZERO_TO_ONE', 'TWO_TO_FIVE', 'FIVE_PLUS'] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];
export const LISTING_STATUSES = ['DRAFT', 'LIVE', 'CLOSED', 'HIDDEN'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];
/** What the employer sees: LIVE becomes EXPIRED once the deadline has passed. */
export type DisplayStatus = ListingStatus | 'EXPIRED';

export const MAX_SKILLS = 10;
export const DEADLINE_MAX_DAYS = 60;

const salaryAmount = z
  .union([z.number(), z.string()])
  .transform((v) => (typeof v === 'string' ? v.replace(/[,\s]/g, '') : v))
  .transform((v) => (v === '' ? null : Number(v)))
  .refine(
    (v) => v === null || (Number.isInteger(v) && v >= 100 && v <= 10_000_000),
    'Enter a monthly amount in birr',
  )
  .nullable()
  .optional()
  .transform((v) => v ?? null);

export const SALARY_MISSING = 'Give a salary range, tick “Negotiable”, or both';

/**
 * The "range or negotiable" rule on its own, so a form can show it together with the other
 * field errors (an object-level refinement only runs once every field is valid).
 */
export function salaryMissing(v: {
  salaryMin?: unknown;
  salaryMax?: unknown;
  salaryNegotiable?: boolean;
}): boolean {
  const blank = (x: unknown) => x === null || x === undefined || (typeof x === 'string' && x.trim() === '');
  return blank(v.salaryMin) && blank(v.salaryMax) && !v.salaryNegotiable;
}

/**
 * A job as the employer writes it. Deadline limits depend on today's date, so they are checked
 * separately when publishing (see `deadlineProblem`).
 */
export const listingInputSchema = z
  .object({
    title: z.string().trim().min(4, 'Enter a job title').max(120),
    employmentType: z.enum(EMPLOYMENT_TYPES, { errorMap: () => ({ message: 'Choose a type' }) }),
    workMode: z.enum(WORK_MODES, { errorMap: () => ({ message: 'Choose where the work happens' }) }),
    location: z.string().trim().min(2, 'Enter the city').max(80),
    salaryMin: salaryAmount,
    salaryMax: salaryAmount,
    salaryNegotiable: z.boolean().default(false),
    experienceLevel: z.enum(EXPERIENCE_LEVELS, {
      errorMap: () => ({ message: 'Choose the experience needed' }),
    }),
    deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a deadline'),
    description: z
      .string()
      .trim()
      .min(80, 'Describe the role in at least 80 characters')
      .max(5000, 'Keep it under 5,000 characters'),
    skills: z
      .array(z.object({ skillId: z.string().uuid(), required: z.boolean() }))
      .min(1, 'Add at least one skill')
      .max(MAX_SKILLS, `Add at most ${MAX_SKILLS} skills`)
      .refine((s) => new Set(s.map((x) => x.skillId)).size === s.length, 'Each skill can only be added once')
      .refine((s) => s.some((x) => x.required), 'Mark at least one skill as required'),
  })
  .superRefine((v, ctx) => {
    if (v.salaryMin === null && v.salaryMax === null && !v.salaryNegotiable) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['salaryMin'],
        message: SALARY_MISSING,
      });
    }
    if (v.salaryMin !== null && v.salaryMax !== null && v.salaryMax < v.salaryMin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['salaryMax'],
        message: 'The maximum must be at least the minimum',
      });
    }
  });
export type ListingInput = z.input<typeof listingInputSchema>;

export const createListingSchema = z.object({
  listing: listingInputSchema,
  publish: z.boolean().default(false),
});

/**
 * Checks a YYYY-MM-DD deadline against "today" in Addis Ababa: it must be from tomorrow to
 * DEADLINE_MAX_DAYS ahead. Returns the message, or null if it's fine.
 */
export function deadlineProblem(deadline: string, todayInAddis: string): string | null {
  const day = (iso: string) =>
    Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;
  const diff = day(deadline) - day(todayInAddis);
  if (!Number.isFinite(diff)) return 'Choose a deadline';
  if (diff < 1) return 'The deadline must be tomorrow or later';
  if (diff > DEADLINE_MAX_DAYS) return `The deadline can be at most ${DEADLINE_MAX_DAYS} days away`;
  return null;
}

/** Today's date in Addis Ababa (UTC+3), as YYYY-MM-DD. */
export function todayInAddis(now: Date = new Date()): string {
  return new Date(now.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
}

export interface SkillOption {
  id: string;
  name: string;
  category: string;
}

/** A listing as its own employer sees it. */
export interface OwnListing {
  id: string;
  title: string;
  kind: ListingKind;
  employmentType: EmploymentType;
  workMode: WorkMode;
  location: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryNegotiable: boolean;
  currency: string;
  experienceLevel: ExperienceLevel;
  deadline: string;
  description: string;
  status: ListingStatus;
  displayStatus: DisplayStatus;
  publishedAt: string | null;
  updatedAt: string;
  skills: Array<{ skillId: string; name: string; required: boolean }>;
}

/** A public job page. */
export interface PublicListingDetail extends PublicListing {
  description: string;
  experienceLevel: ExperienceLevel;
  skillsDetail: Array<{ name: string; required: boolean }>;
  company: PublicListing['company'] & {
    industry: string | null;
    size: string | null;
    location: string | null;
    description: string | null;
  };
}
