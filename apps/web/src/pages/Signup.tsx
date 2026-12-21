import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useMessageText } from '../lib/messages';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { registerSchema, type SignupRole } from '@sera/shared';
import { AuthLayout } from '../components/layouts';
import { Alert, Button, Field, PasswordField } from '../components/ui';
import { homeFor, useRegister } from '../lib/auth';
import { apiErrorState, fieldErrors } from '../lib/forms';

function RoleOption(props: {
  value: SignupRole;
  checked: boolean;
  onChange: (v: SignupRole) => void;
  title: string;
  hint: string;
}) {
  return (
    <label
      className={`flex flex-1 cursor-pointer flex-col gap-1 rounded-2xl border-2 p-4 transition-colors ${
        props.checked ? 'border-brand-700 bg-brand-50' : 'border-line bg-white hover:border-brand-100'
      }`}
    >
      <span className="flex items-center gap-2">
        <input
          type="radio"
          name="role"
          value={props.value}
          checked={props.checked}
          onChange={() => props.onChange(props.value)}
          className="size-4 accent-brand-700"
        />
        <span className="font-semibold text-ink">{props.title}</span>
      </span>
      <span className="pl-6 text-sm text-muted">{props.hint}</span>
    </label>
  );
}

export function Signup() {
  const { t, i18n } = useTranslation();
  const msg = useMessageText();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const register = useRegister();
  const [role, setRole] = useState<SignupRole>(params.get('role') === 'employer' ? 'EMPLOYER' : 'CANDIDATE');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage('');
    const parsed = registerSchema.safeParse({
      ...form,
      role,
      locale: i18n.resolvedLanguage === 'am' ? 'am' : 'en',
    });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    try {
      const { user } = await register.mutateAsync(parsed.data);
      void navigate(homeFor(user.role), { replace: true });
    } catch (err) {
      const state = apiErrorState(err);
      setErrors(state.fields);
      setMessage(state.message);
    }
  }

  return (
    <AuthLayout title={t('signup.title')}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-sm font-semibold text-ink">{t('signup.roleQuestion')}</legend>
          <div className="flex flex-col gap-3 sm:flex-row">
            <RoleOption
              value="CANDIDATE"
              checked={role === 'CANDIDATE'}
              onChange={setRole}
              title={t('signup.candidate')}
              hint={t('signup.candidateHint')}
            />
            <RoleOption
              value="EMPLOYER"
              checked={role === 'EMPLOYER'}
              onChange={setRole}
              title={t('signup.employer')}
              hint={t('signup.employerHint')}
            />
          </div>
        </fieldset>
        {message && <Alert tone="error">{msg(message)}</Alert>}
        <Field
          label={t('auth.name')}
          autoComplete="name"
          value={form.name}
          onChange={set('name')}
          error={errors.name}
        />
        <Field
          label={t('auth.email')}
          type="email"
          autoComplete="email"
          inputMode="email"
          value={form.email}
          onChange={set('email')}
          error={errors.email}
        />
        <PasswordField
          label={t('auth.password')}
          autoComplete="new-password"
          hint={t('auth.passwordHint')}
          value={form.password}
          onChange={set('password')}
          error={errors.password}
        />
        <Button type="submit" loading={register.isPending}>
          {t('signup.submit')}
        </Button>
        <p className="text-sm text-muted">{t('signup.terms')}</p>
        <p className="text-[15px] text-muted">
          {t('signup.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-brand-700">
            {t('nav.login')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
