import { describe, expect, it } from 'vitest';
import { companyInputSchema, normalizeEthiopianPhone } from './companies';

describe('normalizeEthiopianPhone', () => {
  it.each([
    ['0911 234 567', '+251911234567'],
    ['911234567', '+251911234567'],
    ['+251 91 123 4567', '+251911234567'],
    ['251711234567', '+251711234567'],
    ['0711-234-567', '+251711234567'],
  ])('%s', (input, expected) => {
    expect(normalizeEthiopianPhone(input)).toBe(expected);
  });

  it.each(['0811234567', '12345', '+1 202 555 0100', '09112345678'])('rejects %s', (input) => {
    expect(normalizeEthiopianPhone(input)).toBeNull();
  });
});

describe('companyInputSchema', () => {
  const valid = {
    name: 'Gebeta Labs',
    industry: 'TECHNOLOGY',
    size: '11-50',
    location: 'Addis Ababa',
    website: 'gebetalabs.com',
    description: 'We build ordering and delivery software for restaurants across Addis Ababa.',
    tinOrRegNo: '0012 345 678',
    contactName: 'Dawit Alemu',
    contactPhone: '0911 234 567',
  };

  it('cleans up the website, TIN and phone', () => {
    const out = companyInputSchema.parse(valid);
    expect(out.website).toBe('https://gebetalabs.com');
    expect(out.tinOrRegNo).toBe('0012345678');
    expect(out.contactPhone).toBe('+251911234567');
  });

  it('allows no website', () => {
    expect(companyInputSchema.parse({ ...valid, website: '' }).website).toBeNull();
  });

  it('rejects a short TIN and a foreign phone', () => {
    const r = companyInputSchema.safeParse({
      ...valid,
      tinOrRegNo: '12345',
      contactPhone: '+1 202 555 0100',
    });
    expect(r.success).toBe(false);
    const paths = r.success ? [] : r.error.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(['tinOrRegNo', 'contactPhone']));
  });
});
