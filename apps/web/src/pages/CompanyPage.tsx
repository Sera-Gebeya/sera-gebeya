import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { Icon, Tibeb } from '../components/brand';
import { CompanyBadge, JobRow } from '../components/jobs';
import { FullPageSpinner, SiteHeader } from '../components/layouts';
import { LinkButton } from '../components/ui';
import { ApiRequestError } from '../lib/api';
import { usePublicCompany } from '../lib/company';
import { formatDate } from '../lib/ethiopian-date';

/** A verified company's public page. Unverified or unknown companies show "not found". */
export function CompanyPage() {
  const { t, i18n } = useTranslation();
  const { slug = '' } = useParams();
  const { data, isPending, error } = usePublicCompany(slug);

  if (isPending) {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <SiteHeader />
        <FullPageSpinner />
      </div>
    );
  }

  if (error || !data) {
    const notFound = error instanceof ApiRequestError && error.status === 404;
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <SiteHeader />
        <main className="mx-auto flex max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4">
          <h1 className="font-display text-4xl font-extrabold tracking-[-0.03em]">
            {notFound ? t('companyPage.notFoundTitle') : t('errors.generic')}
          </h1>
          {notFound && <p className="text-lg text-muted">{t('companyPage.notFoundBody')}</p>}
          <LinkButton to="/">{t('companyPage.home')}</LinkButton>
        </main>
      </div>
    );
  }

  const { company: c, listings } = data;
  const meta = [
    c.industry && t(`company.industries.${c.industry}`, { defaultValue: c.industry }),
    c.size && t('company.sizeValue', { size: c.size }),
    c.location,
  ].filter(Boolean);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-brand-950 text-white">
          <img
            src="/city.webp"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 size-full object-cover object-[center_60%] opacity-60"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-brand-950)_25%,color-mix(in_srgb,var(--color-brand-950)_45%,transparent)_100%)]" />
          <div className="relative mx-auto flex max-w-[1320px] flex-wrap items-end gap-6 px-4 pt-14 pb-12 sm:px-8">
            <CompanyBadge name={c.name} slug={c.slug} size="lg" />
            <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-2">
              <p className="flex items-center gap-2 text-sm font-bold text-gold-500">
                <Icon name="verified" size={16} />
                {t('companyPage.verified')}
                {c.verifiedAt && (
                  <span className="font-medium text-mist">
                    · {t('companyPage.since', { date: formatDate(new Date(c.verifiedAt), i18n.language) })}
                  </span>
                )}
              </p>
              <h1 className="font-display text-[44px] leading-[1.02] font-extrabold tracking-[-0.035em] text-balance sm:text-[56px]">
                {c.name}
              </h1>
              {meta.length > 0 && <p className="text-base text-mist">{meta.join(' · ')}</p>}
            </div>
            {c.website && (
              <a
                href={c.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-white/50 px-5 font-bold text-white no-underline transition-colors hover:bg-white/10"
              >
                {c.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                <Icon name="arrow-right" size={16} />
              </a>
            )}
          </div>
          <Tibeb className="relative" />
        </section>

        <div className="mx-auto flex max-w-[1320px] flex-wrap gap-x-16 gap-y-10 px-4 py-14 sm:px-8 lg:py-20">
          <section className="flex min-w-0 flex-[1_1_320px] flex-col gap-3">
            <h2 className="font-display text-3xl font-extrabold tracking-[-0.03em]">
              {t('companyPage.about')}
            </h2>
            <p className="max-w-[65ch] text-base leading-relaxed whitespace-pre-line text-body">
              {c.description}
            </p>
          </section>
          <section className="min-w-0 flex-[999_1_600px]">
            <h2 className="mb-4 font-display text-3xl font-extrabold tracking-[-0.03em]">
              {listings.length > 0
                ? t('companyPage.openRoles', { count: listings.length })
                : t('companyPage.openRolesHeading')}
            </h2>
            {listings.length === 0 ? (
              <div className="border-t-2 border-ink py-8">
                <p className="font-display text-xl font-bold">{t('companyPage.noRolesTitle')}</p>
                <p className="mt-1 max-w-lg text-body">{t('companyPage.noRolesBody', { name: c.name })}</p>
              </div>
            ) : (
              <ul className="border-t-2 border-ink">
                {listings.map((l) => (
                  <JobRow key={l.id} listing={l} />
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
