import { useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';
import {
  COMPANY_SIZES,
  INDUSTRIES,
  companyAboutSchema,
  companyBasicsSchema,
  companyInputSchema,
  companyVerificationSchema,
  type CompanyInput,
  type OwnCompany,
} from '@sera/shared';
import type { ZodTypeAny } from 'zod';
import { Icon, TibebEdge } from '../components/brand';
import { FullPageSpinner } from '../components/layouts';
import { Alert, Button, Card, Field, SelectField, TextAreaField } from '../components/ui';
import { useCreateCompany, useOwnCompany, useUpdateCompany } from '../lib/company';
import { apiErrorState, fieldErrors } from '../lib/forms';
import { useMessageText } from '../lib/messages';

type FormState = Record<
  | 'name'
  | 'industry'
  | 'size'
  | 'location'
  | 'website'
  | 'description'
  | 'tinOrRegNo'
  | 'contactName'
  | 'contactPhone',
  string
>;

const empty: FormState = {
  name: '',
  industry: '',
  size: '',
  location: '',
  website: '',
  description: '',
  tinOrRegNo: '',
  contactName: '',
  contactPhone: '',
};

function fromCompany(c: OwnCompany): FormState {
  return {
    name: c.name,
    industry: c.industry ?? '',
    size: c.size ?? '',
    location: c.location ?? '',
    website: c.website ?? '',
    description: c.description ?? '',
    tinOrRegNo: c.tinOrRegNo ?? '',
    contactName: c.contactName ?? '',
    contactPhone: c.contactPhone ?? '',
  };
}

interface SectionProps {
  form: FormState;
  errors: Record<string, string>;
  set: (key: keyof FormState) => (e: { target: { value: string } }) => void;
}

function BasicsFields({ form, errors, set }: SectionProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <Field
        label={t('company.name')}
        value={form.name}
        onChange={set('name')}
        error={errors.name}
        autoComplete="organization"
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          label={t('company.industry')}
          placeholder={t('company.choose')}
          value={form.industry}
          onChange={set('industry')}
          error={errors.industry}
          options={INDUSTRIES.map((v) => ({ value: v, label: t(`company.industries.${v}`) }))}
        />
        <SelectField
          label={t('company.size')}
          placeholder={t('company.choose')}
          value={form.size}
          onChange={set('size')}
          error={errors.size}
          options={COMPANY_SIZES.map((v) => ({ value: v, label: t('company.sizeValue', { size: v }) }))}
        />
      </div>
      <Field
        label={t('company.location')}
        hint={t('company.locationHint')}
        value={form.location}
        onChange={set('location')}
        error={errors.location}
      />
      <Field
        label={t('company.website')}
        hint={t('company.optional')}
        inputMode="url"
        autoComplete="url"
        value={form.website}
        onChange={set('website')}
        error={errors.website}
      />
    </div>
  );
}

function AboutFields({ form, errors, set }: SectionProps) {
  const { t } = useTranslation();
  return (
    <TextAreaField
      label={t('company.description')}
      hint={t('company.descriptionHint', { count: form.description.trim().length })}
      rows={6}
      maxLength={1000}
      value={form.description}
      onChange={set('description')}
      error={errors.description}
    />
  );
}

function VerificationFields({ form, errors, set }: SectionProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <Field
        label={t('company.tin')}
        hint={t('company.tinHint')}
        inputMode="numeric"
        value={form.tinOrRegNo}
        onChange={set('tinOrRegNo')}
        error={errors.tinOrRegNo}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label={t('company.contactName')}
          autoComplete="name"
          value={form.contactName}
          onChange={set('contactName')}
          error={errors.contactName}
        />
        <Field
          label={t('company.contactPhone')}
          hint={t('company.contactPhoneHint')}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={form.contactPhone}
          onChange={set('contactPhone')}
          error={errors.contactPhone}
        />
      </div>
    </div>
  );
}

function useFormState(initial: FormState) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (key: keyof FormState) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((errs) => {
      if (!errs[key]) return errs;
      const next = { ...errs };
      delete next[key];
      return next;
    });
  };
  return { form, setForm, errors, setErrors, set };
}

function PageHeading({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="font-display text-[34px] leading-tight font-extrabold tracking-[-0.02em]">{title}</h1>
      <p className="max-w-xl text-base text-body">{body}</p>
    </div>
  );
}

// ───────────────────────────── Setup wizard ─────────────────────────────

const STEPS: Array<{
  key: 'basics' | 'about' | 'verification';
  schema: ZodTypeAny;
  fields: Array<keyof FormState>;
}> = [
  { key: 'basics', schema: companyBasicsSchema, fields: ['name', 'industry', 'size', 'location', 'website'] },
  { key: 'about', schema: companyAboutSchema, fields: ['description'] },
  {
    key: 'verification',
    schema: companyVerificationSchema,
    fields: ['tinOrRegNo', 'contactName', 'contactPhone'],
  },
];

/** The raw form, once it has passed validation. The API validates and cleans it again. */
const asInput = (form: FormState) => form as unknown as CompanyInput;

export function CompanySetup() {
  const { t } = useTranslation();
  const msg = useMessageText();
  const navigate = useNavigate();
  const own = useOwnCompany();
  const create = useCreateCompany();
  const { form, errors, setErrors, set } = useFormState(empty);
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState('');
  // Set while submitting, so the new company in the cache doesn't trigger the "already set up" redirect.
  const submitting = useRef(false);

  if (own.isPending) return <FullPageSpinner />;
  if (own.data && !submitting.current) return <Navigate to="/employer/company/edit" replace />;

  const current = STEPS[step]!;

  async function next(e: FormEvent) {
    e.preventDefault();
    setMessage('');
    const parsed = current.schema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      window.scrollTo({ top: 0 });
      return;
    }
    const all = companyInputSchema.safeParse(form);
    if (!all.success) {
      const errs = fieldErrors(all.error);
      setErrors(errs);
      const first = STEPS.findIndex((s) => s.fields.some((f) => f in errs));
      if (first >= 0) setStep(first);
      return;
    }
    try {
      submitting.current = true;
      await create.mutateAsync(asInput(form));
      void navigate('/employer', { replace: true, state: { notice: 'submitted' } });
    } catch (err) {
      submitting.current = false;
      const state = apiErrorState(err);
      setErrors(state.fields);
      setMessage(state.message);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <PageHeading title={t('company.setupTitle')} body={t('company.setupBody')} />
      <ol className="grid grid-cols-3 gap-2" aria-label={t('company.progress')}>
        {STEPS.map((s, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <li key={s.key} aria-current={active ? 'step' : undefined} className="flex flex-col gap-2">
              <span
                className={`h-1.5 rounded-full transition-colors duration-300 ${done || active ? 'bg-brand-700' : 'bg-line'}`}
              />
              <span
                className={`flex items-center gap-1.5 text-sm font-semibold ${active ? 'text-ink' : 'text-muted'}`}
              >
                {done ? (
                  <span className="grid size-5 place-items-center rounded-full bg-brand-700 text-white">
                    <Icon name="check" size={11} />
                  </span>
                ) : (
                  <span className="grid size-5 place-items-center rounded-full border border-current text-[11px]">
                    {i + 1}
                  </span>
                )}
                {t(`company.steps.${s.key}`)}
              </span>
            </li>
          );
        })}
      </ol>
      <Card className="overflow-hidden p-0">
        <TibebEdge />
        <form onSubmit={next} noValidate className="flex flex-col gap-6 p-6 sm:p-8">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">
              {t(`company.steps.${current.key}`)}
            </h2>
            <p className="text-sm text-muted">{t(`company.stepIntro.${current.key}`)}</p>
          </div>
          {message && <Alert tone="error">{msg(message)}</Alert>}
          {step === 0 && <BasicsFields form={form} errors={errors} set={set} />}
          {step === 1 && <AboutFields form={form} errors={errors} set={set} />}
          {step === 2 && (
            <>
              <VerificationFields form={form} errors={errors} set={set} />
              <Summary form={form} onEdit={(i) => setStep(i)} />
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            {step > 0 ? (
              <Button type="button" variant="ghost" onClick={() => setStep(step - 1)}>
                <Icon name="arrow-left" size={16} />
                {t('company.back')}
              </Button>
            ) : (
              <Link to="/employer" className="min-h-12 content-center px-2 font-semibold text-brand-700">
                {t('company.cancel')}
              </Link>
            )}
            <Button
              type="submit"
              variant={step === STEPS.length - 1 ? 'primary' : 'teal'}
              loading={create.isPending}
            >
              {step === STEPS.length - 1 ? t('company.submit') : t('company.next')}
              {step < STEPS.length - 1 && <Icon name="arrow-right" size={16} />}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function Summary({ form, onEdit }: { form: FormState; onEdit: (step: number) => void }) {
  const { t } = useTranslation();
  const rows: Array<[string, string, number]> = [
    [t('company.name'), form.name, 0],
    [t('company.industry'), form.industry ? t(`company.industries.${form.industry}`) : '', 0],
    [t('company.size'), form.size ? t('company.sizeValue', { size: form.size }) : '', 0],
    [t('company.location'), form.location, 0],
    [t('company.website'), form.website || '—', 0],
    [t('company.description'), form.description, 1],
  ];
  return (
    <div className="rounded-2xl bg-surface p-5">
      <h3 className="mb-3 text-sm font-bold tracking-[0.06em] text-muted uppercase">
        {t('company.reviewTitle')}
      </h3>
      <dl className="flex flex-col divide-y divide-line">
        {rows.map(([label, value, step]) => (
          <div key={label} className="flex items-start gap-4 py-2.5">
            <dt className="w-32 flex-none text-sm text-muted">{label}</dt>
            <dd className="min-w-0 flex-1 text-sm font-medium break-words whitespace-pre-line">{value}</dd>
            <button
              type="button"
              onClick={() => onEdit(step)}
              className="min-h-8 text-sm font-semibold text-brand-700 underline"
            >
              {t('company.change')}
            </button>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-body">{t('company.reviewNote')}</p>
    </div>
  );
}

// ───────────────────────────── Edit ─────────────────────────────

export function CompanyEdit() {
  const own = useOwnCompany();
  if (own.isPending) return <FullPageSpinner />;
  if (!own.data) return <Navigate to="/employer/company/new" replace />;
  return <EditForm company={own.data} />;
}

function EditForm({ company }: { company: OwnCompany }) {
  const { t } = useTranslation();
  const msg = useMessageText();
  const navigate = useNavigate();
  const update = useUpdateCompany();
  const { form, errors, setErrors, set } = useFormState(fromCompany(company));
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage('');
    setSaved(false);
    const parsed = companyInputSchema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    try {
      const res = await update.mutateAsync(asInput(form));
      if (res.backToReview || company.verificationStatus === 'REJECTED') {
        void navigate('/employer', { replace: true, state: { notice: 'resubmitted' } });
      } else {
        setSaved(true);
      }
    } catch (err) {
      const state = apiErrorState(err);
      setErrors(state.fields);
      setMessage(state.message);
    }
  }

  const rejected = company.verificationStatus === 'REJECTED';
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <PageHeading title={t('company.editTitle')} body={t('company.editBody')} />
      {rejected && company.rejectionReason && (
        <div className="rounded-2xl border border-danger/30 bg-danger-50 p-5">
          <p className="text-sm font-bold text-danger">{t('company.rejectedReason')}</p>
          <p className="mt-1 text-base whitespace-pre-line text-ink">{company.rejectionReason}</p>
        </div>
      )}
      {company.verificationStatus === 'VERIFIED' && <Alert>{t('company.verifiedEditNote')}</Alert>}
      <Card className="overflow-hidden p-0">
        <TibebEdge />
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-8 p-6 sm:p-8">
          {message && <Alert tone="error">{msg(message)}</Alert>}
          {saved && <Alert tone="success">{t('company.saved')}</Alert>}
          <section className="flex flex-col gap-5">
            <h2 className="font-display text-xl font-extrabold">{t('company.steps.basics')}</h2>
            <BasicsFields form={form} errors={errors} set={set} />
          </section>
          <section className="flex flex-col gap-5 border-t border-line pt-6">
            <h2 className="font-display text-xl font-extrabold">{t('company.steps.about')}</h2>
            <AboutFields form={form} errors={errors} set={set} />
          </section>
          <section className="flex flex-col gap-5 border-t border-line pt-6">
            <h2 className="font-display text-xl font-extrabold">{t('company.steps.verification')}</h2>
            <VerificationFields form={form} errors={errors} set={set} />
          </section>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <Link to="/employer" className="min-h-12 content-center px-2 font-semibold text-brand-700">
              {t('company.cancel')}
            </Link>
            <Button type="submit" loading={update.isPending}>
              {rejected ? t('company.resubmit') : t('company.save')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
