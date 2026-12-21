import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { rejectCompanySchema, type AdminCompany, type VerificationStatus } from '@sera/shared';
import { Icon, TibebEdge } from '../components/brand';
import { CompanyBadge } from '../components/jobs';
import { FullPageSpinner } from '../components/layouts';
import { Alert, Button, Card, TextAreaField } from '../components/ui';
import { useAdminCompanies, useDecideCompany } from '../lib/company';
import { formatDate } from '../lib/ethiopian-date';
import { apiErrorState, fieldErrors } from '../lib/forms';
import { useMessageText } from '../lib/messages';

const TABS: VerificationStatus[] = ['PENDING', 'VERIFIED', 'REJECTED'];

export function AdminCompanies() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<VerificationStatus>('PENDING');
  const [done, setDone] = useState<{ name: string; decision: 'approve' | 'reject' } | null>(null);
  const { data, isPending, isError, refetch } = useAdminCompanies(status);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[34px] leading-tight font-extrabold tracking-[-0.02em]">
          {t('admin.queueTitle')}
        </h1>
        <p className="max-w-2xl text-base text-body">{t('admin.queueBody')}</p>
      </div>

      <div role="tablist" aria-label={t('admin.filter')} className="flex flex-wrap gap-2">
        {TABS.map((s) => (
          <button
            key={s}
            role="tab"
            type="button"
            aria-selected={status === s}
            onClick={() => {
              setStatus(s);
              setDone(null);
            }}
            className={`min-h-11 rounded-full border-[1.5px] px-4 text-sm font-semibold transition-colors ${
              status === s
                ? 'border-ink bg-ink text-white'
                : 'border-line bg-white text-ink hover:border-brand-700'
            }`}
          >
            {t(`verification.${s}`)}
          </button>
        ))}
      </div>

      {done && (
        <Alert tone="success">
          {t(done.decision === 'approve' ? 'admin.approvedNotice' : 'admin.rejectedNotice', {
            name: done.name,
          })}
        </Alert>
      )}

      {isPending ? (
        <FullPageSpinner />
      ) : isError ? (
        <div className="flex flex-col items-start gap-3">
          <Alert tone="error">{t('errors.generic')}</Alert>
          <Button variant="ghost" onClick={() => void refetch()}>
            {t('home.retry')}
          </Button>
        </div>
      ) : data.length === 0 ? (
        <Card className="flex flex-col gap-1">
          <p className="font-display text-xl font-bold">{t(`admin.empty.${status}`)}</p>
          {status === 'PENDING' && <p className="text-body">{t('admin.emptyPendingBody')}</p>}
        </Card>
      ) : (
        <ul className="flex flex-col gap-5">
          {data.map((c) => (
            <li key={c.id}>
              <CompanyReview company={c} onDecided={(decision) => setDone({ name: c.name, decision })} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CompanyReview({
  company: c,
  onDecided,
}: {
  company: AdminCompany;
  onDecided: (decision: 'approve' | 'reject') => void;
}) {
  const { t, i18n } = useTranslation();
  const msg = useMessageText();
  const decide = useDecideCompany();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const date = (iso: string | null) => (iso ? formatDate(new Date(iso), i18n.language) : '—');

  async function act(decision: 'approve' | 'reject') {
    setMessage('');
    if (decision === 'reject') {
      const parsed = rejectCompanySchema.safeParse({ reason });
      if (!parsed.success) return setError(fieldErrors(parsed.error).reason ?? '');
    }
    setError('');
    try {
      await decide.mutateAsync({ id: c.id, decision, reason });
      onDecided(decision);
    } catch (err) {
      const state = apiErrorState(err);
      setError(state.fields.reason ?? '');
      setMessage(state.message);
    }
  }

  const details: Array<[string, string]> = [
    [
      t('company.industry'),
      c.industry ? t(`company.industries.${c.industry}`, { defaultValue: c.industry }) : '—',
    ],
    [t('company.size'), c.size ? t('company.sizeValue', { size: c.size }) : '—'],
    [t('company.location'), c.location ?? '—'],
    [t('company.tin'), c.tinOrRegNo ?? '—'],
    [t('company.contactName'), c.contactName ?? '—'],
    [t('admin.owner'), c.owner ? `${c.owner.name} · ${c.owner.email}` : '—'],
    [t('admin.submitted'), date(c.submittedAt)],
  ];

  return (
    <Card className="overflow-hidden p-0">
      <TibebEdge />
      <div className="flex flex-col gap-5 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-4">
          <CompanyBadge name={c.name} slug={c.slug} />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">{c.name}</h2>
            {c.website && (
              <a
                href={c.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-sm font-medium text-brand-700 underline"
              >
                {c.website.replace(/^https?:\/\//, '')}
              </a>
            )}
          </div>
        </div>

        <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {details.map(([label, value]) => (
            <div key={label} className="flex flex-col">
              <dt className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">{label}</dt>
              <dd className="text-[15px] font-medium break-words">{value}</dd>
            </div>
          ))}
          <div className="flex flex-col">
            <dt className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">
              {t('company.contactPhone')}
            </dt>
            <dd className="text-[15px] font-medium">
              {c.contactPhone ? (
                <a href={`tel:${c.contactPhone}`} className="text-brand-700 underline">
                  {c.contactPhone}
                </a>
              ) : (
                '—'
              )}
            </dd>
          </div>
        </dl>

        {c.description && (
          <div className="rounded-xl bg-surface p-4">
            <p className="text-xs font-semibold tracking-[0.06em] text-muted uppercase">
              {t('company.description')}
            </p>
            <p className="mt-1 text-[15px] leading-relaxed whitespace-pre-line">{c.description}</p>
          </div>
        )}

        {c.verificationStatus === 'REJECTED' && c.rejectionReason && (
          <div className="rounded-xl border border-danger/30 bg-danger-50 p-4">
            <p className="text-sm font-bold text-danger">{t('company.rejectedReason')}</p>
            <p className="mt-1 whitespace-pre-line">{c.rejectionReason}</p>
          </div>
        )}

        {message && <Alert tone="error">{msg(message)}</Alert>}

        {c.verificationStatus === 'PENDING' &&
          (rejecting ? (
            <div className="flex flex-col gap-4 border-t border-line pt-5">
              <TextAreaField
                label={t('admin.reasonLabel')}
                hint={t('admin.reasonHint')}
                rows={3}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                error={error}
                autoFocus
              />
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  className="border-danger text-danger hover:border-danger"
                  loading={decide.isPending}
                  onClick={() => void act('reject')}
                >
                  {t('admin.confirmReject')}
                </Button>
                <Button variant="ghost" onClick={() => setRejecting(false)}>
                  {t('company.cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3 border-t border-line pt-5">
              <Button variant="teal" loading={decide.isPending} onClick={() => void act('approve')}>
                <Icon name="check" size={16} />
                {t('admin.approve')}
              </Button>
              <Button variant="outline" onClick={() => setRejecting(true)}>
                {t('admin.reject')}
              </Button>
            </div>
          ))}
      </div>
    </Card>
  );
}
