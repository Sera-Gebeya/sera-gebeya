import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import i18n from '../i18n';
import { safeNext } from '../lib/forms';
import { mockFetch, renderWithProviders } from './render';

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

describe('safeNext', () => {
  it('only allows paths on our own site', () => {
    expect(safeNext('/employer')).toBe('/employer');
    expect(safeNext('//evil.com')).toBeNull();
    expect(safeNext('https://evil.com')).toBeNull();
    expect(safeNext('/\\evil.com')).toBeNull();
    expect(safeNext(null)).toBeNull();
  });
});

describe('route guards', () => {
  it('sends logged-out visitors from a dashboard to log in', async () => {
    mockFetch(401, { error: { code: 'UNAUTHENTICATED', message: 'Please log in.' } });
    renderWithProviders(<App />, { route: '/employer' });
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('shows "no access" when a candidate opens the employer dashboard', async () => {
    mockFetch(200, {
      user: {
        id: '1',
        email: 'h@example.com',
        name: 'Hana',
        role: 'CANDIDATE',
        emailVerified: true,
        locale: 'en',
        createdAt: '',
      },
    });
    renderWithProviders(<App />, { route: '/employer' });
    expect(
      await screen.findByRole('heading', { name: "You don't have access to this page" }),
    ).toBeInTheDocument();
  });
});

describe('sign up form', () => {
  it('shows field errors without calling the API', async () => {
    const calls = mockFetch(401, {});
    renderWithProviders(<App />, { route: '/signup' });
    const submit = await screen.findByRole('button', { name: 'Create account' });
    const before = calls.length;
    await userEvent.click(submit);
    expect(screen.getByText('Enter your full name')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(calls.length).toBe(before);
  });

  it('pre-selects "I\'m hiring" from the link', async () => {
    mockFetch(401, {});
    renderWithProviders(<App />, { route: '/signup?role=employer' });
    const employer = await screen.findByRole('radio', { name: /I'm hiring/ });
    expect(employer).toBeChecked();
  });
});

describe('language switch', () => {
  it('switches the interface to Amharic', async () => {
    mockFetch(401, {});
    renderWithProviders(<App />, { route: '/login' });
    await userEvent.click(await screen.findByRole('button', { name: 'አማ' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'እንኳን ደህና መጡ' })).toBeInTheDocument());
    expect(document.documentElement.lang).toBe('am');
  });
});
