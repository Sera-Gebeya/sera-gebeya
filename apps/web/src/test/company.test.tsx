import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { OwnCompany } from '@sera/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import i18n from '../i18n';
import { mockRoutes, renderWithProviders } from './render';

const employer = {
  status: 200,
  body: {
    user: {
      id: 'u1',
      email: 'employer@example.com',
      name: 'Dawit',
      role: 'EMPLOYER',
      emailVerified: true,
      locale: 'en',
      createdAt: '',
    },
  },
};

const pending: OwnCompany = {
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
  verificationStatus: 'PENDING',
  submittedAt: '2026-12-21T08:00:00.000Z',
  reviewedAt: null,
  rejectionReason: null,
  verifiedAt: null,
};

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

describe('company setup wizard', () => {
  it('checks each step before moving on, then submits everything', async () => {
    const calls = mockRoutes({
      '/auth/me': employer,
      '/employer/company': { status: 200, body: { company: null } },
    });
    renderWithProviders(<App />, { route: '/employer/company/new' });

    await userEvent.click(await screen.findByRole('button', { name: /Continue/ }));
    expect(screen.getByText('Enter the company name')).toBeInTheDocument();
    expect(screen.getByText('Choose an industry')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Company name'), 'Gebeta Labs');
    await userEvent.selectOptions(screen.getByLabelText('Industry'), 'TECHNOLOGY');
    await userEvent.selectOptions(screen.getByLabelText('Number of employees'), '11-50');
    await userEvent.type(screen.getByLabelText('City'), 'Addis Ababa');
    await userEvent.click(screen.getByRole('button', { name: /Continue/ }));

    await userEvent.type(
      await screen.findByLabelText('About the company'),
      'We build ordering and delivery software for restaurants across Addis Ababa.',
    );
    await userEvent.click(screen.getByRole('button', { name: /Continue/ }));

    await userEvent.type(await screen.findByLabelText(/^TIN/), '0012345678');
    await userEvent.type(screen.getByLabelText('Contact person'), 'Dawit Alemu');
    await userEvent.type(screen.getByLabelText('Contact phone'), '0911 234 567');
    expect(screen.getByText('Check your details')).toBeInTheDocument();

    mockRoutes({
      '/auth/me': employer,
      '/employer/company': { status: 201, body: { company: pending } },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    expect(
      await screen.findByText('Thanks! Your company is submitted. We’ll email you once it’s reviewed.'),
    ).toBeInTheDocument();
    expect(calls.length).toBeGreaterThan(0);
  });

  it('shows field errors in Amharic when Amharic is on', async () => {
    mockRoutes({
      '/auth/me': employer,
      '/employer/company': { status: 200, body: { company: null } },
    });
    await i18n.changeLanguage('am');
    renderWithProviders(<App />, { route: '/employer/company/new' });
    await userEvent.click(await screen.findByRole('button', { name: /ቀጥል/ }));
    expect(screen.getByText('የድርጅቱን ስም ያስገቡ')).toBeInTheDocument();
    expect(screen.queryByText('Enter the company name')).not.toBeInTheDocument();
  });
});

describe('employer dashboard', () => {
  it('shows the reason when a company was sent back', async () => {
    mockRoutes({
      '/auth/me': employer,
      '/employer/company': {
        status: 200,
        body: {
          company: {
            ...pending,
            verificationStatus: 'REJECTED',
            rejectionReason: 'The TIN does not match the licence.',
          },
        },
      },
    });
    renderWithProviders(<App />, { route: '/employer' });
    expect(await screen.findByText('The TIN does not match the licence.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Fix and resubmit' })).toHaveAttribute(
      'href',
      '/employer/company/edit',
    );
  });

  it('invites a new employer to set up their company', async () => {
    mockRoutes({ '/auth/me': employer, '/employer/company': { status: 200, body: { company: null } } });
    renderWithProviders(<App />, { route: '/employer' });
    expect(await screen.findByRole('link', { name: 'Set up your company' })).toHaveAttribute(
      'href',
      '/employer/company/new',
    );
  });
});

describe('public company page', () => {
  it('says "not found" for unknown or unverified companies', async () => {
    mockRoutes({
      '/auth/me': { status: 401, body: {} },
      '/companies/': { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Company not found.' } } },
    });
    renderWithProviders(<App />, { route: '/companies/abay-logistics' });
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Company not found' })).toBeInTheDocument(),
    );
  });
});
