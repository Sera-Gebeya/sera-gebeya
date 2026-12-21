import { useQuery } from '@tanstack/react-query';
import type { LatestListingsResponse, PublicListing } from '@sera/shared';
import type { TFunction } from 'i18next';
import { api } from './api';
import { formatDate, parseCalendarDate } from './ethiopian-date';

export interface ListingSearch {
  q?: string;
  location?: string;
}

/** Latest open jobs from verified companies, optionally narrowed by a search. Public. */
export function useLatestListings(search: ListingSearch = {}, limit = 4) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (search.q?.trim()) params.set('q', search.q.trim());
  if (search.location?.trim()) params.set('location', search.location.trim());
  return useQuery({
    queryKey: ['listings', 'latest', limit, search.q ?? '', search.location ?? ''],
    queryFn: () => api<LatestListingsResponse>(`/listings/latest?${params.toString()}`),
    staleTime: 60_000,
  });
}

/**
 * "ETB 18,000 – 24,000", "ETB 18,000 – 24,000 · negotiable" or "Salary negotiable" (and the
 * Amharic equivalents). A single figure when min equals max. Null only for old data with neither.
 */
export function formatSalary(
  l: Pick<PublicListing, 'salaryMin' | 'salaryMax' | 'salaryNegotiable' | 'currency'>,
  t: TFunction,
  lang: string,
): string | null {
  const hasRange = l.salaryMin != null || l.salaryMax != null;
  if (!hasRange) return l.salaryNegotiable ? t('jobs.negotiableOnly') : null;
  const nf = new Intl.NumberFormat(lang === 'am' ? 'am-ET' : 'en-US');
  const cur = l.currency === 'ETB' ? t('jobs.currencyETB') : l.currency;
  const lo = l.salaryMin ?? l.salaryMax!;
  const hi = l.salaryMax ?? l.salaryMin!;
  const range = lo === hi ? `${cur} ${nf.format(lo)}` : `${cur} ${nf.format(lo)} – ${nf.format(hi)}`;
  return l.salaryNegotiable ? `${range} · ${t('jobs.negotiable')}` : range;
}

/** "Closes Jan 3" (GC) in English, "ታኅሣሥ 25 ይዘጋል" (EC) in Amharic. */
export function formatDeadline(l: Pick<PublicListing, 'deadline'>, t: TFunction, lang: string): string {
  return t('jobs.closes', { date: formatDate(parseCalendarDate(l.deadline), lang, { year: false }) });
}

/** Two-letter badge from the company name. */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? words[0]?.[1] ?? '')).toUpperCase();
}

const BADGE_TONES = [
  'bg-brand-900 text-gold-500',
  'bg-earth-700 text-white',
  'bg-gold-500 text-brand-950',
  'bg-brand-700 text-white',
] as const;

/** A stable badge colour per company, so the same company always looks the same. */
export function badgeTone(slug: string): string {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return BADGE_TONES[h % BADGE_TONES.length]!;
}
