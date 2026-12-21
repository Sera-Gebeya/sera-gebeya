/**
 * Ethiopian calendar and clock helpers. English pages use the Gregorian calendar (GC);
 * Amharic pages use the Ethiopian calendar (EC) and Ethiopian time.
 *
 * Everything works in Addis Ababa time (UTC+3, no daylight saving), whatever the
 * visitor's own time zone is.
 */

const ADDIS_OFFSET_MS = 3 * 60 * 60 * 1000;
/** Julian day number of the Ethiopian (Amete Mihret) epoch, used by the standard conversion. */
const ETHIOPIC_EPOCH = 1723856;

export const EC_MONTHS = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታኅሣሥ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜ',
] as const;
/** Ethiopian month names in Latin letters, for English pages. */
export const EC_MONTHS_LATIN = [
  'Meskerem',
  'Tikimt',
  'Hidar',
  'Tahsas',
  'Tir',
  'Yekatit',
  'Megabit',
  'Miyazya',
  'Ginbot',
  'Sene',
  'Hamle',
  'Nehase',
  'Pagume',
] as const;
/** Gregorian month names written in Amharic, for Amharic pages. */
export const GC_MONTHS_AM = [
  'ጃንዋሪ',
  'ፌብሩዋሪ',
  'ማርች',
  'ኤፕሪል',
  'ሜይ',
  'ጁን',
  'ጁላይ',
  'ኦገስት',
  'ሴፕቴምበር',
  'ኦክቶበር',
  'ኖቬምበር',
  'ዲሴምበር',
] as const;
export const AM_WEEKDAYS = ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'] as const;
const GEEZ_ONES = ['', '፩', '፪', '፫', '፬', '፭', '፮', '፯', '፰', '፱'];

export interface EthiopianDate {
  year: number;
  /** 1–13 (13 is Pagume). */
  month: number;
  day: number;
}

/** The wall-clock time in Addis Ababa, as a Date whose UTC fields hold the local values. */
export function addisNow(now: Date = new Date()): Date {
  return new Date(now.getTime() + ADDIS_OFFSET_MS);
}

/** Converts a Gregorian calendar date (read from the UTC fields) to the Ethiopian calendar. */
export function toEthiopian(gregorian: Date): EthiopianDate {
  const y = gregorian.getUTCFullYear();
  const m = gregorian.getUTCMonth() + 1;
  const d = gregorian.getUTCDate();
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  const jdn =
    d +
    Math.floor((153 * mm + 2) / 5) +
    365 * yy +
    Math.floor(yy / 4) -
    Math.floor(yy / 100) +
    Math.floor(yy / 400) -
    32045;
  const r = (jdn - ETHIOPIC_EPOCH) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  return {
    year: 4 * Math.floor((jdn - ETHIOPIC_EPOCH) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460),
    month: Math.floor(n / 30) + 1,
    day: (n % 30) + 1,
  };
}

/** Parses a YYYY-MM-DD calendar date into a Date at midnight UTC. */
export function parseCalendarDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

/**
 * A calendar date written for the page's language.
 * English: "December 21, 2026" (GC). Amharic: "ታኅሣሥ 12, 2019 ዓ.ም." (EC).
 */
export function formatDate(
  date: Date,
  lang: string,
  opts: { weekday?: boolean; year?: boolean } = {},
): string {
  const { weekday = false, year = true } = opts;
  if (lang === 'am') {
    const e = toEthiopian(date);
    const day = weekday ? `${AM_WEEKDAYS[date.getUTCDay()]}፣ ` : '';
    return `${day}${EC_MONTHS[e.month - 1]} ${e.day}${year ? `, ${e.year} ዓ.ም.` : ''}`;
  }
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: weekday ? 'long' : undefined,
    month: year ? 'long' : 'short',
    day: 'numeric',
    year: year ? 'numeric' : undefined,
  }).format(date);
}

/** Writes 1–99 in Ge'ez numerals (enough for clock faces and days). */
export function toGeez(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 99) throw new RangeError(`toGeez supports 1–99, got ${n}`);
  const tens = Math.floor(n / 10);
  const TENS = ['', '፲', '፳', '፴', '፵', '፶', '፷', '፸', '፹', '፺'];
  return `${TENS[tens]}${GEEZ_ONES[n % 10]}`;
}

export type DayPeriod = 'morning' | 'afternoon' | 'evening' | 'night';

/**
 * Ethiopian time: the day starts at 6 am, so 7 am is 1 o'clock and 6 pm is 12 o'clock.
 * Takes Addis wall-clock hours and minutes.
 */
export function ethiopianTime(hours24: number, minutes: number) {
  const hour = (hours24 + 6) % 12 || 12;
  const period: DayPeriod =
    hours24 >= 6 && hours24 < 12
      ? 'morning'
      : hours24 >= 12 && hours24 < 18
        ? 'afternoon'
        : hours24 >= 18
          ? 'evening'
          : 'night';
  return { hour, minute: minutes, period };
}

/**
 * The same day in the page's *other* calendar, in the page's script: on English pages the Ethiopian
 * date ("Tahsas 25, 2019 E.C."), on Amharic pages the Gregorian date ("ጃንዋሪ 3, 2027").
 */
export function formatOtherCalendar(date: Date, lang: string): string {
  if (lang === 'am') {
    return `${GC_MONTHS_AM[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
  }
  const e = toEthiopian(date);
  return `${EC_MONTHS_LATIN[e.month - 1]} ${e.day}, ${e.year} E.C.`;
}
