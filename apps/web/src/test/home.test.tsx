import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { LatestListingsResponse } from '@sera/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import i18n from '../i18n';
import { mockRoutes, renderWithProviders } from './render';

const loggedOut = { status: 401, body: { error: { code: 'UNAUTHENTICATED', message: 'Please log in.' } } };

const twoJobs: LatestListingsResponse = {
  totalOpen: 2,
  listings: [
    {
      id: 'a',
      title: 'Junior Data Analyst',
      kind: 'JOB',
      employmentType: 'FULL_TIME',
      workMode: 'HYBRID',
      location: 'Addis Ababa',
      salaryMin: 18000,
      salaryMax: 24000,
      salaryNegotiable: false,
      currency: 'ETB',
      deadline: '2027-01-03',
      publishedAt: '2026-12-20T09:00:00.000Z',
      company: { name: 'Gebeta Labs', slug: 'gebeta-labs' },
      skills: ['Python', 'SQL'],
    },
    {
      id: 'b',
      title: 'Software Engineering Intern',
      kind: 'INTERNSHIP',
      employmentType: 'INTERNSHIP',
      workMode: 'ON_SITE',
      location: 'Addis Ababa',
      salaryMin: 8000,
      salaryMax: 8000,
      salaryNegotiable: true,
      currency: 'ETB',
      deadline: '2027-01-10',
      publishedAt: '2026-12-19T09:00:00.000Z',
      company: { name: 'Entoto Fintech', slug: 'entoto-fintech' },
      skills: ['React'],
    },
  ],
};

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-21T06:55:00Z')); // 9:55 am in Addis = 3:55 Ethiopian time
  await i18n.changeLanguage('en');
});
afterEach(() => vi.useRealTimers());

describe('landing page', () => {
  it('lists open jobs from the API with salary and a Gregorian closing date', async () => {
    mockRoutes({ '/auth/me': loggedOut, '/listings/latest': { status: 200, body: twoJobs } });
    renderWithProviders(<App />);
    expect(await screen.findByText('Junior Data Analyst')).toBeInTheDocument();
    expect(screen.getByText('ETB 18,000 – 24,000')).toBeInTheDocument();
    expect(screen.getByText('ETB 8,000 · negotiable')).toBeInTheDocument();
    expect(screen.getByText('Closes Jan 3')).toBeInTheDocument();
    expect(screen.getByText('2 open roles from verified companies')).toBeInTheDocument();
    expect(screen.getByText('December 21, 2026')).toBeInTheDocument();
  });

  it('shows a friendly message when no jobs are open', async () => {
    mockRoutes({
      '/auth/me': loggedOut,
      '/listings/latest': { status: 200, body: { totalOpen: 0, listings: [] } },
    });
    renderWithProviders(<App />);
    expect(await screen.findByText('New roles are on their way')).toBeInTheDocument();
  });

  it('shows a retry option when jobs fail to load', async () => {
    mockRoutes({ '/auth/me': loggedOut, '/listings/latest': { status: 500, body: {} } });
    renderWithProviders(<App />);
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('searches by job title and city', async () => {
    const calls = mockRoutes({ '/auth/me': loggedOut, '/listings/latest': { status: 200, body: twoJobs } });
    Element.prototype.scrollIntoView = () => {};
    renderWithProviders(<App />);
    await userEvent.type(await screen.findByPlaceholderText('Job title, e.g. data analyst'), 'analyst');
    await userEvent.type(screen.getByPlaceholderText('City, e.g. Addis Ababa'), 'Addis');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() =>
      expect(calls.some((u) => u.includes('q=analyst') && u.includes('location=Addis'))).toBe(true),
    );
    expect(await screen.findByRole('heading', { name: 'Search results' })).toBeInTheDocument();
  });

  it('switches everything to Amharic, with Ethiopian-calendar dates', async () => {
    mockRoutes({ '/auth/me': loggedOut, '/listings/latest': { status: 200, body: twoJobs } });
    renderWithProviders(<App />);
    await screen.findByText('Junior Data Analyst');
    await userEvent.click(screen.getByRole('button', { name: 'አማ' }));
    expect(await screen.findByText('ታኅሣሥ 12, 2019 ዓ.ም.')).toBeInTheDocument();
    expect(screen.getByText('ታኅሣሥ 25 ይዘጋል')).toBeInTheDocument();
    expect(screen.getByText('ብር 18,000 – 24,000')).toBeInTheDocument();
    expect(screen.getAllByText('ሥራ ገበያ').length).toBeGreaterThan(0);
    expect(screen.queryByText('Sera Gebeya')).not.toBeInTheDocument();
  });

  it('shows Ethiopian time on the clock', async () => {
    mockRoutes({ '/auth/me': loggedOut, '/listings/latest': { status: 200, body: twoJobs } });
    renderWithProviders(<App />);
    expect(await screen.findByText('3:55')).toBeInTheDocument();
  });
});
