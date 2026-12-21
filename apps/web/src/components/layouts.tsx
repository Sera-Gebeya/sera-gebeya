import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import type { Role } from '@sera/shared';
import { api } from '../lib/api';
import { homeFor, useLogout, useMe } from '../lib/auth';
import { LanguageSwitch, Logo, Tibeb } from './brand';
import { Button, LinkButton, Spinner } from './ui';

export function SiteHeader({ sections = false }: { sections?: boolean }) {
  const { t } = useTranslation();
  const { data: user } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const links = [
    { href: '#jobs', label: t('nav.jobs') },
    { href: '#how', label: t('nav.how') },
    { href: '#employers', label: t('nav.employers') },
  ];
  return (
    <header className="border-b border-line bg-white">
      <nav className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 sm:px-8">
        <Logo to={user ? homeFor(user.role) : '/'} />
        {sections ? (
          <ul className="hidden flex-1 gap-7 md:flex">
            {links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="text-[15px] font-medium text-ink no-underline transition-colors hover:text-brand-700"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex-1" />
        )}
        <div className="flex items-center gap-4">
          <LanguageSwitch />
          {user ? (
            <>
              <Link to={homeFor(user.role)} className="hidden text-[15px] font-semibold text-ink sm:inline">
                {t('nav.dashboard')}
              </Link>
              <Button
                variant="outline"
                className="min-h-11 px-4 text-sm"
                loading={logout.isPending}
                onClick={() => logout.mutate(undefined, { onSettled: () => void navigate('/') })}
              >
                {t('nav.logout')}
              </Button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-[15px] font-semibold text-ink">
                {t('nav.login')}
              </Link>
              <LinkButton to="/signup" variant="teal" className="min-h-11 px-5 text-sm">
                {t('nav.signup')}
              </LinkButton>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

/** Split screen for sign up / log in: brand panel on the left (desktop), form on the right. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="relative hidden w-[44%] max-w-xl flex-col justify-between overflow-hidden bg-brand-950 text-white lg:flex">
        <img
          src="/city.webp"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover object-[60%_center] opacity-60"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,var(--color-brand-950)_0%,color-mix(in_srgb,var(--color-brand-950)_80%,transparent)_45%,color-mix(in_srgb,var(--color-brand-950)_30%,transparent)_100%)]" />
        <div className="relative flex flex-col gap-10 p-12">
          <Logo onDark />
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-4xl leading-tight font-extrabold tracking-[-0.02em]">
              {t('auth.panelTitle')}
            </h2>
            <p className="max-w-md text-lg leading-relaxed text-mist">{t('auth.panelBody')}</p>
          </div>
        </div>
        <Tibeb className="relative" />
      </aside>
      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <span className="lg:hidden">
            <Logo />
          </span>
          <span className="hidden lg:block" />
          <LanguageSwitch />
        </div>
        <div className="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:px-8">
          <div className="flex w-full max-w-md flex-col gap-6">
            <h1 className="font-display text-[34px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
              {title}
            </h1>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

function VerifyBanner({ email }: { email: string }) {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <div className="border-b border-gold-300/60 bg-gold-50">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-3 px-4 py-3 text-sm text-earth-800 sm:px-8">
        <span className="flex-1">{t('verify.banner', { email })}</span>
        {sent ? (
          <span className="font-semibold">{t('verify.resent')}</span>
        ) : (
          <button
            type="button"
            disabled={busy}
            className="min-h-9 font-semibold underline"
            onClick={async () => {
              setBusy(true);
              try {
                await api('/auth/resend-verification', { method: 'POST' });
                setSent(true);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('verify.resend')}
          </button>
        )}
      </div>
    </div>
  );
}

/** Signed-in pages: header, verify-email banner, content. */
export function AppLayout() {
  const { data: user } = useMe();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      {user && !user.emailVerified && <VerifyBanner email={user.email} />}
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-10 sm:px-8">
        <Outlet />
      </main>
    </div>
  );
}

export function FullPageSpinner() {
  return (
    <div
      className="flex min-h-[50vh] items-center justify-center text-brand-700"
      role="status"
      aria-label="Loading"
    >
      <Spinner />
    </div>
  );
}

/** Sends logged-out people to /login, and the wrong role to the "no access" page. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { data: user, isLoading } = useMe();
  const location = useLocation();
  if (isLoading) return <FullPageSpinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (!roles.includes(user.role)) return <Navigate to="/forbidden" replace />;
  return <>{children}</>;
}

/** Log in / sign up pages: if you're already logged in, go to your dashboard. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useMe();
  if (isLoading) return <FullPageSpinner />;
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}
