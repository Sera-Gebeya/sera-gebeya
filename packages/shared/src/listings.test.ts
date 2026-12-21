import { describe, expect, it } from 'vitest';
import { deadlineProblem, listingInputSchema, todayInAddis } from './listings';

const skill = (required = true) => ({ skillId: crypto.randomUUID(), required });
const valid = {
  title: 'Junior Data Analyst',
  employmentType: 'FULL_TIME',
  workMode: 'HYBRID',
  location: 'Addis Ababa',
  salaryMin: '18,000',
  salaryMax: '24000',
  salaryNegotiable: false,
  experienceLevel: 'ZERO_TO_ONE',
  deadline: '2027-01-10',
  description:
    'Join a small analytics team that turns sales and operations data into weekly reports for leadership.',
  skills: [skill(), skill(false)],
};

const issues = (input: unknown) => {
  const r = listingInputSchema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
};

describe('listingInputSchema', () => {
  it('reads salaries typed with commas', () => {
    const out = listingInputSchema.parse(valid);
    expect([out.salaryMin, out.salaryMax]).toEqual([18000, 24000]);
  });

  it('accepts "negotiable" without a range', () => {
    expect(issues({ ...valid, salaryMin: '', salaryMax: '', salaryNegotiable: true })).toEqual([]);
  });

  it('needs a range or "negotiable"', () => {
    expect(issues({ ...valid, salaryMin: '', salaryMax: '' })).toEqual([
      'salaryMin: Give a salary range, tick “Negotiable”, or both',
    ]);
  });

  it('rejects a maximum below the minimum', () => {
    expect(issues({ ...valid, salaryMin: 30000, salaryMax: 20000 })).toEqual([
      'salaryMax: The maximum must be at least the minimum',
    ]);
  });

  it('needs at least one required skill, no duplicates, at most ten', () => {
    expect(issues({ ...valid, skills: [skill(false)] })).toEqual([
      'skills: Mark at least one skill as required',
    ]);
    const s = skill();
    expect(issues({ ...valid, skills: [s, s] })).toEqual(['skills: Each skill can only be added once']);
    expect(issues({ ...valid, skills: Array.from({ length: 11 }, () => skill()) })).toEqual([
      'skills: Add at most 10 skills',
    ]);
  });
});

describe('deadlineProblem', () => {
  it('allows tomorrow up to 60 days ahead', () => {
    expect(deadlineProblem('2026-12-22', '2026-12-21')).toBeNull();
    expect(deadlineProblem('2027-02-19', '2026-12-21')).toBeNull();
  });
  it('rejects today, the past and too far ahead', () => {
    expect(deadlineProblem('2026-12-21', '2026-12-21')).toBe('The deadline must be tomorrow or later');
    expect(deadlineProblem('2026-12-01', '2026-12-21')).toBe('The deadline must be tomorrow or later');
    expect(deadlineProblem('2027-02-20', '2026-12-21')).toBe('The deadline can be at most 60 days away');
  });
});

describe('todayInAddis', () => {
  it('is already tomorrow late in the UTC evening', () => {
    expect(todayInAddis(new Date('2026-12-21T22:00:00Z'))).toBe('2026-12-22');
  });
});
