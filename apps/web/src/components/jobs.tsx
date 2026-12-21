import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { PublicListing } from '@sera/shared';
import { badgeTone, formatDeadline, formatSalary, initials } from '../lib/listings';
import { Icon } from './brand';

/** Two-letter company badge, the same colour wherever the company appears. */
export function CompanyBadge({
  name,
  slug,
  size = 'md',
}: {
  name: string;
  slug: string;
  size?: 'md' | 'lg';
}) {
  const box = size === 'lg' ? 'size-[84px] rounded-[20px] text-[30px]' : 'size-[52px] rounded-xl text-lg';
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center font-display font-extrabold ${box} ${badgeTone(slug)}`}
    >
      {initials(name)}
    </span>
  );
}

export function JobRow({ listing: l }: { listing: PublicListing }) {
  const { t, i18n } = useTranslation();
  const salary = formatSalary(l, t, i18n.language);
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-1 py-[22px]">
      <CompanyBadge name={l.company.name} slug={l.company.slug} />
      <div className="min-w-0 flex-[1_1_240px]">
        <Link
          to={`/jobs/${l.id}`}
          className="text-[19px] font-bold text-ink no-underline hover:text-brand-700"
        >
          {l.title}
        </Link>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm font-medium text-muted">
          <Icon name="verified" size={14} />
          <Link
            to={`/companies/${l.company.slug}`}
            className="text-muted underline-offset-2 hover:text-brand-700 hover:underline"
          >
            {l.company.name}
          </Link>
          <span aria-hidden="true">·</span>
          <span>{l.location}</span>
          <span aria-hidden="true">·</span>
          <span>{t(`jobs.type.${l.employmentType}`)}</span>
        </p>
      </div>
      {l.skills[0] && (
        <span className="hidden rounded-md bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-900 md:inline-flex">
          {l.skills[0]}
        </span>
      )}
      <div className="ml-auto flex flex-col items-end text-right sm:min-w-[170px]">
        {salary && <span className="text-base font-bold">{salary}</span>}
        <span className="text-[13px] font-medium text-muted">{formatDeadline(l, t, i18n.language)}</span>
      </div>
    </li>
  );
}
