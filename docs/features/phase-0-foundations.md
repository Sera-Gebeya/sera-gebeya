# Phase 0: Foundations

**Status:** built, awaiting review · **Branch:** `feat/phase-0-foundations` · **Approved:** 2026-12-17

## What's built

- Monorepo: `apps/web`, `apps/api`, `packages/shared`, `services/ai` (pnpm workspaces)
- CI on every pull request: format, lint, typecheck, migration check, tests, build; plus AI service tests
- `AGENTS.md`: the rules every change follows
- The full MVP 1 database: 17 tables + 2 auth tables, first migration, demo seed data
- Accounts: sign up, log in, log out, email verification, password reset
- Three roles enforced on the server: candidate, employer, admin (admins are seeded, never self-registered)
- Design system from the approved mockups: colours, fonts, buttons, fields, cards, chips, the tibeb border
- English / Amharic switch
- Placeholder dashboard per role

## Screens

| Screen                | Path                      | Notes                                                                   |
| --------------------- | ------------------------- | ----------------------------------------------------------------------- |
| Home                  | `/`                       | Hero, "I'm looking for work" / "I'm hiring"                             |
| Sign up               | `/signup`                 | Role choice (pre-selected from `?role=employer`), name, email, password |
| Log in                | `/login`                  | Supports `?next=` (own pages only)                                      |
| Verify email          | `/verify-email?token=…`   | Opened from the email link                                              |
| Forgot password       | `/forgot-password`        | Same answer whether or not the email has an account                     |
| Reset password        | `/reset-password?token=…` | Logs out every other device                                             |
| Candidate dashboard   | `/candidate`              | Placeholder                                                             |
| Employer dashboard    | `/employer`               | Lists the employer's companies and verification status                  |
| Admin console         | `/admin`                  | User count, companies waiting for verification                          |
| No access / Not found | `/forbidden`, `*`         |                                                                         |

## API

`/api/v1/health` · `/auth/register` · `/auth/login` · `/auth/logout` · `/auth/me` · `/auth/verify-email` ·
`/auth/resend-verification` · `/auth/forgot-password` · `/auth/reset-password` · `/candidate/overview` ·
`/employer/overview` · `/admin/overview`

## Security decisions

- Passwords: argon2id (OWASP parameters). Login takes the same time and gives the same message for unknown emails.
- Sessions: random 256-bit token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production); only its
  SHA-256 hash is stored. Expires after 30 days.
- Verification / reset tokens: hashed, single use, 24 h / 60 min expiry; a new one cancels the old.
- CSRF: state-changing requests must be JSON + CORS allows only the web app's origin + `SameSite=Lax`.
- Rate limits per endpoint per IP (15 min): register 10, login 10, forgot 5, resend 5, reset 10.
  On in production; off in local development.
- `helmet` security headers; JSON body limit 100 KB; no raw HTML rendering (lint rule).

## Acceptance criteria

- [x] Sign up as a candidate and as an employer
- [x] Log in and log out
- [x] Each role is blocked from the others' pages **and** API data
- [x] Email verification and password reset work end to end
- [x] All checks pass in CI
- [x] Every screen works at phone width (no sideways scrolling)

## Differences from the approved plan

1. **Drizzle ORM instead of Prisma.** Prisma downloads native engine binaries at install time, and the build
   environment blocks that host. Drizzle is pure TypeScript, has typed queries, and keeps migrations as plain
   SQL files (`apps/api/drizzle/`). Same tables and relations as planned. _Needs your OK._
2. **Fonts are bundled** with the app instead of loaded from Google Fonts: faster on slow connections and no
   third-party request.
3. **Not done yet: deploying.** The plan had a "hello world" on every host in Phase 0. That needs your
   Vercel / Render / Neon accounts; it's the next small step once this is merged.

## Out of scope

Jobs, profiles, applications, company onboarding, file uploads, real email sending in production (needs a
Resend account), AI service features.
