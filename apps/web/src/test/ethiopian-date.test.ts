import { describe, expect, it } from 'vitest';
import {
  addisNow,
  ethiopianTime,
  formatDate,
  parseCalendarDate,
  toEthiopian,
  toGeez,
} from '../lib/ethiopian-date';

const d = (iso: string) => parseCalendarDate(iso);

describe('toEthiopian', () => {
  it.each([
    ['2023-09-11', { year: 2015, month: 13, day: 6 }], // Pagume 6 in a leap year
    ['2023-09-12', { year: 2016, month: 1, day: 1 }], // new year falls on Sept 12 before a GC leap year
    ['2024-09-11', { year: 2017, month: 1, day: 1 }],
    ['2026-12-21', { year: 2019, month: 4, day: 12 }],
    ['2027-01-07', { year: 2019, month: 4, day: 29 }], // Genna
    ['2027-01-10', { year: 2019, month: 5, day: 2 }],
    ['2027-09-12', { year: 2020, month: 1, day: 1 }],
  ])('%s', (iso, expected) => {
    expect(toEthiopian(d(iso))).toEqual(expected);
  });
});

describe('formatDate', () => {
  it('uses the Gregorian calendar in English', () => {
    expect(formatDate(d('2026-12-21'), 'en')).toBe('December 21, 2026');
    expect(formatDate(d('2026-12-21'), 'en', { weekday: true })).toBe('Monday, December 21, 2026');
    expect(formatDate(d('2027-01-03'), 'en', { year: false })).toBe('Jan 3');
  });

  it('uses the Ethiopian calendar in Amharic', () => {
    expect(formatDate(d('2026-12-21'), 'am')).toBe('ታኅሣሥ 12, 2019 ዓ.ም.');
    expect(formatDate(d('2026-12-21'), 'am', { weekday: true })).toBe('ሰኞ፣ ታኅሣሥ 12, 2019 ዓ.ም.');
    expect(formatDate(d('2027-01-03'), 'am', { year: false })).toBe('ታኅሣሥ 25');
  });
});

describe('addisNow', () => {
  it('shifts to UTC+3 so late-evening UTC is already tomorrow in Addis', () => {
    const a = addisNow(new Date('2026-12-21T22:30:00Z'));
    expect(a.getUTCDate()).toBe(22);
    expect(a.getUTCHours()).toBe(1);
  });
});

describe('ethiopianTime', () => {
  it('counts hours from 6 am', () => {
    expect(ethiopianTime(7, 0)).toEqual({ hour: 1, minute: 0, period: 'morning' });
    expect(ethiopianTime(12, 30)).toEqual({ hour: 6, minute: 30, period: 'afternoon' });
    expect(ethiopianTime(18, 0)).toEqual({ hour: 12, minute: 0, period: 'evening' });
    expect(ethiopianTime(0, 55)).toEqual({ hour: 6, minute: 55, period: 'night' });
  });
});

describe('toGeez', () => {
  it('writes clock numbers', () => {
    expect([1, 9, 10, 11, 12].map(toGeez)).toEqual(['፩', '፱', '፲', '፲፩', '፲፪']);
  });
  it('rejects zero', () => {
    expect(() => toGeez(0)).toThrow(RangeError);
  });
});

describe('formatOtherCalendar', () => {
  it('gives the Ethiopian date in English and the Gregorian date in Amharic', async () => {
    const { formatOtherCalendar } = await import('../lib/ethiopian-date');
    expect(formatOtherCalendar(d('2027-01-03'), 'en')).toBe('Tahsas 25, 2019 E.C.');
    expect(formatOtherCalendar(d('2027-01-03'), 'am')).toBe('ጃንዋሪ 3, 2027');
  });
});
