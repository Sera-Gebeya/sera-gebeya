/**
 * The skills employers and candidates choose from. This file is the single source: `pnpm db:migrate`
 * (and every production start) adds any skill that is missing, so new entries reach every database.
 * Existing rows are never changed or removed, because listings and profiles point at them.
 */
import type { Db } from './client';
import { skills } from './schema';

export const SKILL_CATALOG: Array<[name: string, category: string, aliases?: string[]]> = [
  // Programming and software
  ['Python', 'Programming', ['py']],
  ['JavaScript', 'Programming', ['js']],
  ['TypeScript', 'Programming', ['ts']],
  ['Java', 'Programming'],
  ['C++', 'Programming', ['cpp']],
  ['C#', 'Programming', ['csharp', '.net']],
  ['PHP', 'Programming', ['laravel']],
  ['Kotlin', 'Programming', ['android']],
  ['Swift', 'Programming', ['ios']],
  ['Flutter', 'Programming', ['dart']],
  ['React', 'Web'],
  ['Node.js', 'Web', ['node', 'express']],
  ['HTML & CSS', 'Web', ['html', 'css']],
  ['REST APIs', 'Web', ['api', 'rest']],
  ['PostgreSQL', 'Data', ['postgres']],
  ['SQL', 'Data', ['postgres', 'mysql']],
  ['Git', 'Tools', ['github', 'version control']],
  ['Docker', 'Tools'],
  ['Linux', 'Tools'],
  ['Testing', 'Tools', ['unit testing', 'qa']],
  ['Cloud (AWS, Azure, GCP)', 'Tools', ['aws', 'azure', 'gcp', 'cloud']],
  ['Cybersecurity', 'IT', ['security']],
  ['Networking', 'IT'],
  ['Windows Administration', 'IT', ['windows']],
  ['IT Support', 'IT', ['helpdesk', 'help desk']],
  // Data and AI
  ['Excel', 'Data', ['google sheets', 'spreadsheets']],
  ['Power BI', 'Data'],
  ['Tableau', 'Data'],
  ['Pandas', 'Data'],
  ['Statistics', 'Data'],
  ['Data Analysis', 'Data', ['analytics']],
  ['Machine Learning', 'AI', ['ml']],
  ['scikit-learn', 'AI', ['sklearn']],
  ['Deep Learning', 'AI', ['pytorch', 'tensorflow']],
  ['NLP', 'AI', ['natural language processing']],
  // Engineering and construction
  ['AutoCAD', 'Engineering', ['cad']],
  ['Civil Engineering', 'Engineering'],
  ['Structural Analysis', 'Engineering', ['etabs', 'sap2000']],
  ['Quantity Surveying', 'Engineering', ['boq']],
  ['Electrical Engineering', 'Engineering'],
  ['Mechanical Engineering', 'Engineering'],
  ['Site Supervision', 'Engineering'],
  ['GIS', 'Engineering', ['arcgis', 'qgis']],
  // Business, finance and operations
  ['Accounting', 'Business', ['bookkeeping']],
  ['Financial Reporting', 'Business', ['ifrs']],
  ['Auditing', 'Business'],
  ['Peachtree / Sage', 'Business', ['peachtree', 'sage']],
  ['Banking Operations', 'Business'],
  ['Supply Chain', 'Business', ['procurement', 'logistics']],
  ['Inventory Management', 'Business', ['warehouse']],
  ['Project Management', 'Business'],
  ['Sales', 'Business'],
  ['Marketing', 'Business'],
  ['Digital Marketing', 'Business', ['social media', 'seo']],
  ['Customer Service', 'Business'],
  ['Human Resources', 'Business', ['hr', 'recruitment']],
  ['Graphic Design', 'Creative', ['photoshop', 'illustrator', 'figma']],
  ['Content Writing', 'Creative', ['copywriting']],
  // Health and agriculture
  ['Nursing', 'Health'],
  ['Pharmacy', 'Health'],
  ['Public Health', 'Health'],
  ['Agronomy', 'Agriculture'],
  // Soft skills and languages
  ['Communication', 'Soft skills'],
  ['Teamwork', 'Soft skills'],
  ['Problem Solving', 'Soft skills'],
  ['Amharic', 'Languages'],
  ['English', 'Languages'],
  ['Afaan Oromo', 'Languages', ['oromo']],
  ['Tigrinya', 'Languages'],
];

export const slugify = (v: string) =>
  v
    .toLowerCase()
    .replace(/\+/g, 'plus')
    .replace(/#/g, 'sharp')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/** Adds catalogue skills that are missing. Safe to run any number of times. */
export async function syncSkillCatalog(db: Db): Promise<number> {
  const inserted = await db
    .insert(skills)
    .values(
      SKILL_CATALOG.map(([name, category, aliases]) => ({
        name,
        category,
        slug: slugify(name),
        aliases: aliases ?? [],
      })),
    )
    .onConflictDoNothing()
    .returning({ id: skills.id });
  return inserted.length;
}
