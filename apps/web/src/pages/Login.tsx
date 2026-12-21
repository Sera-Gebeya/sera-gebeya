import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMessageText } from '../lib/messages';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { loginSchema } from '@sera/shared';
import { AuthLayout } from '../components/layouts';
import { Alert, Button, Field, PasswordField } from '../components/ui';
import { homeFor, useLogin } from '../lib/auth';
import { apiErrorState, fieldErrors, safeNext } from '../lib/forms';

export function Login() {
  const { t } = useTranslation();
  const msg = useMessageText();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const login = useLogin();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage('');
    const parsed = loginSchema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    try {
      const { user } = await login.mutateAsync(parsed.data);
      void navigate(safeNext(params.get('next')) ?? homeFor(user.role), { replace: true });
    } catch (err) {
      const state = apiErrorState(err);
      setErrors(state.fields);
      setMessage(state.message);
    }
  }

  return (
    <AuthLayout title={t('login.title')}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        {message && <Alert tone="error">{msg(message)}</Alert>}
        <Field
          label={t('auth.email')}
          type="email"
          autoComplete="email"
          inputMode="email"
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          error={errors.email}
        />
        <PasswordField
          label={t('auth.password')}
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          error={errors.password}
        />
        <Link to="/forgot-password" className="-mt-2 self-start text-sm font-semibold text-brand-700">
          {t('login.forgot')}
        </Link>
        <Button type="submit" loading={login.isPending}>
          {t('login.submit')}
        </Button>
        <p className="text-[15px] text-muted">
          {t('login.noAccount')}{' '}
          <Link to="/signup" className="font-semibold text-brand-700">
            {t('nav.signup')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
