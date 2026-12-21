import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import {
  DEADLINE_MAX_DAYS,
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  WORK_MODES,
  deadlineProblem,
  SALARY_MISSING,
  salaryMissing,
  listingInputSchema,
  todayInAddis,
  type ListingInput,
  type OwnListing,
} from '@sera/shared';
import { TibebEdge } from '../components/brand';
import { FullPageSpinner } from '../components/layouts';
import { SkillPicker, type PickedSkill } from '../components/SkillPicker';
import { Alert, Button, Field, SelectField, TextAreaField } from '../components/ui';
import { useOwnCompany } from '../lib/company';
import { useCreateListing, useOwnListing, useUpdateListing } from '../lib/employer-listings';
import { formatOtherCalendar, parseCalendarDate } from '../lib/ethiopian-date';
import { apiErrorState, fieldErrors } from '../lib/forms';
import { useMessageText } from '../lib/messages';

interface FormState {
  title: string;
  employmentType: string;
  workMode: string;
  location: string;
  salaryMin: string;
  salaryMax: string;
  salaryNegotiable: boolean;
  experienceLevel: string;
  deadline: string;
  description: string;
  skills: PickedSkill[];
}

const addDays = (iso: string, n: number) => {
  const d = parseCalendarDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

function blank(location: string): FormState {
  return {
    title: '',
    employmentType: '',
    workMode: '',
    location,
    salaryMin: '',
    salaryMax: '',
    salaryNegotiable: false,
    experienceLevel: '',
    deadline: addDays(todayInAddis(), 21),
    description: '',
    skills: [],
  };
}

function fromListing(l: OwnListing): FormState {
  return {
    title: l.title,
    employmentType: l.employmentType,
    workMode: l.workMode,
    location: l.location,
    salaryMin: l.salaryMin?.toString() ?? '',
    salaryMax: l.salaryMax?.toString() ?? '',
    salaryNegotiable: l.salaryNegotiable,
    experienceLevel: l.experienceLevel,
    deadline: l.deadline,
    description: l.description,
    skills: l.skills,
  };
}

const toInput = (f: FormState) =>
  ({
    ...f,
    skills: f.skills.map(({ skillId, required }) => ({ skillId, required })),
  }) as unknown as ListingInput;

export function JobNew() {
  const company = useOwnCompany();
  if (company.isPending) return <FullPageSpinner />;
  if (!company.data) return <Navigate to="/employer/company/new" replace />;
  return (
    <JobEditor
      initial={blank(company.data.location ?? '')}
      verified={company.data.verificationStatus === 'VERIFIED'}
    />
  );
}

export function JobEdit() {
  const { t } = useTranslation();
  const { id } = useParams();
  const company = useOwnCompany();
  const listing = useOwnListing(id);
  if (company.isPending || listing.isPending) return <FullPageSpinner />;
  if (!company.data) return <Navigate to="/employer/company/new" replace />;
  if (!listing.data) return <Alert tone="error">{t('jobForm.notFound')}</Alert>;
  return (
    <JobEditor
      key={listing.data.id}
      existing={listing.data}
      initial={fromListing(listing.data)}
      verified={company.data.verificationStatus === 'VERIFIED'}
    />
  );
}

function JobEditor({
  initial,
  existing,
  verified,
}: {
  initial: FormState;
  existing?: OwnListing;
  verified: boolean;
}) {
  const { t, i18n } = useTranslation();
  const msg = useMessageText();
  const navigate = useNavigate();
  const create = useCreateListing();
  const update = useUpdateListing();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<'draft' | 'publish' | 'save' | null>(null);

  const set = (key: keyof FormState) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((errs) => {
      if (!errs[key]) return errs;
      const next = { ...errs };
      delete next[key];
      return next;
    });
  };

  const today = todayInAddis();
  const isLive = existing?.status === 'LIVE';

  async function submit(action: 'draft' | 'publish' | 'save') {
    setMessage('');
    const parsed = listingInputSchema.safeParse(toInput(form));
    const errs = parsed.success ? {} : fieldErrors(parsed.error);
    const mustCheckDeadline = action === 'publish' || (isLive && form.deadline !== existing?.deadline);
    const deadlineIssue = mustCheckDeadline ? deadlineProblem(form.deadline, today) : null;
    if (deadlineIssue) errs.deadline ??= deadlineIssue;
    if (salaryMissing(form)) errs.salaryMin ??= SALARY_MISSING;
    if (Object.keys(errs).length) {
      setErrors(errs);
      document
        .querySelector('[aria-invalid="true"]')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setErrors({});
    setBusy(action);
    try {
      if (existing) {
        await update.mutateAsync({ id: existing.id, listing: toInput(form) });
      } else {
        await create.mutateAsync({ listing: toInput(form), publish: action === 'publish' });
      }
      void navigate('/employer/jobs', {
        state: { notice: existing ? 'saved' : action === 'publish' ? 'published' : 'drafted' },
      });
    } catch (err) {
      const state = apiErrorState(err);
      setErrors(state.fields);
      setMessage(state.message);
    } finally {
      setBusy(null);
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submit(existing ? 'save' : verified ? 'publish' : 'draft');
  };

  const deadlineHint =
    /^\d{4}-\d{2}-\d{2}$/.test(form.deadline) &&
    t('jobForm.deadlineHint', {
      other: formatOtherCalendar(parseCalendarDate(form.deadline), i18n.language),
      max: DEADLINE_MAX_DAYS,
    });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Link to="/employer/jobs" className="text-sm font-semibold text-brand-700">
          {t('jobForm.backToJobs')}
        </Link>
        <h1 className="font-display text-[34px] leading-tight font-extrabold tracking-[-0.02em]">
          {existing ? t('jobForm.editTitle') : t('jobForm.newTitle')}
        </h1>
        {!verified && !existing && <Alert>{t('jobForm.pendingNote')}</Alert>}
      </div>

      <div className="overflow-hidden rounded-[18px] border border-line bg-white">
        <TibebEdge />
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-8 p-6 sm:p-8">
          {message && <Alert tone="error">{msg(message)}</Alert>}

          <section className="flex flex-col gap-5">
            <h2 className="font-display text-xl font-extrabold">{t('jobForm.sectionRole')}</h2>
            <Field
              label={t('jobForm.title')}
              hint={t('jobForm.titleHint')}
              value={form.title}
              onChange={set('title')}
              error={errors.title}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField
                label={t('jobForm.type')}
                placeholder={t('company.choose')}
                value={form.employmentType}
                onChange={set('employmentType')}
                error={errors.employmentType}
                options={EMPLOYMENT_TYPES.map((v) => ({ value: v, label: t(`jobs.type.${v}`) }))}
              />
              <SelectField
                label={t('jobForm.workMode')}
                placeholder={t('company.choose')}
                value={form.workMode}
                onChange={set('workMode')}
                error={errors.workMode}
                options={WORK_MODES.map((v) => ({ value: v, label: t(`jobs.mode.${v}`) }))}
              />
              <Field
                label={t('company.location')}
                value={form.location}
                onChange={set('location')}
                error={errors.location}
              />
              <SelectField
                label={t('jobForm.experience')}
                placeholder={t('company.choose')}
                value={form.experienceLevel}
                onChange={set('experienceLevel')}
                error={errors.experienceLevel}
                options={EXPERIENCE_LEVELS.map((v) => ({ value: v, label: t(`jobs.experience.${v}`) }))}
              />
            </div>
          </section>

          <section className="flex flex-col gap-4 border-t border-line pt-6">
            <h2 className="font-display text-xl font-extrabold">{t('jobForm.sectionPay')}</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label={t('jobForm.salaryMin')}
                inputMode="numeric"
                value={form.salaryMin}
                onChange={set('salaryMin')}
                error={errors.salaryMin}
              />
              <Field
                label={t('jobForm.salaryMax')}
                inputMode="numeric"
                value={form.salaryMax}
                onChange={set('salaryMax')}
                error={errors.salaryMax}
              />
            </div>
            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={form.salaryNegotiable}
                onChange={(e) => {
                  setForm((f) => ({ ...f, salaryNegotiable: e.target.checked }));
                  setErrors((errs) => ({ ...errs, salaryMin: '' }));
                }}
                className="mt-1 size-5 flex-none accent-brand-700"
              />
              <span>
                <span className="block font-semibold">{t('jobForm.negotiable')}</span>
                <span className="block text-sm text-muted">{t('jobForm.negotiableHint')}</span>
              </span>
            </label>
            <Field
              label={t('jobForm.deadline')}
              type="date"
              min={addDays(today, 1)}
              max={addDays(today, DEADLINE_MAX_DAYS)}
              value={form.deadline}
              onChange={set('deadline')}
              error={errors.deadline}
              hint={deadlineHint || undefined}
            />
          </section>

          <section className="flex flex-col gap-5 border-t border-line pt-6">
            <h2 className="font-display text-xl font-extrabold">{t('jobForm.sectionDetails')}</h2>
            <TextAreaField
              label={t('jobForm.description')}
              hint={t('jobForm.descriptionHint', { count: form.description.trim().length })}
              rows={10}
              maxLength={5000}
              value={form.description}
              onChange={set('description')}
              error={errors.description}
            />
            <SkillPicker
              value={form.skills}
              onChange={(skills) => {
                setForm((f) => ({ ...f, skills }));
                setErrors((errs) => ({ ...errs, skills: '' }));
              }}
              error={errors.skills || undefined}
            />
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-5">
            {existing ? (
              <Button type="submit" loading={busy === 'save'}>
                {t('jobForm.save')}
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  loading={busy === 'draft'}
                  onClick={() => void submit('draft')}
                >
                  {t('jobForm.saveDraft')}
                </Button>
                {verified && (
                  <Button type="submit" loading={busy === 'publish'}>
                    {t('jobForm.publish')}
                  </Button>
                )}
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
