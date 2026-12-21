import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import type { DisplayStatus, OwnListing } from '@sera/shared';
import { Icon } from '../components/brand';
import { FullPageSpinner } from '../components/layouts';
import { Alert, Button, Card, Chip, LinkButton } from '../components/ui';
import { useOwnCompany } from '../lib/company';
import { useCloseListing, useOwnListings, usePublishListing } from '../lib/employer-listings';
import { apiErrorState } from '../lib/forms';
import { formatDeadline, formatSalary } from '../lib/listings';
import { useMessageText } from '../lib/messages';

const TONE: Record<DisplayStatus, 'teal' | 'gold' | 'neutral' | 'danger'> = {
  LIVE: 'teal',
  DRAFT: 'gold',
  CLOSED: 'neutral',
  EXPIRED: 'neutral',
  HIDDEN: 'danger',
};

export function EmployerJobs() {
  const { t } = useTranslation();
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;
  const company = useOwnCompany();
  const { data, isPending, isError, refetch } = useOwnListings();
  const verified = company.data?.verificationStatus === 'VERIFIED';

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[34px] leading-tight font-extrabold tracking-[-0.02em]">
            {t('jobs.myJobsTitle')}
          </h1>
          <p className="max-w-xl text-base text-body">
            {verified ? t('jobs.myJobsBody') : t('jobs.myJobsPendingBody')}
          </p>
        </div>
        {company.data && (
          <LinkButton to="/employer/jobs/new">
            <Icon name="plus" size={16} />
            {t('jobs.postJob')}
          </LinkButton>
        )}
      </div>

      {notice && <Alert tone="success">{t(`jobs.notice.${notice}`)}</Alert>}

      {company.isPending || isPending ? (
        <FullPageSpinner />
      ) : !company.data ? (
        <Card className="flex flex-col items-start gap-3">
          <p className="font-display text-xl font-bold">{t('jobs.needCompanyTitle')}</p>
          <LinkButton to="/employer/company/new">{t('company.startCta')}</LinkButton>
        </Card>
      ) : isError ? (
        <div className="flex flex-col items-start gap-3">
          <Alert tone="error">{t('errors.generic')}</Alert>
          <Button variant="ghost" onClick={() => void refetch()}>
            {t('home.retry')}
          </Button>
        </div>
      ) : data.length === 0 ? (
        <Card className="flex flex-col items-start gap-2">
          <p className="font-display text-xl font-bold">{t('jobs.emptyTitle')}</p>
          <p className="max-w-lg text-body">{t('jobs.emptyBody')}</p>
        </Card>
      ) : (
        <ul className="flex flex-col border-t-2 border-ink">
          {data.map((l) => (
            <JobManageRow key={l.id} listing={l} canPublish={verified} />
          ))}
        </ul>
      )}
    </div>
  );
}

function JobManageRow({ listing: l, canPublish }: { listing: OwnListing; canPublish: boolean }) {
  const { t, i18n } = useTranslation();
  const msg = useMessageText();
  const publish = usePublishListing();
  const close = useCloseListing();
  const [error, setError] = useState('');
  const salary = formatSalary(l, t, i18n.language);

  async function run(action: 'publish' | 'close') {
    setError('');
    try {
      await (action === 'publish' ? publish : close).mutateAsync(l.id);
    } catch (err) {
      const state = apiErrorState(err);
      setError(state.fields.deadline ?? state.message);
    }
  }

  const reopenable = (l.displayStatus === 'CLOSED' || l.displayStatus === 'DRAFT') && canPublish;
  return (
    <li className="flex flex-col gap-3 border-b border-line py-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="min-w-0 flex-[1_1_280px]">
          <div className="flex flex-wrap items-center gap-2">
            {l.displayStatus === 'LIVE' ? (
              <Link to={`/jobs/${l.id}`} className="text-[19px] font-bold text-ink hover:text-brand-700">
                {l.title}
              </Link>
            ) : (
              <span className="text-[19px] font-bold">{l.title}</span>
            )}
            <Chip tone={TONE[l.displayStatus]}>{t(`jobs.status.${l.displayStatus}`)}</Chip>
          </div>
          <p className="mt-1 text-sm font-medium text-muted">
            {[t(`jobs.type.${l.employmentType}`), t(`jobs.mode.${l.workMode}`), l.location, salary]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <span className="text-[13px] font-medium text-muted">{formatDeadline(l, t, i18n.language)}</span>
        <div className="flex flex-wrap gap-2">
          <LinkButton to={`/employer/jobs/${l.id}/edit`} variant="outline" className="min-h-11 px-4 text-sm">
            {t('jobs.edit')}
          </LinkButton>
          {l.displayStatus === 'LIVE' && (
            <Button
              variant="ghost"
              className="min-h-11 px-4 text-sm"
              loading={close.isPending}
              onClick={() => void run('close')}
            >
              {t('jobs.close')}
            </Button>
          )}
          {reopenable && (
            <Button
              variant="teal"
              className="min-h-11 px-4 text-sm"
              loading={publish.isPending}
              onClick={() => void run('publish')}
            >
              {l.displayStatus === 'DRAFT' ? t('jobForm.publish') : t('jobs.reopen')}
            </Button>
          )}
        </div>
      </div>
      {l.displayStatus === 'EXPIRED' && <p className="text-sm text-body">{t('jobs.expiredHint')}</p>}
      {error && <Alert tone="error">{msg(error)}</Alert>}
    </li>
  );
}
