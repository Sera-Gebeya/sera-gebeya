import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { todayInAddis, type OwnCompany, type OwnListing, type PublicListingDetail } from '@sera/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import i18n from '../i18n';
import { renderWithProviders } from './render';

const employer = {
  user: {
    id: 'u1',
    email: 'employer@example.com',
    name: 'Dawit',
    role: 'EMPLOYER',
    emailVerified: true,
    locale: 'en',
    createdAt: '',
  },
};

const company = (verificationStatus: OwnCompany['verificationStatus']): OwnCompany => ({
  id: 'c1',
  name: 'Gebeta Labs',
  slug: 'gebeta-labs',
  industry: 'TECHNOLOGY',
  size: '11-50',
  location: 'Addis Ababa',
  website: null,
  description: 'We build ordering and delivery software for restaurants across Addis Ababa.',
  tinOrRegNo: '0012345678',
  contactName: 'Dawit Alemu',
  contactPhone: '+251911234567',
  verificationStatus,
  submittedAt: '2026-12-21T08:00:00.000Z',
  reviewedAt: null,
  rejectionReason: null,
  verifiedAt: verificationStatus === 'VERIFIED' ? '2026-12-21T09:00:00.000Z' : null,
});

const day = (n: number) => {
  const d = new Date(`${todayInAddis()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const listing = (over: Partial<OwnListing>): OwnListing => ({
  id: 'l1',
  title: 'Junior backend developer',
  kind: 'JOB',
  employmentType: 'FULL_TIME',
  workMode: 'HYBRID',
  location: 'Addis Ababa',
  salaryMin: 18000,
  salaryMax: 24000,
  salaryNegotiable: false,
  currency: 'ETB',
  experienceLevel: 'ZERO_TO_ONE',
  deadline: day(20),
  description: 'x'.repeat(90),
  status: 'LIVE',
  displayStatus: 'LIVE',
  publishedAt: null,
  updatedAt: '',
  skills: [{ skillId: '7d1c2d1e-1a2b-4c3d-8e4f-000000000001', name: 'Node.js', required: true }],
  ...over,
});

type Reply = { status: number; body: unknown };
/** Fetch mock that answers by "METHOD path-fragment" and records each call with its body. */
function mockApi(routes: Record<string, Reply>) {
  const calls: Array<{ method: string; url: string; body: unknown }> = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    calls.push({ method, url, body: init?.body ? JSON.parse(init.body as string) : undefined });
    const hit = Object.entries(routes).find(([key]) => {
      const [m, path] = key.split(' ');
      return m === method && url.includes(path!);
    })?.[1] ?? { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Job not found.' } } };
    return new Response(JSON.stringify(hit.body), {
      status: hit.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
  return calls;
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

describe('job form', () => {
  it('shows what is missing, then publishes with the chosen skills', async () => {
    const calls = mockApi({
      'GET /auth/me': { status: 200, body: employer },
      'GET /employer/company': { status: 200, body: { company: company('VERIFIED') } },
      'GET /skills': {
        status: 200,
        body: {
          skills: [
            { id: '7d1c2d1e-1a2b-4c3d-8e4f-000000000001', name: 'Node.js' },
            { id: '7d1c2d1e-1a2b-4c3d-8e4f-000000000002', name: 'PostgreSQL' },
          ],
        },
      },
      'POST /employer/listings': { status: 201, body: { listing: listing({}) } },
      'GET /employer/listings': { status: 200, body: { listings: [listing({})] } },
    });
    renderWithProviders(<App />, { route: '/employer/jobs/new' });

    await userEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    expect(screen.getByText('Enter a job title')).toBeInTheDocument();
    expect(screen.getByText('Give a salary range, tick “Negotiable”, or both')).toBeInTheDocument();
    expect(screen.getByText('Add at least one skill')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);

    await userEvent.type(screen.getByLabelText(/^Job title/), 'Junior backend developer');
    await userEvent.selectOptions(screen.getByLabelText('Type'), 'FULL_TIME');
    await userEvent.selectOptions(screen.getByLabelText('Where'), 'HYBRID');
    await userEvent.selectOptions(screen.getByLabelText('Experience'), 'ZERO_TO_ONE');
    await userEvent.click(screen.getByLabelText(/^Negotiable/));
    await userEvent.type(
      screen.getByLabelText(/^Description/),
      'Build and look after the APIs behind our ordering app, with a senior engineer reviewing your work.',
    );
    await userEvent.type(screen.getByLabelText(/^Search skills/), 'no');
    await userEvent.click(await screen.findByRole('button', { name: /Node\.js/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));

    await screen.findByText('Your job is live.');
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.body).toMatchObject({
      publish: true,
      listing: {
        title: 'Junior backend developer',
        salaryNegotiable: true,
        salaryMin: '',
        skills: [{ skillId: '7d1c2d1e-1a2b-4c3d-8e4f-000000000001', required: true }],
      },
    });
  });

  it('only offers a draft while the company is pending', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: employer },
      'GET /employer/company': { status: 200, body: { company: company('PENDING') } },
    });
    renderWithProviders(<App />, { route: '/employer/jobs/new' });
    expect(await screen.findByRole('button', { name: 'Save draft' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
    expect(screen.getByText(/still being reviewed/)).toBeInTheDocument();
  });
});

describe('your jobs list', () => {
  it('shows each job with its status and the right actions', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: employer },
      'GET /employer/company': { status: 200, body: { company: company('VERIFIED') } },
      'GET /employer/listings': {
        status: 200,
        body: {
          listings: [
            listing({}),
            listing({ id: 'l2', title: 'Accountant', status: 'DRAFT', displayStatus: 'DRAFT' }),
            listing({ id: 'l3', title: 'Data intern', displayStatus: 'EXPIRED', deadline: day(-2) }),
          ],
        },
      },
    });
    renderWithProviders(<App />, { route: '/employer/jobs' });

    const live = (await screen.findByRole('link', { name: 'Junior backend developer' })).closest('li')!;
    expect(within(live).getByText('Live')).toBeInTheDocument();
    expect(within(live).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(within(live).getByText(/ETB 18,000 – 24,000/)).toBeInTheDocument();

    const draft = screen.getByText('Accountant').closest('li')!;
    expect(within(draft).getByText('Draft')).toBeInTheDocument();
    expect(within(draft).getByRole('button', { name: 'Publish' })).toBeInTheDocument();

    const expired = screen.getByText('Data intern').closest('li')!;
    expect(within(expired).getByText('Expired')).toBeInTheDocument();
    expect(within(expired).getByText(/deadline has passed/)).toBeInTheDocument();
  });
});

describe('public job page', () => {
  const detail: PublicListingDetail = {
    id: 'l1',
    title: 'Junior backend developer',
    kind: 'JOB',
    employmentType: 'FULL_TIME',
    workMode: 'HYBRID',
    location: 'Addis Ababa',
    salaryMin: null,
    salaryMax: null,
    salaryNegotiable: true,
    currency: 'ETB',
    deadline: day(20),
    publishedAt: null,
    description: 'Build and look after the APIs behind our ordering app.',
    experienceLevel: 'ZERO_TO_ONE',
    skills: ['Node.js', 'Docker'],
    skillsDetail: [
      { name: 'Node.js', required: true },
      { name: 'Docker', required: false },
    ],
    company: {
      name: 'Gebeta Labs',
      slug: 'gebeta-labs',
      industry: 'TECHNOLOGY',
      size: '11-50',
      location: 'Addis Ababa',
      description: null,
    },
  };

  it('shows the role, pay and skills, and sends visitors to sign up', async () => {
    mockApi({
      'GET /auth/me': { status: 401, body: { error: { code: 'UNAUTHENTICATED', message: '' } } },
      'GET /listings/l1': { status: 200, body: { listing: detail } },
    });
    renderWithProviders(<App />, { route: '/jobs/l1' });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Junior backend developer' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Salary negotiable')).toBeInTheDocument();
    expect(screen.getByText('0–1 years')).toBeInTheDocument();
    expect(screen.getByText('Full-time · Hybrid')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Apply now' })).toHaveAttribute('href', '/signup?role=candidate');
  });

  it('says so when the job is gone', async () => {
    mockApi({ 'GET /auth/me': { status: 401, body: { error: { code: 'UNAUTHENTICATED', message: '' } } } });
    renderWithProviders(<App />, { route: '/jobs/missing' });
    await waitFor(() => expect(screen.getByText('Job not found')).toBeInTheDocument());
  });
});
