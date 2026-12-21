/**
 * Local demo data. Wipes all rows and inserts a known set, so it is safe to run repeatedly.
 * Refuses to run in production. Companies and people here are fictional.
 *
 * Demo logins (local only): password for all three is  Demo1234
 *   candidate@demo.sera   employer@demo.sera   admin@demo.sera
 */
import { sql } from 'drizzle-orm';
import { hashPassword } from '../lib/crypto';
import { createDb, type Db } from './client';
import * as s from './schema';
import { isMain } from '../lib/is-main';

export const DEMO_PASSWORD = 'Demo1234';

const SKILLS: Array<[name: string, category: string, aliases?: string[]]> = [
  ['Python', 'Programming', ['py']],
  ['JavaScript', 'Programming', ['js']],
  ['TypeScript', 'Programming', ['ts']],
  ['Java', 'Programming'],
  ['C++', 'Programming', ['cpp']],
  ['SQL', 'Data', ['postgres', 'mysql']],
  ['Excel', 'Data', ['google sheets', 'spreadsheets']],
  ['Power BI', 'Data'],
  ['Tableau', 'Data'],
  ['Pandas', 'Data'],
  ['Statistics', 'Data'],
  ['Machine Learning', 'AI', ['ml']],
  ['scikit-learn', 'AI', ['sklearn']],
  ['Deep Learning', 'AI', ['pytorch', 'tensorflow']],
  ['NLP', 'AI', ['natural language processing']],
  ['React', 'Web'],
  ['Node.js', 'Web', ['node', 'express']],
  ['HTML & CSS', 'Web', ['html', 'css']],
  ['Git', 'Tools', ['github', 'version control']],
  ['Docker', 'Tools'],
  ['Linux', 'Tools'],
  ['Testing', 'Tools', ['unit testing', 'qa']],
  ['Networking', 'IT'],
  ['Windows Administration', 'IT', ['windows']],
  ['Customer Service', 'Business'],
  ['Accounting', 'Business', ['bookkeeping']],
  ['Financial Reporting', 'Business'],
  ['Project Management', 'Business'],
  ['Communication', 'Soft skills'],
  ['Amharic', 'Languages'],
  ['English', 'Languages'],
  ['Afaan Oromo', 'Languages', ['oromo']],
];

const slugify = (v: string) =>
  v
    .toLowerCase()
    .replace(/\+/g, 'plus')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/** Days from today, as an ISO date string (YYYY-MM-DD). */
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

export async function seed(db: Db): Promise<void> {
  await db.execute(sql`
    TRUNCATE users, skills, companies RESTART IDENTITY CASCADE
  `);

  const skillRows = await db
    .insert(s.skills)
    .values(
      SKILLS.map(([name, category, aliases]) => ({
        name,
        category,
        slug: slugify(name),
        aliases: aliases ?? [],
      })),
    )
    .returning();
  const skill = (name: string) => {
    const row = skillRows.find((r) => r.name === name);
    if (!row) throw new Error(`Unknown skill ${name}`);
    return row.id;
  };

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const now = new Date();

  const [admin, candidate, employer] = await db
    .insert(s.users)
    .values([
      { email: 'admin@demo.sera', name: 'Sera Admin', role: 'ADMIN', passwordHash, emailVerifiedAt: now },
      {
        email: 'candidate@demo.sera',
        name: 'Hana Tesfaye',
        role: 'CANDIDATE',
        passwordHash,
        emailVerifiedAt: now,
      },
      {
        email: 'employer@demo.sera',
        name: 'Dawit Alemu',
        role: 'EMPLOYER',
        passwordHash,
        emailVerifiedAt: now,
      },
    ])
    .returning();
  if (!admin || !candidate || !employer) throw new Error('Seed users missing');

  await db.insert(s.candidateProfiles).values({
    userId: candidate.id,
    username: 'hana-t',
    headline: 'Computer Science graduate · data and Python',
    location: 'Addis Ababa',
    educationLevel: 'BSc',
    field: 'Computer Science',
    university: 'Addis Ababa University',
    graduationYear: 2026,
    visibility: 'EMPLOYERS_ONLY',
  });
  await db.insert(s.candidateSkills).values(
    [
      ['Python', 4],
      ['SQL', 4],
      ['Excel', 3],
      ['Statistics', 3],
      ['Pandas', 3],
    ].map(([name, level]) => ({
      candidateId: candidate.id,
      skillId: skill(name as string),
      level: level as number,
    })),
  );
  const [project] = await db
    .insert(s.projects)
    .values({
      candidateId: candidate.id,
      title: 'Addis Ababa bus ridership dashboard',
      description: 'Cleaned a year of ticket data and built weekly ridership reports per route.',
      role: 'Data analysis and visualisation',
      repoUrl: 'https://github.com/example/bus-ridership',
    })
    .returning();
  if (project) {
    await db.insert(s.projectSkills).values([
      { projectId: project.id, skillId: skill('Python') },
      { projectId: project.id, skillId: skill('Pandas') },
    ]);
  }

  const companies = await db
    .insert(s.companies)
    .values([
      {
        name: 'Gebeta Labs',
        slug: 'gebeta-labs',
        description:
          'Data and software services for Ethiopian businesses: dashboards, ordering systems and the APIs behind them.',
        industry: 'TECHNOLOGY',
        size: '11-50',
        location: 'Addis Ababa',
        website: 'https://gebetalabs.example',
        tinOrRegNo: '0012345678',
        contactName: 'Dawit Alemu',
        contactPhone: '+251911234567',
        verificationStatus: 'VERIFIED',
        submittedAt: now,
        reviewedAt: now,
        verifiedAt: now,
      },
      {
        name: 'Entoto Fintech',
        slug: 'entoto-fintech',
        description:
          'Digital payments and small-business lending, built for how Ethiopians already pay: mobile first.',
        industry: 'FINANCE',
        size: '51-200',
        location: 'Addis Ababa',
        tinOrRegNo: '0023456789',
        contactName: 'Meron Kebede',
        contactPhone: '+251922345678',
        verificationStatus: 'VERIFIED',
        submittedAt: now,
        reviewedAt: now,
        verifiedAt: now,
      },
      {
        name: 'Abay Logistics',
        slug: 'abay-logistics',
        description:
          'Freight, warehousing and last-mile delivery across the Amhara region and on the Djibouti corridor.',
        industry: 'LOGISTICS',
        size: '201-500',
        location: 'Bahir Dar',
        tinOrRegNo: '0034567890',
        contactName: 'Yonas Tadesse',
        contactPhone: '+251933456789',
        verificationStatus: 'PENDING',
        submittedAt: now,
      },
    ])
    .returning();
  const [gebeta, entoto, abay] = companies;
  if (!gebeta || !entoto || !abay) throw new Error('Seed companies missing');

  await db.insert(s.companyMembers).values({ companyId: gebeta.id, userId: employer.id, role: 'OWNER' });

  const listingRows = await db
    .insert(s.listings)
    .values([
      {
        companyId: gebeta.id,
        title: 'Junior Data Analyst',
        description:
          'Join a small analytics team that turns sales and operations data into weekly reports for leadership.',
        kind: 'JOB',
        employmentType: 'FULL_TIME',
        workMode: 'HYBRID',
        location: 'Addis Ababa',
        salaryMin: 18000,
        salaryMax: 24000,
        experienceLevel: 'ZERO_TO_ONE',
        deadline: inDays(6),
        status: 'LIVE',
        publishedAt: now,
      },
      {
        companyId: entoto.id,
        title: 'Software Engineering Intern',
        description: 'Three-month paid internship on our payments web app. React and Node.js.',
        kind: 'INTERNSHIP',
        employmentType: 'INTERNSHIP',
        workMode: 'ON_SITE',
        location: 'Addis Ababa',
        salaryMin: 8000,
        salaryMax: 8000,
        experienceLevel: 'NONE',
        deadline: inDays(12),
        status: 'LIVE',
        publishedAt: now,
      },
      {
        companyId: abay.id,
        title: 'Junior IT Support Officer',
        description: 'Keep our offices and warehouses connected. Networking and Windows support.',
        kind: 'JOB',
        employmentType: 'FULL_TIME',
        workMode: 'ON_SITE',
        location: 'Bahir Dar',
        salaryMin: 12000,
        salaryMax: 15000,
        experienceLevel: 'ZERO_TO_ONE',
        deadline: inDays(3),
        status: 'DRAFT',
      },
    ])
    .returning();
  const [analyst, intern, itSupport] = listingRows;
  if (!analyst || !intern || !itSupport) throw new Error('Seed listings missing');

  const req = (listingId: string, name: string, required = true) => ({
    listingId,
    skillId: skill(name),
    required,
  });
  await db
    .insert(s.listingSkills)
    .values([
      req(analyst.id, 'Python'),
      req(analyst.id, 'SQL'),
      req(analyst.id, 'Excel'),
      req(analyst.id, 'Git'),
      req(analyst.id, 'Power BI', false),
      req(analyst.id, 'Statistics', false),
      req(intern.id, 'JavaScript'),
      req(intern.id, 'React'),
      req(intern.id, 'Node.js'),
      req(intern.id, 'Testing', false),
      req(itSupport.id, 'Networking'),
      req(itSupport.id, 'Windows Administration'),
      req(itSupport.id, 'Linux', false),
      req(itSupport.id, 'Customer Service', false),
    ]);
}

if (isMain(import.meta.url, 'seed')) {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed a production database');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const { db, pool } = createDb(url);
  try {
    await seed(db);
    console.log(`Seeded demo data. Demo logins use password "${DEMO_PASSWORD}":`);
    console.log('  candidate@demo.sera  employer@demo.sera  admin@demo.sera');
  } finally {
    await pool.end();
  }
}
