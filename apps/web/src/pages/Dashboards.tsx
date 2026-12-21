import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Tibeb } from '../components/brand';
import { FullPageSpinner } from '../components/layouts';
import { Card, Chip } from '../components/ui';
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

type EmployerOverview = { companies: Array<{ name: string; verificationStatus: string }> };

export function EmployerDashboard() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['employer', 'overview'],
    queryFn: () => api<EmployerOverview>('/employer/overview'),
  });
  return (
    <div className="flex flex-col gap-6">
      <Hero title={t('dashboard.employerTitle')} body={t('dashboard.employerBody')} />
      <Card className="flex flex-col gap-4">
        <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em] text-ink">
          {t('dashboard.employerCompanies')}
        </h2>
        {isLoading ? (
          <FullPageSpinner />
        ) : data?.companies.length ? (
          <ul className="flex flex-col gap-3">
            {data.companies.map((c) => (
              <li
                key={c.name}
                className="flex items-center justify-between gap-4 rounded-xl bg-surface px-4 py-3"
              >
                <span className="font-semibold">{c.name}</span>
                <Chip tone={c.verificationStatus === 'VERIFIED' ? 'teal' : 'gold'}>
                  {t(`verification.${c.verificationStatus}`)}
                </Chip>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">{t('dashboard.employerNoCompany')}</p>
        )}
      </Card>
    </div>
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
        </Card>
      </div>
    </div>
  );
}
