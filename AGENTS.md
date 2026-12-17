# AGENTS.md: rules for anyone (human or AI) writing code here

Sera Gebeya is a skills-based job platform for Ethiopian students and graduates.
Read this file before every change. If a rule here conflicts with a request, stop and ask.

## How we work

1. **No feature without an approved plan.** Every feature starts as a short plan in
   `docs/features/<name>.md`: screens, endpoints, database changes, out of scope, acceptance criteria.
   Husnia and her teammate approve it before any code is written.
2. **One feature per branch** (`feat/<name>`) and per pull request. Small enough to review in one sitting.
3. **Order of work:** schema → migration → API + tests → UI.
4. **Before opening a PR:** `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`
   all pass, and the acceptance criteria have been clicked through in a browser.
5. **PR description:** what changed, screenshots, how to test, anything that differs from the plan.
6. Nothing merges to `main` without review.

## Stack

| Part       | Where             | Tech                                                                                       |
| ---------- | ----------------- | ------------------------------------------------------------------------------------------ |
| Web app    | `apps/web`        | React 19, Vite, TypeScript, Tailwind CSS v4, TanStack Query, React Router 7, react-i18next |
| API        | `apps/api`        | Node 22, Express 5, TypeScript, Drizzle ORM, PostgreSQL 16, Zod                            |
| Shared     | `packages/shared` | Zod schemas + types used by both web and API                                               |
| AI service | `services/ai`     | Python, FastAPI (MVP 2)                                                                    |

## Never do

- **Never trust the browser for identity or role.** The user is `req.user` from the session cookie.
  Never read a user id, company id or role from the request body or query to decide access.
- **Always check ownership**, not only role: an employer may only touch their own company's listings and applicants.
- **Never store or return passwords.** Passwords are argon2id-hashed (`lib/crypto.ts`); `toUserDto` is the only
  way a user leaves the API.
- **Never store raw tokens.** Session, verification and reset tokens are stored as SHA-256 hashes.
- **No raw SQL strings built from input.** Use Drizzle's query builder or the `sql` tag (which parameterises).
- **No `innerHTML` / `dangerouslySetInnerHTML`.** ESLint blocks both.
- **No secrets in code or in commits.** Config comes from environment variables (`apps/api/src/env.ts`).
  `.env` is git-ignored; `.env.example` documents every variable.
- **No new dependency** without saying why in the PR.
- **Don't edit a migration that has been merged.** Change `apps/api/src/db/schema.ts`, then run
  `pnpm --filter @sera/api db:generate` to create a new migration. CI fails if they don't match.
- **No user-facing text hard-coded in components.** Add it to `apps/web/src/i18n/en.json` and `am.json`.

## Conventions

- Validation: define the Zod schema in `packages/shared`, `.parse()` it in the route, `safeParse()` it in the form.
- API errors: throw `HttpError(status, CODE, message, fields?)`; the error handler shapes the response
  as `{ error: { code, message, fields? } }`.
- API routes live under `/api/v1`. State-changing requests must send JSON (CSRF guard in `app.ts`).
- Tests: API tests run against a real Postgres (`sera_test`) with `supertest`; every new route gets a
  happy-path test and at least one failure test (wrong role, wrong owner, bad input).
- UI: use the tokens in `apps/web/src/styles.css` (`brand-*`, `gold-*`, `earth-*`, `ink`, `muted`, `line`)
  and the components in `components/ui.tsx`. Mobile first; touch targets at least 44px.
- Accessibility: real `<button>`/`<a>`/`<label>`; inputs wired to their errors with `aria-describedby`.

## Commands

```bash
pnpm dev               # API on :4000 and web on :5173
pnpm test              # all tests
pnpm db:migrate        # apply migrations
pnpm db:seed           # demo data (local only)
pnpm db:reset          # wipe and re-migrate (local only)
pnpm --filter @sera/api db:generate   # new migration after editing schema.ts
```
