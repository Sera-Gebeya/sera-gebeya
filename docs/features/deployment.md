# Deployment

**Status:** built, awaiting review · **Branch:** `feat/deployment` · **Approved:** 2026-12-19

## What's built

- `render.yaml`: API on Render (free, Frankfurt). Build installs and compiles; start runs migrations,
  then optional demo data, then the server. Health check on `/api/v1/health`.
- `apps/web/vercel.json`: web app on Vercel. Forwards `/api/*` to Render so the browser stays on one
  site (login cookies work), and sends every other path to the app.
- Compiled `dist/migrate.js` and `dist/seed-demo.js`, so production needs no TypeScript tools.
- `SEED_DEMO_DATA`: demo companies, jobs and the three demo logins, added **only to an empty database**.
- `TRUST_PROXY`: the number of proxies in front of the API, so rate limits see real visitor IPs.
- Windows fix: the migrate, seed and reset scripts now run on Windows.
- `docs/DEPLOY.md`: step-by-step setup for Neon, Render and Vercel.

## Acceptance criteria

- [x] Render's exact build and start commands work from a clean checkout
- [x] Demo data is added once and never again (tested: empty database seeds, database with users is untouched)
- [x] Login works through a Vercel-style proxy with production cookies (`Secure`, `HttpOnly`, `SameSite=Lax`)
- [x] Full browser walkthrough passes against the production-style setup with rate limits on (17/17)
- [ ] Live URL opens on a phone (after the accounts are set up)
- [ ] Merging to `main` redeploys both automatically

## Out of scope

Custom domain, real emails, AI service, paid plans.
