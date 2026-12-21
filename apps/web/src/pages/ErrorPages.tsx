import { useTranslation } from 'react-i18next';
import { SiteHeader } from '../components/layouts';
import { LinkButton } from '../components/ui';
import { homeFor, useMe } from '../lib/auth';

function ErrorPage({ title, body }: { title: string; body: string }) {
  const { t } = useTranslation();
  const { data: user } = useMe();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4">
        <h1 className="font-display text-4xl font-extrabold tracking-[-0.03em] text-ink">{title}</h1>
        <p className="text-lg text-muted">{body}</p>
        <LinkButton to={user ? homeFor(user.role) : '/'}>{t('errors.goHome')}</LinkButton>
      </main>
    </div>
  );
}

export function Forbidden() {
  const { t } = useTranslation();
  return <ErrorPage title={t('errors.forbiddenTitle')} body={t('errors.forbiddenBody')} />;
}

export function NotFound() {
  const { t } = useTranslation();
  return <ErrorPage title={t('errors.notFoundTitle')} body={t('errors.notFoundBody')} />;
}
