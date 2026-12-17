import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Tibeb } from '../components/brand';
import { FullPageSpinner } from '../components/layouts';
import { Card, Chip } from '../components/ui';
import { api } from '../lib/api';
import { useMe } from '../lib/auth';

function Hero({ title, body }: { title: string; body: string }) {
  const { t } = useTranslation();
  const { data: user } = useMe();
  return (
    <div className="overflow-hidden rounded-3xl bg-brand-900 text-white">
      <Tibeb />
      <div className="flex flex-col gap-3 p-8">
        <span className="font-semibold text-gold-300">
          {t('dashboard.greeting', { name: user?.name ?? '' })}
        </span>
        <h1 className="font-display text-4xl leading-tight font-extrabold">{title}</h1>
        <p className="max-w-2xl text-[17px] text-[#d9e8e4]">{body}</p>
        {user && (
          <p className="text-sm text-[#b9d3cd]">
            {t('dashboard.loggedInAs', { role: t(`roles.${user.role}`) })}
          </p>
        )}
      </div>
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
        <h2 className="font-display text-2xl font-bold text-brand-900">{t('dashboard.employerCompanies')}</h2>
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
