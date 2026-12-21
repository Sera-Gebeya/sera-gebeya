import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { Icon, TibebEdge } from '../components/brand';
import { CompanyBadge } from '../components/jobs';
import { FullPageSpinner, SiteHeader } from '../components/layouts';
import { LinkButton } from '../components/ui';
import { ApiRequestError } from '../lib/api';
import { homeFor, useMe } from '../lib/auth';
import { usePublicListing } from '../lib/employer-listings';
import { formatDate, parseCalendarDate } from '../lib/ethiopian-date';
import { formatSalary } from '../lib/listings';

/** A public job page. Draft, closed, expired or unverified jobs show "not found". */
export function JobPage() {
  const { t, i18n } = useTranslation();
  const { id = '' } = useParams();
  const { data: me } = useMe();
  const { data: l, isPending, error } = usePublicListing(id);

  if (isPending) {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <SiteHeader />
        <FullPageSpinner />
      </div>
    );
  }
  if (error || !l) {
    const notFound = error instanceof ApiRequestError && error.status === 404;
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <SiteHeader />
        <main className="mx-auto flex max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4">
          <h1 className="font-display text-4xl font-extrabold tracking-[-0.03em]">
            {notFound ? t('jobPage.notFoundTitle') : t('errors.generic')}
          </h1>
          {notFound && <p className="text-lg text-muted">{t('jobPage.notFoundBody')}</p>}
          <LinkButton to="/">{t('companyPage.home')}</LinkButton>
        </main>
      </div>
    );
  }

  const facts: Array<[string, string]> = [
    [t('jobPage.salary'), formatSalary(l, t, i18n.language) ?? '—'],
    [t('company.location'), l.location],
    [t('jobForm.type'), `${t(`jobs.type.${l.employmentType}`)} · ${t(`jobs.mode.${l.workMode}`)}`],
    [t('jobForm.experience'), t(`jobs.experience.${l.experienceLevel}`)],
    [t('jobPage.closes'), formatDate(parseCalendarDate(l.deadline), i18n.language)],
  ];
  const required = l.skillsDetail.filter((s) => s.required);
  const nice = l.skillsDetail.filter((s) => !s.required);
  const candidate = me?.role === 'CANDIDATE';

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-line bg-surface">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-3 font-geez text-[300px] leading-none font-black text-brand-50 select-none"
          >
            ሥራ
          </span>
          <div className="relative mx-auto max-w-[1320px] px-4 pt-7 pb-10 sm:px-8">
            <Link
              to={`/companies/${l.company.slug}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-brand-700"
            >
              <Icon name="arrow-left" size={16} />
              {l.company.name}
            </Link>
            <div className="mt-5 flex flex-wrap items-end gap-6">
              <CompanyBadge name={l.company.name} slug={l.company.slug} size="lg" />
              <div className="min-w-0 flex-[1_1_480px]">
                <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-brand-700">
                  {l.company.name}
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-900">
                    <Icon name="verified" size={13} />
                    {t('companyPage.verified')}
                  </span>
                </p>
                <h1 className="mt-1.5 font-display text-[40px] leading-[1.02] font-extrabold tracking-[-0.035em] text-balance sm:text-[52px]">
                  {l.title}
                </h1>
              </div>
              <LinkButton to={candidate ? homeFor('CANDIDATE') : '/signup?role=candidate'}>
                {t('jobPage.apply')}
              </LinkButton>
            </div>
            <dl className="mt-8 grid overflow-hidden rounded-2xl border border-line bg-white sm:grid-cols-5">
              {facts.map(([label, value]) => (
                <div
                  key={label}
                  className="border-b border-line px-5 py-4 last:border-b-0 sm:border-r sm:border-b-0 sm:last:border-r-0"
                >
                  <dt className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">{label}</dt>
                  <dd className="mt-1 text-[17px] font-bold">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <div className="mx-auto flex max-w-[1320px] flex-wrap items-start gap-12 px-4 py-12 sm:px-8">
          <article className="flex min-w-0 flex-[999_1_600px] flex-col gap-9">
            <section>
              <h2 className="mb-3 font-display text-2xl font-extrabold tracking-[-0.02em]">
                {t('jobPage.about')}
              </h2>
              <p className="max-w-[70ch] text-base leading-[1.7] whitespace-pre-line text-body">
                {l.description}
              </p>
            </section>
            <section>
              <h2 className="mb-3 font-display text-2xl font-extrabold tracking-[-0.02em]">
                {t('jobPage.skills')}
              </h2>
              {required.length > 0 && (
                <>
                  <h3 className="mb-2 text-xs font-bold tracking-[0.08em] text-muted uppercase">
                    {t('jobForm.required')}
                  </h3>
                  <ul className="mb-5 flex flex-wrap gap-2">
                    {required.map((s) => (
                      <li
                        key={s.name}
                        className="rounded-md bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-900"
                      >
                        {s.name}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {nice.length > 0 && (
                <>
                  <h3 className="mb-2 text-xs font-bold tracking-[0.08em] text-muted uppercase">
                    {t('jobForm.niceToHave')}
                  </h3>
                  <ul className="flex flex-wrap gap-2">
                    {nice.map((s) => (
                      <li
                        key={s.name}
                        className="rounded-md border border-line px-3 py-1.5 text-sm font-semibold text-body"
                      >
                        {s.name}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </article>

          <aside className="flex w-full min-w-0 flex-[1_1_340px] flex-col gap-4 lg:sticky lg:top-6 lg:max-w-[400px]">
            <div className="overflow-hidden rounded-[22px] bg-brand-950 text-white">
              <TibebEdge />
              <div className="flex flex-col gap-4 p-6">
                <p className="font-display text-[22px] leading-tight font-extrabold">
                  {t('jobPage.matchTitle')}
                </p>
                <p className="text-[15px] leading-relaxed text-mist">{t('jobPage.matchBody')}</p>
                <LinkButton to={candidate ? homeFor('CANDIDATE') : '/signup?role=candidate'}>
                  {candidate ? t('jobPage.toProfile') : t('jobPage.createProfile')}
                </LinkButton>
              </div>
            </div>
            <Link
              to={`/companies/${l.company.slug}`}
              className="flex items-center gap-3.5 rounded-[18px] border border-line p-4 text-ink no-underline transition-colors hover:border-brand-700"
            >
              <CompanyBadge name={l.company.name} slug={l.company.slug} />
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{l.company.name}</span>
                <span className="block truncate text-sm text-muted">
                  {[
                    l.company.industry &&
                      t(`company.industries.${l.company.industry}`, { defaultValue: l.company.industry }),
                    l.company.location,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <Icon name="arrow-right" size={18} className="text-muted" />
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
}
