<p align="center">
  <img src="apps/web/public/logo.png" alt="Sera Gebeya logo" width="140" />
</p>

<h1 align="center">Sera Gebeya · ሥራ ገበያ</h1>

<p align="center"><strong>Get hired for what you can do, not how long you've worked.</strong></p>

Sera Gebeya is a job platform for Ethiopian students and new graduates. Candidates build a portfolio of
projects and skills; every job shows an explained match score and what to learn next; every employer is
verified.

> **Status:** Phase 0 (foundations): accounts, roles, design system, database. Jobs, portfolios and
> matching arrive in the next phases. See the [product plan](docs/PLAN.md).

## Features in this phase

- Sign up as a candidate or an employer; log in and out; email verification; password reset
- Three roles (candidate, employer, admin), each blocked from the others' pages **and** data on the server
- English / Amharic interface
- The full MVP 1 database (19 tables) with demo data

## Tech

React 19 · Vite · TypeScript · Tailwind CSS · TanStack Query · Express 5 · Drizzle ORM · PostgreSQL 16 ·
Zod · Vitest · Playwright · FastAPI (AI service, MVP 2) · GitHub Actions

Security basics: argon2id password hashing, server-side sessions in HttpOnly cookies, hashed one-time
tokens, per-endpoint rate limits, CSRF guard, role checks on every protected route.

## Run it locally

You need Node 22, pnpm 10 and PostgreSQL 16.

```bash
pnpm install
createdb sera_dev && createdb sera_test
cp apps/api/.env.example apps/api/.env     # then set DATABASE_URL if yours differs
pnpm db:migrate
pnpm db:seed
pnpm dev                                    # web: http://localhost:5173  api: http://localhost:4000/api/v1
```

Demo accounts after seeding (local only), password `Demo1234`:
`candidate@demo.sera`, `employer@demo.sera`, `admin@demo.sera`.

Without a `RESEND_API_KEY`, verification and reset emails are printed in the API terminal: copy the link from there.

```bash
pnpm test        # API (needs the sera_test database), web and shared tests
pnpm lint && pnpm typecheck
```

## Deploy

Neon (database) + Render (API) + Vercel (web), all free tiers. Step-by-step: [docs/DEPLOY.md](docs/DEPLOY.md).

## Repository layout

```
apps/web          React app
apps/api          Express API, Drizzle schema + migrations, seed
packages/shared   Validation schemas and types shared by web and API
services/ai       Python AI service (matching, CV analysis) — MVP 2
docs/             Plan and feature specs
```

## Team

Built by Husnia Seid Adem and teammate. See [AGENTS.md](AGENTS.md) for how we work.
