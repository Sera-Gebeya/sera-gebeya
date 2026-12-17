import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { UserDto } from '@sera/shared';
import { AuthLayout } from '../components/layouts';
import { Alert, LinkButton, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { homeFor, reloadMe, useMe } from '../lib/auth';

export function VerifyEmail() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [state, setState] = useState<'checking' | 'ok' | 'failed'>('checking');
  const started = useRef(false); // links are single-use: never send twice (React StrictMode runs effects twice)

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = params.get('token');
    if (!token) return setState('failed');
    api<{ user: UserDto | null }>('/auth/verify-email', { body: { token } })
      .then(async () => {
        await reloadMe(qc).catch(() => undefined); // so the "confirm your email" banner disappears
        setState('ok');
      })
      .catch(() => setState('failed'));
  }, [params, qc]);

  return (
    <AuthLayout
      title={t(state === 'failed' ? 'verify.failed' : state === 'ok' ? 'verify.success' : 'verify.checking')}
    >
      {state === 'checking' && (
        <div className="text-brand-700">
          <Spinner />
        </div>
      )}
      {state === 'ok' && (
        <LinkButton to={me ? homeFor(me.role) : '/login'}>{t('verify.continue')}</LinkButton>
      )}
      {state === 'failed' && (
        <>
          <Alert tone="error">{t('verify.failed')}</Alert>
          <LinkButton to={me ? homeFor(me.role) : '/login'} variant="outline">
            {t('verify.continue')}
          </LinkButton>
        </>
      )}
    </AuthLayout>
  );
}
