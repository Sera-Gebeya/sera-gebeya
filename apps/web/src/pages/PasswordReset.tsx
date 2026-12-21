import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMessageText } from '../lib/messages';
import { Link, useSearchParams } from 'react-router';
import { forgotPasswordSchema, resetPasswordSchema } from '@sera/shared';
import { AuthLayout } from '../components/layouts';
import { Alert, Button, Field, LinkButton, PasswordField } from '../components/ui';
import { api } from '../lib/api';
import { apiErrorState, fieldErrors } from '../lib/forms';

export function ForgotPassword() {
  const { t } = useTranslation();
  const msg = useMessageText();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage('');
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) return setError(fieldErrors(parsed.error).email ?? '');
    setError('');
    setBusy(true);
    try {
      await api('/auth/forgot-password', { body: parsed.data });
      setSentTo(parsed.data.email);
    } catch (err) {
      setMessage(apiErrorState(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('forgot.title')}>
      {sentTo ? (
        <div className="flex flex-col gap-5">
          <Alert tone="success">{t('forgot.sent', { email: sentTo })}</Alert>
          <LinkButton to="/login" variant="outline">
            {t('forgot.back')}
          </LinkButton>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <p className="text-[15px] leading-relaxed text-muted">{t('forgot.body')}</p>
          {message && <Alert tone="error">{msg(message)}</Alert>}
          <Field
            label={t('auth.email')}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
          />
          <Button type="submit" loading={busy}>
            {t('forgot.submit')}
          </Button>
          <Link to="/login" className="text-sm font-semibold text-brand-700">
            {t('forgot.back')}
          </Link>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPassword() {
  const { t } = useTranslation();
  const msg = useMessageText();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage('');
    const parsed = resetPasswordSchema.safeParse({ token, password });
    if (!parsed.success) {
      const errs = fieldErrors(parsed.error);
      if (errs.token) return setMessage(t('reset.missingToken'));
      return setError(errs.password ?? '');
    }
    setError('');
    setBusy(true);
    try {
      await api('/auth/reset-password', { body: parsed.data });
      setDone(true);
    } catch (err) {
      const state = apiErrorState(err);
      setError(state.fields.password ?? '');
      setMessage(state.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('reset.title')}>
      {done ? (
        <div className="flex flex-col gap-5">
          <Alert tone="success">{t('reset.done')}</Alert>
          <LinkButton to="/login">{t('reset.login')}</LinkButton>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          {!token && <Alert tone="error">{t('reset.missingToken')}</Alert>}
          {message && <Alert tone="error">{msg(message)}</Alert>}
          <PasswordField
            label={t('auth.newPassword')}
            autoComplete="new-password"
            hint={t('auth.passwordHint')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error}
          />
          <Button type="submit" loading={busy} disabled={!token}>
            {t('reset.submit')}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
