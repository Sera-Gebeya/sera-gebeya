/**
 * Sera Gebeya database schema (Drizzle ORM).
 * MVP 1 tables + the two auth tables (sessions, auth_tokens).
 * Rules: snake_case in Postgres, camelCase in code; every relation is a real foreign key,
 * we never copy another row's data (the old project copied student data into applications).
 */
import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ─────────────────────────────── Users & auth ───────────────────────────────

export const roleEnum = pgEnum('role', ['CANDIDATE', 'EMPLOYER', 'ADMIN']);
export const localeEnum = pgEnum('locale', ['en', 'am']);

export const users = pgTable('users', {
  id: id(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: roleEnum('role').notNull(),
  name: text('name').notNull(),
  locale: localeEnum('locale').notNull().default('en'),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Server-side sessions. The cookie holds a random token; we store only its SHA-256 hash. */
export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    tokenHash: text('token_hash').notNull().unique(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const authTokenTypeEnum = pgEnum('auth_token_type', ['EMAIL_VERIFY', 'PASSWORD_RESET']);

/** One-time tokens for email verification and password reset: hashed, single use, short expiry. */
export const authTokens = pgTable(
  'auth_tokens',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: authTokenTypeEnum('type').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('auth_tokens_user_type_idx').on(t.userId, t.type)],
);

// ─────────────────────────────── Candidates ───────────────────────────────

export const profileVisibilityEnum = pgEnum('profile_visibility', ['PUBLIC', 'EMPLOYERS_ONLY', 'PRIVATE']);

export const candidateProfiles = pgTable('candidate_profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  username: text('username').unique(),
  headline: text('headline'),
  bio: text('bio'),
  location: text('location'),
  educationLevel: text('education_level'),
  field: text('field'),
  university: text('university'),
  graduationYear: integer('graduation_year'),
  visibility: profileVisibilityEnum('visibility').notNull().default('EMPLOYERS_ONLY'),
  avatarUrl: text('avatar_url'),
  updatedAt: updatedAt(),
});

export const skills = pgTable('skills', {
  id: id(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  aliases: text('aliases')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  category: text('category').notNull(),
});

export const skillSourceEnum = pgEnum('skill_source', ['SELF', 'CV', 'PROJECT']);

export const candidateSkills = pgTable(
  'candidate_skills',
  {
    candidateId: uuid('candidate_id')
      .notNull()
      .references(() => candidateProfiles.userId, { onDelete: 'cascade' }),
    skillId: uuid('skill_id')
      .notNull()
      .references(() => skills.id, { onDelete: 'cascade' }),
    level: integer('level').notNull().default(3), // 1–5, self-rated
    source: skillSourceEnum('source').notNull().default('SELF'),
  },
  (t) => [primaryKey({ columns: [t.candidateId, t.skillId] })],
);

export const projects = pgTable(
  'projects',
  {
    id: id(),
    candidateId: uuid('candidate_id')
      .notNull()
      .references(() => candidateProfiles.userId, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    role: text('role'),
    repoUrl: text('repo_url'),
    demoUrl: text('demo_url'),
    images: text('images')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    startedAt: date('started_at'),
    endedAt: date('ended_at'),
    createdAt: createdAt(),
  },
  (t) => [index('projects_candidate_idx').on(t.candidateId)],
);

export const projectSkills = pgTable(
  'project_skills',
  {
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    skillId: uuid('skill_id')
      .notNull()
      .references(() => skills.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.skillId] })],
);

export const experienceKindEnum = pgEnum('experience_kind', [
  'JOB',
  'INTERNSHIP',
  'VOLUNTEER',
  'CERTIFICATION',
  'EDUCATION',
]);

export const experiences = pgTable(
  'experiences',
  {
    id: id(),
    candidateId: uuid('candidate_id')
      .notNull()
      .references(() => candidateProfiles.userId, { onDelete: 'cascade' }),
    kind: experienceKindEnum('kind').notNull(),
    org: text('org').notNull(),
    title: text('title').notNull(),
    startDate: date('start_date'),
    endDate: date('end_date'),
    description: text('description'),
  },
  (t) => [index('experiences_candidate_idx').on(t.candidateId)],
);

// ─────────────────────────────── Companies ───────────────────────────────

export const verificationStatusEnum = pgEnum('verification_status', [
  'UNSUBMITTED',
  'PENDING',
  'VERIFIED',
  'REJECTED',
]);

export const companies = pgTable('companies', {
  id: id(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  industry: text('industry'),
  size: text('size'),
  website: text('website'),
  location: text('location'),
  logoUrl: text('logo_url'),
  tinOrRegNo: text('tin_or_reg_no'),
  contactName: text('contact_name'),
  /** Ethiopian mobile in +251 form, e.g. +251911234567. */
  contactPhone: text('contact_phone'),
  verificationStatus: verificationStatusEnum('verification_status').notNull().default('UNSUBMITTED'),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
  /** Why an admin sent the company back. Cleared when it is resubmitted. */
  rejectionReason: text('rejection_reason'),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  createdAt: createdAt(),
});

export const companyRoleEnum = pgEnum('company_role', ['OWNER', 'RECRUITER']);

export const companyMembers = pgTable(
  'company_members',
  {
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: companyRoleEnum('role').notNull().default('OWNER'),
  },
  (t) => [
    primaryKey({ columns: [t.companyId, t.userId] }),
    // One company per employer (MVP 1).
    uniqueIndex('company_members_user_idx').on(t.userId),
  ],
);

// ─────────────────────────────── Listings ───────────────────────────────

export const listingKindEnum = pgEnum('listing_kind', ['JOB', 'INTERNSHIP']);
export const employmentTypeEnum = pgEnum('employment_type', [
  'FULL_TIME',
  'PART_TIME',
  'CONTRACT',
  'INTERNSHIP',
]);
export const workModeEnum = pgEnum('work_mode', ['ON_SITE', 'REMOTE', 'HYBRID']);
export const experienceLevelEnum = pgEnum('experience_level', [
  'NONE',
  'ZERO_TO_ONE',
  'TWO_TO_FIVE',
  'FIVE_PLUS',
]);
export const listingStatusEnum = pgEnum('listing_status', ['DRAFT', 'LIVE', 'CLOSED', 'HIDDEN']);

export const listings = pgTable(
  'listings',
  {
    id: id(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    kind: listingKindEnum('kind').notNull(),
    employmentType: employmentTypeEnum('employment_type').notNull(),
    workMode: workModeEnum('work_mode').notNull(),
    location: text('location').notNull(),
    salaryMin: integer('salary_min'),
    salaryMax: integer('salary_max'),
    currency: text('currency').notNull().default('ETB'),
    /** The salary is open to negotiation (with or without a range). */
    salaryNegotiable: boolean('salary_negotiable').notNull().default(false),
    experienceLevel: experienceLevelEnum('experience_level').notNull(),
    deadline: date('deadline').notNull(),
    status: listingStatusEnum('status').notNull().default('DRAFT'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('listings_status_deadline_idx').on(t.status, t.deadline),
    index('listings_company_idx').on(t.companyId),
  ],
);

export const listingSkills = pgTable(
  'listing_skills',
  {
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    skillId: uuid('skill_id')
      .notNull()
      .references(() => skills.id, { onDelete: 'cascade' }),
    required: boolean('required').notNull().default(true),
    weight: integer('weight').notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.listingId, t.skillId] })],
);

// ─────────────────────────────── Files ───────────────────────────────

export const fileKindEnum = pgEnum('file_kind', ['CV', 'LOGO', 'IMAGE']);

/** Metadata only. The bytes live in object storage under storageKey, never on the API server. */
export const files = pgTable('files', {
  id: id(),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  kind: fileKindEnum('kind').notNull(),
  storageKey: text('storage_key').notNull().unique(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  consentAt: timestamp('consent_at', { withTimezone: true }),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: createdAt(),
});

// ─────────────────────────────── Applications ───────────────────────────────

export const applicationStatusEnum = pgEnum('application_status', [
  'SUBMITTED',
  'VIEWED',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
]);

export const applications = pgTable(
  'applications',
  {
    id: id(),
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    candidateId: uuid('candidate_id')
      .notNull()
      .references(() => candidateProfiles.userId, { onDelete: 'cascade' }),
    cvFileId: uuid('cv_file_id').references(() => files.id, { onDelete: 'set null' }),
    coverNote: text('cover_note'),
    status: applicationStatusEnum('status').notNull().default('SUBMITTED'),
    matchScoreSnapshot: real('match_score_snapshot'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // One application per candidate per listing.
    uniqueIndex('applications_listing_candidate_uq').on(t.listingId, t.candidateId),
    index('applications_candidate_idx').on(t.candidateId),
  ],
);

export const applicationEvents = pgTable(
  'application_events',
  {
    id: id(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    fromStatus: applicationStatusEnum('from_status'),
    toStatus: applicationStatusEnum('to_status').notNull(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    note: text('note'),
    createdAt: createdAt(),
  },
  (t) => [index('application_events_application_idx').on(t.applicationId)],
);

// ─────────────────────────────── Trust & safety ───────────────────────────────

export const reportReasonEnum = pgEnum('report_reason', [
  'FAKE',
  'SCAM',
  'ASKS_FOR_PAYMENT',
  'MISLEADING',
  'OTHER',
]);
export const reportStatusEnum = pgEnum('report_status', ['OPEN', 'DISMISSED', 'ACTIONED']);

export const reports = pgTable(
  'reports',
  {
    id: id(),
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    reporterId: uuid('reporter_id').references(() => users.id, { onDelete: 'set null' }),
    reason: reportReasonEnum('reason').notNull(),
    details: text('details'),
    status: reportStatusEnum('status').notNull().default('OPEN'),
    createdAt: createdAt(),
  },
  (t) => [index('reports_listing_status_idx').on(t.listingId, t.status)],
);

// ─────────────────────────────── Engagement ───────────────────────────────

export const savedListings = pgTable(
  'saved_listings',
  {
    candidateId: uuid('candidate_id')
      .notNull()
      .references(() => candidateProfiles.userId, { onDelete: 'cascade' }),
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.candidateId, t.listingId] })],
);

export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    payload: jsonb('payload').notNull().default({}),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('notifications_user_read_idx').on(t.userId, t.readAt)],
);

export type User = typeof users.$inferSelect;
export type Company = typeof companies.$inferSelect;
export type NewUser = typeof users.$inferInsert;
