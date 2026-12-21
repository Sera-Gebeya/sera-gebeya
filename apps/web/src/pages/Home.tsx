import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicListing } from '@sera/shared';
import { EthiopianClock } from '../components/EthiopianClock';
import { Icon, Logo, Tibeb, TibebEdge } from '../components/brand';
import { SiteHeader } from '../components/layouts';
import { LinkButton } from '../components/ui';
import { addisNow, formatDate } from '../lib/ethiopian-date';
import {
  badgeTone,
  formatDeadline,
  formatSalary,
  initials,
  useLatestListings,
  type ListingSearch,
} from '../lib/listings';
import { useNow } from '../lib/use-now';

export function Home() {
  const [search, setSearch] = useState<ListingSearch>({});
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <TopBar />
      <SiteHeader sections />
      <main className="flex-1">
        <Hero
          onSearch={(s) => {
            setSearch(s);
            document.getElementById('jobs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />
        <Tibeb />
        <OpenRoles search={search} onClear={() => setSearch({})} />
        <HowItWorks />
        <Employers />
      </main>
      <SiteFooter />
    </div>
  );
}

function TopBar() {
  const { t, i18n } = useTranslation();
  const today = addisNow(useNow(60_000));
  const { data } = useLatestListings();
  return (
    <div className="bg-brand-950 text-[13px] font-medium text-mist">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:px-8">
        <span className="font-bold text-gold-500">{formatDate(today, i18n.language)}</span>
        {data && data.totalOpen > 0 && (
          <>
            <span aria-hidden="true" className="opacity-50">
              ·
            </span>
            <span>{t('home.openCount', { count: data.totalOpen })}</span>
          </>
        )}
      </div>
    </div>
  );
}

function Hero({ onSearch }: { onSearch: (s: ListingSearch) => void }) {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch({ q, location });
  };
  return (
    <section className="relative overflow-hidden bg-brand-950 text-white">
      <img
        src="/city.webp"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover object-[center_65%] opacity-75"
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-brand-950)_0%,color-mix(in_srgb,var(--color-brand-950)_92%,transparent)_40%,color-mix(in_srgb,var(--color-brand-950)_35%,transparent)_100%)]" />
      <div className="relative mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-12 px-4 pt-14 pb-16 sm:px-8 lg:pt-[72px] lg:pb-20">
        <div className="flex min-w-0 flex-[1_1_600px] flex-col gap-6">
          <h1 className="font-display text-[44px] leading-[1.02] font-extrabold tracking-[-0.035em] text-balance sm:text-6xl lg:text-[72px]">
            {t('home.titleA')} <span className="text-gold-300">{t('home.titleHighlight')}</span>{' '}
            {t('home.titleB')}
          </h1>
          <p className="max-w-[540px] text-lg leading-relaxed text-mist">{t('home.body')}</p>
          <form
            role="search"
            onSubmit={submit}
            className="flex w-full max-w-[600px] flex-col overflow-hidden rounded-2xl bg-white text-ink shadow-[0_20px_50px_rgba(0,0,0,0.3)] sm:flex-row"
          >
            <label className="flex min-w-0 flex-1 flex-col gap-0.5 px-[18px] py-3">
              <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                {t('home.what')}
              </span>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('home.whatPlaceholder')}
                maxLength={80}
                className="w-full min-w-0 bg-transparent text-base font-semibold outline-none placeholder:font-medium placeholder:text-muted"
              />
            </label>
            <label className="flex min-w-0 flex-1 flex-col gap-0.5 border-t border-line px-[18px] py-3 sm:border-t-0 sm:border-l">
              <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                {t('home.where')}
              </span>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t('home.wherePlaceholder')}
                maxLength={80}
                className="w-full min-w-0 bg-transparent text-base font-semibold outline-none placeholder:font-medium placeholder:text-muted"
              />
            </label>
            <button
              type="submit"
              className="m-2 min-h-12 rounded-[10px] bg-gold-500 px-6 font-bold text-brand-950 transition-[filter,transform] hover:brightness-105 active:translate-y-px"
            >
              {t('home.search')}
            </button>
          </form>
        </div>
        <div className="mx-auto flex w-full max-w-[300px] flex-none justify-center sm:max-w-[400px] lg:mx-0 lg:max-w-[440px]">
          <EthiopianClock className="w-full" />
        </div>
      </div>
    </section>
  );
}

function OpenRoles({ search, onClear }: { search: ListingSearch; onClear: () => void }) {
  const { t } = useTranslation();
  const searching = Boolean(search.q?.trim() || search.location?.trim());
  const { data, isPending, isError, refetch } = useLatestListings(search);
  return (
    <section id="jobs" className="scroll-mt-4 bg-white">
      <div className="mx-auto flex max-w-[1320px] flex-wrap gap-x-16 gap-y-10 px-4 py-16 sm:px-8 lg:py-[88px]">
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <h2 className="font-display text-4xl leading-[1.02] font-extrabold tracking-[-0.03em] lg:text-[44px]">
            {searching ? t('home.resultsTitle') : t('home.rolesTitle')}
          </h2>
          <p className="max-w-md text-base leading-relaxed text-body">{t('home.rolesBody')}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <LinkButton to="/signup?role=candidate" variant="teal">
              {t('home.rolesCta')}
            </LinkButton>
            {searching && (
              <button
                type="button"
                onClick={onClear}
                className="min-h-12 px-2 font-semibold text-brand-700 underline"
              >
                {t('home.clearSearch')}
              </button>
            )}
          </div>
        </div>
        <div
          className="min-w-0 flex-[999_1_640px] border-t-2 border-ink"
          aria-live="polite"
          aria-busy={isPending}
        >
          {isPending ? (
            <ul aria-label={t('home.loadingJobs')}>
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-center gap-5 border-b border-line px-1 py-[22px]">
                  <span className="size-[52px] flex-none rounded-xl bg-brand-50 motion-safe:animate-pulse" />
                  <span className="flex flex-1 flex-col gap-2">
                    <span className="h-4 w-1/2 rounded bg-brand-50 motion-safe:animate-pulse" />
                    <span className="h-3 w-1/3 rounded bg-brand-50 motion-safe:animate-pulse" />
                  </span>
                </li>
              ))}
            </ul>
          ) : isError ? (
            <div className="flex flex-col items-start gap-3 py-8">
              <p className="text-base text-body">{t('home.jobsError')}</p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="min-h-11 font-semibold text-brand-700 underline"
              >
                {t('home.retry')}
              </button>
            </div>
          ) : data.listings.length === 0 ? (
            <div className="flex flex-col items-start gap-2 py-8">
              <p className="font-display text-xl font-bold">
                {searching ? t('home.noResults') : t('home.noJobsTitle')}
              </p>
              <p className="max-w-lg text-base text-body">
                {searching ? t('home.noResultsBody') : t('home.noJobsBody')}
              </p>
            </div>
          ) : (
            <ul>
              {data.listings.map((l) => (
                <JobRow key={l.id} listing={l} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function JobRow({ listing: l }: { listing: PublicListing }) {
  const { t, i18n } = useTranslation();
  const salary = formatSalary(l, t, i18n.language);
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-1 py-[22px]">
      <span
        aria-hidden="true"
        className={`grid size-[52px] flex-none place-items-center rounded-xl font-display text-lg font-extrabold ${badgeTone(l.company.slug)}`}
      >
        {initials(l.company.name)}
      </span>
      <div className="min-w-0 flex-[1_1_240px]">
        <p className="text-[19px] font-bold">{l.title}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm font-medium text-muted">
          <Icon name="verified" size={14} />
          <span>{l.company.name}</span>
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

function HowItWorks() {
  const { t } = useTranslation();
  const steps = [
    { title: t('home.step1Title'), body: t('home.step1Body') },
    { title: t('home.step2Title'), body: t('home.step2Body') },
    { title: t('home.step3Title'), body: t('home.step3Body') },
  ];
  return (
    <section id="how" className="scroll-mt-4 bg-surface">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-16 px-4 py-20 sm:px-8 lg:py-24">
        <ProfileIllustration />
        <div className="flex min-w-0 flex-[1_1_520px] flex-col gap-8">
          <h2 className="font-display text-4xl leading-[1.02] font-extrabold tracking-[-0.03em] lg:text-[44px]">
            {t('home.howTitle')}
          </h2>
          <ol className="flex flex-col gap-7">
            {steps.map((s, i) => (
              <li key={s.title} className="flex items-start gap-5">
                <span
                  aria-hidden="true"
                  className="grid size-14 flex-none place-items-center rounded-full border-2 border-ink font-display text-[22px] font-extrabold"
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-xl font-bold">{s.title}</h3>
                  <p className="mt-1 text-base leading-relaxed text-body">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** Decorative: a student profile linked to a job match. Hidden from screen readers. */
function ProfileIllustration() {
  const { t } = useTranslation();
  const tiles = [
    {
      label: t('home.illoProject1'),
      tone: 'bg-[linear-gradient(135deg,var(--color-brand-900),var(--color-brand-700))]',
    },
    {
      label: t('home.illoProject2'),
      tone: 'bg-[linear-gradient(135deg,var(--color-gold-500),var(--color-gold-300))]',
    },
    {
      label: t('home.illoProject3'),
      tone: 'bg-[linear-gradient(135deg,var(--color-earth-700),var(--color-earth-500))]',
    },
  ];
  return (
    <div
      aria-hidden="true"
      className="relative hidden w-full max-w-[520px] min-w-0 flex-[1_1_440px] sm:block"
    >
      <div className="relative aspect-[4/4.2] overflow-hidden rounded-[28px] bg-brand-900">
        <svg
          viewBox="0 0 480 504"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 size-full"
        >
          <defs>
            <pattern id="dia" width="32" height="32" patternUnits="userSpaceOnUse">
              <path
                d="M16 6 L26 16 L16 26 L6 16 Z"
                fill="none"
                stroke="var(--color-sea)"
                strokeOpacity=".16"
                strokeWidth="1.2"
              />
              <rect x="15" y="15" width="2" height="2" fill="var(--color-gold-500)" fillOpacity=".35" />
            </pattern>
          </defs>
          <rect width="480" height="504" fill="url(#dia)" />
          <circle cx="400" cy="90" r="140" fill="var(--color-brand-700)" opacity=".55" />
          <circle cx="60" cy="460" r="120" fill="var(--color-brand-950)" opacity=".5" />
          <path
            d="M120 318 C 180 360, 260 360, 330 330"
            fill="none"
            stroke="var(--color-gold-500)"
            strokeWidth="2"
            strokeDasharray="4 7"
          />
          <circle cx="330" cy="330" r="5" fill="var(--color-gold-500)" />
        </svg>
        <div className="absolute top-[8%] left-[7%] flex w-[60%] flex-col gap-3 rounded-[18px] bg-white p-[4%] shadow-[0_20px_50px_rgba(0,0,0,0.3)]">
          <div className="flex items-center gap-3">
            <span className="grid size-11 flex-none place-items-center rounded-full bg-gold-500 font-display font-extrabold text-brand-950">
              {t('home.illoInitials')}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold">{t('home.illoName')}</p>
              <p className="truncate text-xs font-medium text-muted">{t('home.illoSchool')}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {tiles.map((tile) => (
              <div key={tile.label} className="overflow-hidden rounded-[10px] border border-line">
                <div className={`h-[30px] ${tile.tone}`} />
                <p className="truncate p-1.5 text-[11px] font-semibold">{tile.label}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {['Node.js', 'SQL', 'React', 'Git'].map((s) => (
              <span
                key={s}
                className="rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-900"
              >
                {s}
              </span>
            ))}
          </div>
        </div>
        <div className="absolute right-[6%] bottom-[9%] w-[52%] overflow-hidden rounded-[18px] bg-white shadow-[0_20px_50px_rgba(0,0,0,0.3)]">
          <TibebEdge />
          <div className="flex items-center gap-3 p-4">
            <div className="relative size-[58px] flex-none">
              <svg viewBox="0 0 58 58" className="size-full -rotate-90">
                <circle cx="29" cy="29" r="24" fill="none" stroke="var(--color-line)" strokeWidth="6" />
                <circle
                  cx="29"
                  cy="29"
                  r="24"
                  fill="none"
                  stroke="var(--color-brand-700)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray="150.8"
                  strokeDashoffset="12.06"
                />
              </svg>
              <span className="absolute inset-0 grid place-items-center font-display text-[15px] font-extrabold">
                92%
              </span>
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{t('home.illoJob')}</p>
              <p className="truncate text-xs font-medium text-muted">{t('home.illoMatch')}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-4 -left-4 max-w-[210px] rounded-2xl bg-gold-500 px-5 py-4 text-brand-950 shadow-[0_16px_40px_rgba(10,38,36,0.25)]">
        <p className="font-display text-[32px] leading-none font-extrabold">{t('home.illoBadgeTitle')}</p>
        <p className="mt-1.5 text-[13px] font-semibold">{t('home.illoBadgeBody')}</p>
      </div>
    </div>
  );
}

function Employers() {
  const { t } = useTranslation();
  const checks = [
    { title: t('home.check1Title'), body: t('home.check1Body') },
    { title: t('home.check2Title'), body: t('home.check2Body') },
    { title: t('home.check3Title'), body: t('home.check3Body') },
  ];
  return (
    <section id="employers" className="relative scroll-mt-4 overflow-hidden bg-brand-950 text-white">
      <img
        src="/city.webp"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover opacity-50"
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-brand-950)_30%,color-mix(in_srgb,var(--color-brand-950)_55%,transparent)_100%)]" />
      <div className="relative mx-auto flex max-w-[1320px] flex-wrap items-center gap-14 px-4 py-20 sm:px-8 lg:py-[100px]">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-5">
          <h2 className="max-w-[640px] font-display text-[40px] leading-none font-extrabold tracking-[-0.03em] text-balance lg:text-[52px]">
            {t('home.employersTitle')}
          </h2>
          <p className="max-w-[560px] text-lg leading-relaxed text-mist">{t('home.employersBody')}</p>
          <div className="mt-1">
            <LinkButton to="/signup?role=employer">{t('home.postJob')}</LinkButton>
          </div>
        </div>
        <div className="min-w-0 flex-[1_1_400px] rounded-[20px] border border-white/15 bg-brand-950/70 px-7 pt-6 pb-2.5 backdrop-blur-sm">
          <h3 className="mb-3.5 font-display text-[22px] font-extrabold">{t('home.checkTitle')}</h3>
          <ul>
            {checks.map((c) => (
              <li key={c.title} className="flex items-start gap-4 border-t border-white/15 py-[18px]">
                <span className="grid size-8 flex-none place-items-center rounded-full bg-gold-500 text-brand-950">
                  <Icon name="check" size={14} />
                </span>
                <div>
                  <p className="text-[17px] font-bold">{c.title}</p>
                  <p className="mt-1 text-[15px] leading-normal text-mist">{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-line bg-surface">
      <TibebEdge />
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-6 px-4 py-10 sm:px-8">
        <Logo />
        <p className="text-[13px] font-medium text-muted">
          {t('home.footer', { year: new Date().getFullYear() })}
        </p>
      </div>
    </footer>
  );
}
