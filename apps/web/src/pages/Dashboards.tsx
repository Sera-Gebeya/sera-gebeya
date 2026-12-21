import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Icon, Tibeb } from '../components/brand';
import { CompanyBadge } from '../components/jobs';
import { FullPageSpinner } from '../components/layouts';
import { Alert, Card, Chip, LinkButton } from '../components/ui';
import { useOwnCompany } from '../lib/company';
import { useOwnListings } from '../lib/employer-listings';
import { api } from '../lib/api';
import { useMe } from '../lib/auth';
import { addisNow, formatDate } from '../lib/ethiopian-date';
import { useNow } from '../lib/use-now';

function Hero({ title, body }: { title: string; body: string }) {
  const { t, i18n } = useTranslation();
  const { data: user } = useMe();
  const today = addisNow(useNow(60_000));
  return (
    <div className="relative overflow-hidden rounded-3xl bg-brand-950 text-white">
      <img
        src="/city.webp"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover object-[center_62%] opacity-70"
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-brand-950)_30%,color-mix(in_srgb,var(--color-brand-950)_40%,transparent)_100%)]" />
      <div className="relative flex flex-col gap-3 p-8 sm:p-10">
        <span className="text-sm font-bold text-gold-500">
          {formatDate(today, i18n.language, { weekday: true })}
        </span>
        <span className="text-lg font-semibold text-gold-300">
          {t('dashboard.greeting', { name: user?.name ?? '' })}
        </span>
        <h1 className="font-display text-4xl leading-tight font-extrabold tracking-[-0.03em] sm:text-[44px]">
          {title}
        </h1>
        <p className="max-w-2xl text-[17px] leading-relaxed text-mist">{body}</p>
        {user && (
          <p className="text-sm text-mint">{t('dashboard.loggedInAs', { role: t(`roles.${user.role}`) })}</p>
        )}
      </div>
      <Tibeb className="relative" />
    </div>
  );
}

export function CandidateDashboard() {
  const { t } = useTranslation();
  return <Hero title={t('dashboard.candidateTitle')} body={t('dashboard.candidateBody')} />;
}

export function EmployerDashboard() {
  const { t } = useTranslation();
  const location = useLocation();
  const notice = (location.state as { notice?: 'submitted' | 'resubmitted' } | null)?.notice;
  return (
    <div className="flex flex-col gap-6">
      <Hero title={t('dashboard.employerTitle')} body={t('dashboard.employerBody')} />
      {notice && <Alert tone="success">{t(`company.notice.${notice}`)}</Alert>}
      <CompanyStatus />
      <JobsSummary />
    </div>
  );
}

function JobsSummary() {
  const { t } = useTranslation();
  const company = useOwnCompany();
  const { data } = useOwnListings();
  if (!company.data) return null;
  const live = data?.filter((l) => l.displayStatus === 'LIVE').length ?? 0;
  const drafts = data?.filter((l) => l.displayStatus === 'DRAFT').length ?? 0;
  return (
    <Card className="flex flex-wrap items-center justify-between gap-5">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">{t('jobs.myJobsTitle')}</h2>
        <p className="text-body">{data ? t('jobs.summary', { live, drafts }) : '…'}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <LinkButton to="/employer/jobs" variant="outline">
          {t('jobs.manage')}
        </LinkButton>
        <LinkButton to="/employer/jobs/new">
          <Icon name="plus" size={16} />
          {t('jobs.postJob')}
        </LinkButton>
      </div>
    </Card>
  );
}

function CompanyStatus() {
  const { t, i18n } = useTranslation();
  const { data: company, isPending, isError } = useOwnCompany();
  if (isPending) return <FullPageSpinner />;
  if (isError) return <Alert tone="error">{t('errors.generic')}</Alert>;

  if (!company) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-6 overflow-hidden p-0">
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-2 p-6 sm:p-8">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">
            {t('company.startTitle')}
          </h2>
          <p className="max-w-xl text-base text-body">{t('company.startBody')}</p>
        </div>
        <div className="px-6 pb-6 sm:px-8 sm:pb-0">
          <LinkButton to="/employer/company/new">{t('company.startCta')}</LinkButton>
        </div>
      </Card>
    );
  }

  const submitted = company.submittedAt ? formatDate(new Date(company.submittedAt), i18n.language) : '';
  const tone = { VERIFIED: 'teal', PENDING: 'gold', REJECTED: 'danger', UNSUBMITTED: 'neutral' } as const;
  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-4">
        <CompanyBadge name={company.name} slug={company.slug} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">{company.name}</h2>
          <p className="text-sm text-muted">
            {[
              company.industry &&
                t(`company.industries.${company.industry}`, { defaultValue: company.industry }),
              company.location,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <Chip tone={tone[company.verificationStatus]}>
          {company.verificationStatus === 'VERIFIED' && <Icon name="verified" size={14} />}
          {t(`verification.${company.verificationStatus}`)}
        </Chip>
      </div>

      {company.verificationStatus === 'PENDING' && (
        <p className="text-base text-body">{t('company.pendingBody', { date: submitted })}</p>
      )}
      {company.verificationStatus === 'REJECTED' && (
        <div className="rounded-xl border border-danger/30 bg-danger-50 p-4">
          <p className="text-sm font-bold text-danger">{t('company.rejectedReason')}</p>
          <p className="mt-1 whitespace-pre-line text-ink">{company.rejectionReason}</p>
        </div>
      )}
      {company.verificationStatus === 'VERIFIED' && (
        <p className="text-base text-body">{t('company.verifiedBody')}</p>
      )}

      <div className="flex flex-wrap gap-3">
        {company.verificationStatus === 'REJECTED' ? (
          <LinkButton to="/employer/company/edit">{t('company.fixCta')}</LinkButton>
        ) : (
          <LinkButton to="/employer/company/edit" variant="outline">
            {t('company.editCta')}
          </LinkButton>
        )}
        {company.verificationStatus === 'VERIFIED' && (
          <LinkButton to={`/companies/${company.slug}`} variant="teal">
            {t('company.viewPage')}
            <Icon name="arrow-right" size={16} />
          </LinkButton>
        )}
      </div>
    </Card>
  );
}

export function AdminDashboard() {
  const { t } = useTranslation();
  const { data } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => api<{ users: number; pendingVerifications: number }>('/admin/overview'),
  });
  return (
    <div className="flex flex-col gap-6">
      <Hero title={t('dashboard.adminTitle')} body={t('dashboard.adminBody')} />
      <div className="flex flex-wrap gap-6">
        <Card className="flex flex-[1_1_240px] flex-col gap-1">
          <span className="font-display text-4xl font-extrabold text-brand-700">{data?.users ?? '–'}</span>
          <span className="text-muted">{t('dashboard.adminUsers')}</span>
        </Card>
        <Card className="flex flex-[1_1_240px] flex-col gap-1">
          <span className="font-display text-4xl font-extrabold text-earth-700">
            {data?.pendingVerifications ?? '–'}
          </span>
          <span className="text-muted">{t('dashboard.adminPending')}</span>
          <Link
            to="/admin/companies"
            className="mt-2 inline-flex items-center gap-1.5 font-semibold text-brand-700"
          >
            {t('admin.reviewCta')}
            <Icon name="arrow-right" size={16} />
          </Link>
        </Card>
      </div>
    </div>
  );
}
