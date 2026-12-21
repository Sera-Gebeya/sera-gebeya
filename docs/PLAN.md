# Sera Gebeya 2.0 — Product & Build Plan

Dec 17, 2026 · Husnia Seid Adem and teammate

## Vision and positioning

Sera Gebeya 2.0 is a job platform for Ethiopian students and new graduates. It matches them to jobs and internships based on their skills and projects, not years of experience. Each match comes with an explanation, and every employer is verified.

**One-line pitch:** _Get hired for what you can do, not how long you’ve worked._

- **Who it’s for:** university students, fresh graduates, and early-career job seekers in Ethiopia, plus the employers hiring them for internships and junior roles.
- **The problem:** most vacancies ask for 2–5 years of experience, so graduates can’t get the experience that would get them hired. Job seekers also run into fake listings and applications that never get a reply.
- **What makes it different:** other Ethiopian platforms (Ethiojobs, HaHuJobs, Dereja, Siket, HorizonJobs) already offer listings, profiles and some matching. Sera Gebeya combines three things for the entry level: (1) a portfolio of projects and skills as the main profile, (2) a transparent match score that names the skills you’re missing and how to close the gap, and (3) verified employers who must respond to every application.
- **What it isn’t:** a LinkedIn clone. There’s no social feed, no messaging network and no content posts.
- **Name:** _Sera Gebeya_ (ሥራ ገበያ, “job market”). Use this one spelling everywhere. The old site mixed it with “Sira Gebaya”.

## Starting point: the old project

We rebuild from scratch and use the old project only as a spec. Its feature list is the right MVP, but the main student flow doesn’t run, and the code has security holes a reviewer would spot immediately.

| Area          | State today                                                                                                                            | Decision                     |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Feature scope | Student and company roles; post, browse, apply, track; company updates application status                                              | Keep as the MVP 1 checklist  |
| Student flow  | Search, apply and track call routes that don’t exist or are misnamed; a session key mismatch blocks applying                           | Rewrite                      |
| Database      | 4 MySQL tables, no foreign keys; applications copy student data as text; posting a job fails because the schema doesn’t match the code | Redesign in PostgreSQL       |
| Security      | Plain-text passwords sent back to the browser; company ID taken from the request body; status updates with no auth; hardcoded secrets  | Fix by design in the rebuild |
| Frontend      | 13 HTML pages, inline styles, XHR, `innerHTML` (XSS risk)                                                                              | Rewrite in React             |
| Dependencies  | Unused `uppercase`, `body-parser-xml` and `body-parser` packages                                                                       | Drop                         |

## Features

Sera Gebeya ships the core job platform first, then adds six enhancements in three releases. Every AI feature depends on the structured profile and listing data that the core collects.

| #   | Feature                                                                  | Who uses it      | Release |
| --- | ------------------------------------------------------------------------ | ---------------- | ------- |
| 0   | Core platform: accounts, listings, search, applications, tracking, admin | Everyone         | MVP 1   |
| 4   | Verified employers and vacancies                                         | Employers, admin | MVP 1   |
| 6   | Skills and project portfolio                                             | Candidates       | MVP 1   |
| 1   | Explainable job matching                                                 | Candidates       | MVP 2   |
| 2   | CV analyser                                                              | Candidates       | MVP 2   |
| 5   | Employer recruitment dashboard                                           | Employers        | MVP 3   |
| 3   | Sera career assistant                                                    | Candidates       | MVP 3   |

### 0. Core platform

- **Three roles:** candidate, employer, admin. Each has its own dashboard and permissions, enforced on the server.
- **Auth:** email and password (hashed), email verification, password reset, sessions in httpOnly cookies.
- **Listings:** jobs _and_ internships in one model, with type, location, on-site/remote/hybrid, salary range (optional), deadline, required and nice-to-have skills, and experience level.
- **Search and filters:** keyword, category, location, type, experience level, salary, deadline. Results are paginated and can be sorted.
- **Apply:** one click using your profile, plus an optional CV and cover note. You can’t apply twice to the same listing.
- **Application tracking:** a status timeline (Submitted → Viewed → Shortlisted → Interview → Offer / Rejected), with an email and an in-app notification on every change.
- **Saved jobs and alerts:** bookmark listings and get notified when new ones match your saved filters.

### 4. Verified employers and vacancies

- An employer signs up, then submits company details (registration or TIN number, website, official email domain, contact person). An admin reviews and approves or rejects them.
- Only verified employers can publish. Their listings show a **Verified** badge and a company page.
- A listing must include a deadline, location, employment type and requirements before it can go live. Listings expire automatically after the deadline.
- Candidates can **report** a listing (fake, scam, asks for payment, misleading). Reports go to an admin queue, and a listing with repeated reports is hidden automatically until reviewed.
- **Response rate** on each company page: the share of applications the company moved past “Submitted”. This rewards employers who actually reply.

### 6. Skills and project portfolio

- The profile is built around proof: projects (title, description, role, tech used, GitHub/demo link, images), skills with a self-rated level, education, certifications, internships, volunteering and languages.
- Skills come from a shared **skills taxonomy** (e.g. “Python”, “SQL”, “Customer service”) rather than free text, so matching can compare them reliably.
- A public portfolio page at `/u/<username>` that a candidate can share anywhere, with a profile-strength meter.
- **Privacy controls:** choose public, employers only, or private. Phone and email are hidden until the candidate applies.

### 1. Explainable job matching

- Every listing a candidate sees shows a **match score** with a breakdown: skills matched, skills missing, and a next step for each missing skill.
- The score is a documented formula, not an opaque model, and the weights are published on an “How matching works” page. Proposed starting weights: required-skill coverage 50%, semantic similarity of profile and listing 25%, field and education fit 15%, location and type preferences 10%.
- The candidate’s home feed ranks listings by this score.
- v1 is rule-based (taxonomy overlap). v2 adds sentence embeddings for semantic similarity, so a candidate with “pandas, data cleaning” still matches “data analysis”.
- Matching only ranks and explains. It never hides a listing or rejects a candidate.

### 2. CV analyser

- A candidate uploads a PDF or DOCX. The system extracts education, experience, projects and skills, then offers to **pre-fill the profile** from it.
- **CV vs vacancy check:** pick a listing and see which requirements the CV covers and which are missing, with concrete rewrite suggestions (e.g. turning “did a website for class” into a project bullet with stack and outcome).
- Checks for missing basics: contact info, dates, quantified results, length.
- The CV is analysed only after the candidate consents, and they can delete it at any time.

### 5. Employer recruitment dashboard

- A pipeline (kanban) per listing: Submitted → Shortlisted → Interview → Offer / Rejected, by drag and drop.
- Each applicant card shows a short CV summary, match score with the requirements met and missed, and links to their projects.
- Filter and sort applicants by skills, score, education and date. Bulk-reject with a polite templated message, so every candidate gets an answer.
- Interview scheduling (date, mode, link) and private notes.
- Analytics per listing: views, applications, time to first response, conversion through each stage.
- AI ranks and summarises applicants, but a human makes every decision. The UI says this plainly.

### 3. Sera career assistant

- A chat assistant that knows the candidate’s profile and Sera Gebeya’s live listings. Example question: “I’m a CS graduate with Python and SQL, what should I apply for?”
- It can recommend real listings with their match explanations, explain a job’s requirements, build a skill-gap plan, run a mock interview for a specific listing, and walk the candidate through applying.
- Built with retrieval over listings and the profile, plus tool calls (search listings, get match, get profile), so its answers point to real data instead of invented jobs.
- Answers in English or Amharic.

## What it will look like

Sera Gebeya should look unmistakably Ethiopian and confident: deep colours, a woven-border motif, and big, bold type. Generic white-and-blue job board looks are out.

### Brand

| Element        | Direction                                                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Primary        | Deep teal (#0B4B49 / #0E6563), taken from the logo: trust and growth                                                             |
| Accent         | Saffron gold, for calls to action, match scores and the Verified badge                                                           |
| Warm secondary | Coffee brown, for small labels and the woven-border pattern                                                                      |
| Backgrounds    | Very light cool grey (#F7F9F8) pages with white cards; light teal (#EAF4F1) inside the logo                                      |
| Motif          | A _tibeb_-inspired geometric woven border (the pattern on traditional shemma cloth), used on headers, section dividers and cards |
| Type           | A bold geometric display font for headings, a clean sans for body text, _Noto Sans Ethiopic_ for Amharic                         |
| Logo           | A wordmark “Sera Gebeya” with the Ge’ez ሥራ as a mark: works in both languages                                                    |
| Voice          | Encouraging and direct: “You’re 2 skills away from this role”                                                                    |

### Key screens

1. **Landing page:** a hero with the pitch and a search bar over a tibeb-patterned band, live stats (open roles, verified employers), a “How matching works” strip, featured verified companies, and separate calls to action for candidates and employers.
2. **Job feed (candidate home):** listings ranked by match score, each card showing company logo and Verified badge, title, location and type, deadline countdown, and a circular match ring in gold. Filters sit in a left rail.
3. **Job detail:** the description, plus a **match panel** on the right: score, skills matched (green chips), skills missing (gold chips) with a next step for each, and the Apply button.
4. **Portfolio profile:** a cover band with the motif, project cards with tech chips and links, a skills cloud, a profile-strength meter, and a share link.
5. **Application tracker:** each application as a card with a progress timeline and the latest status update.
6. **CV analyser:** the uploaded CV on the left, findings and the vacancy comparison on the right, and a “Fill my profile” button.
7. **Career assistant:** a chat panel that shows real listings as inline cards with their match scores.
8. **Employer dashboard:** listing overview with stats, a kanban pipeline per listing, and an applicant drawer with the CV summary and match breakdown.
9. **Admin console:** employer verification queue, reported listings, and a basic metrics overview.

Every screen works on a phone first, since most Ethiopian job seekers browse on mobile, and every screen has an Amharic/English language switch.

Next design step: high-fidelity mockups of screens 1–4 before building the frontend, so the vibecoded UI has a target to match.

## Tech stack and architecture

The stack is TypeScript end to end, with Python only for the AI service. Since we’re vibecoding, type errors and schema validation are our first line of defence against AI-written bugs.

![The browser only talks to the API; AI stays internal](images/architecture.png)

| Layer        | Choice                                                                                                                      | Why                                                                                  |
| ------------ | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Repo         | Monorepo with pnpm workspaces: `apps/web`, `apps/api`, `services/ai`, `packages/shared`                                     | One place for both of us; types and validation schemas shared between front and back |
| Frontend     | React + Vite + TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Router, react-i18next                             | A modern, portfolio-standard stack; i18n built in for Amharic                        |
| Backend API  | Node.js + Express + TypeScript, Zod validation                                                                              | Keeps the original Node/Express choice, done properly                                |
| Database     | PostgreSQL + Drizzle ORM (+ pgvector for embeddings)                                                                        | Relational data, migrations, and vector search in the same database                  |
| Auth         | Sessions or JWT in httpOnly cookies, argon2 password hashing, role-based middleware                                         | Fixes every auth hole in the old project                                             |
| File storage | S3-compatible object storage (e.g. Cloudflare R2 or Supabase Storage) for CVs, logos and project images                     | Never stored on the API server’s disk                                                |
| AI service   | Python + FastAPI: skill extraction, embeddings (a multilingual sentence-transformer), CV parsing, match scoring             | Plays to our ML background; can be swapped or scaled on its own                      |
| LLM          | An LLM API for the CV feedback text and the career assistant, called only from the AI service, with tool calls into our API | Grounded in real data, not free-form                                                 |
| Email        | A transactional email service for verification, resets and status updates                                                   |                                                                                      |
| Testing      | Vitest (unit), Supertest (API), Playwright (end-to-end), pytest (AI service)                                                | Tests are how we check vibecoded code                                                |
| CI/CD        | GitHub Actions: lint, type-check and test on every PR                                                                       | Nothing reaches `main` red                                                           |
| Hosting      | Vercel or Netlify (web), Render or Railway (API and AI), Neon or Supabase (Postgres)                                        | Free or cheap tiers, with a live demo link                                           |

The browser only talks to the API. The API owns all data access and calls the AI service internally, so the AI service is never exposed publicly.

## Data model

MVP 1 needs 17 PostgreSQL tables, and the AI and employer releases add 5 more, all linked by foreign keys. Applications reference the candidate and the listing by ID; they never copy their data.

| Table                                     | Key fields                                                                                                                                                                                           | Release |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `users`                                   | id, email, password\_hash, role (candidate / employer / admin), email\_verified, locale                                                                                                              | MVP 1   |
| `candidate_profiles`                      | user\_id, full\_name, headline, bio, location, education\_level, field, graduation\_year, visibility, avatar\_url                                                                                    | MVP 1   |
| `companies`                               | id, name, slug, description, industry, size, website, logo\_url, tin\_or\_reg\_no, verification\_status, verified\_at                                                                                | MVP 1   |
| `company_members`                         | company\_id, user\_id, role (owner / recruiter)                                                                                                                                                      | MVP 1   |
| `skills`                                  | id, name, aliases\[\], category                                                                                                                                                                      | MVP 1   |
| `candidate_skills`                        | candidate\_id, skill\_id, level (1–5), source (self / CV / project)                                                                                                                                  | MVP 1   |
| `projects`                                | id, candidate\_id, title, description, role, repo\_url, demo\_url, images\[\], started\_at, ended\_at                                                                                                | MVP 1   |
| `project_skills`                          | project\_id, skill\_id                                                                                                                                                                               | MVP 1   |
| `experiences`                             | candidate\_id, kind (job / internship / volunteer / certification / education), org, title, dates, description                                                                                       | MVP 1   |
| `listings`                                | id, company\_id, title, description, kind (job / internship), employment\_type, work\_mode, location, salary\_min, salary\_max, experience\_level, deadline, status (draft / live / closed / hidden) | MVP 1   |
| `listing_skills`                          | listing\_id, skill\_id, required (bool), weight                                                                                                                                                      | MVP 1   |
| `applications`                            | id, listing\_id, candidate\_id, cv\_file\_id, cover\_note, status, match\_score\_snapshot, unique(listing\_id, candidate\_id)                                                                        | MVP 1   |
| `application_events`                      | application\_id, from\_status, to\_status, actor\_id, note, created\_at                                                                                                                              | MVP 1   |
| `reports`                                 | id, listing\_id, reporter\_id, reason, details, status                                                                                                                                               | MVP 1   |
| `saved_listings`, `notifications`         | candidate\_id + listing\_id; user\_id, type, payload, read\_at                                                                                                                                       | MVP 1   |
| `files`                                   | id, owner\_id, kind (CV / logo / image), storage\_key, mime, size, consent\_at, deleted\_at                                                                                                          | MVP 1   |
| `cv_analyses`                             | file\_id, extracted\_json, feedback\_json, listing\_id (optional)                                                                                                                                    | MVP 2   |
| `embeddings`                              | owner\_type (profile / listing), owner\_id, vector (pgvector), model, updated\_at                                                                                                                    | MVP 2   |
| `interviews`                              | application\_id, scheduled\_at, mode, link, notes                                                                                                                                                    | MVP 3   |
| `assistant_threads`, `assistant_messages` | user\_id; thread\_id, role, content, tool\_calls                                                                                                                                                     | MVP 3   |

Personal-data rules built into the schema: CVs have a recorded consent and can be soft-deleted, then purged. Employers see a candidate’s contact details only after the candidate applies to them. Every status change is logged in `application_events`.

## API surface

The API is a REST API under `/api/v1`, with JSON in and out. Request bodies are validated with Zod schemas from `packages/shared`, and the user’s identity and role always come from the session, never from the request body.

| Area                   | Endpoints                                                                                                                                                            | Access                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Auth                   | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/verify-email`, `POST /auth/forgot-password`, `POST /auth/reset-password` | Public / signed in                    |
| Candidate profile      | `GET/PATCH /me/profile`, `CRUD /me/projects`, `CRUD /me/experiences`, `PUT /me/skills`, `GET /u/:username`                                                           | Candidate / public per visibility     |
| Skills                 | `GET /skills?q=` (autocomplete)                                                                                                                                      | Public                                |
| Companies              | `POST /companies`, `GET/PATCH /companies/:id`, `POST /companies/:id/verification`, `GET /companies/:slug`                                                            | Employer / public                     |
| Listings               | `GET /listings` (search + filters + pagination), `GET /listings/:id`, `POST /listings`, `PATCH /listings/:id`, `POST /listings/:id/close`                            | Public read / verified employer write |
| Applications           | `POST /listings/:id/applications`, `GET /me/applications`, `GET /listings/:id/applications`, `PATCH /applications/:id/status`                                        | Candidate / owning employer           |
| Saved and alerts       | `CRUD /me/saved-listings`, `CRUD /me/alerts`, `GET /me/notifications`                                                                                                | Candidate                             |
| Reports                | `POST /listings/:id/reports`                                                                                                                                         | Signed in                             |
| Files                  | `POST /files` (signed upload URL), `DELETE /files/:id`                                                                                                               | Owner                                 |
| Admin                  | `GET /admin/verifications`, `POST /admin/companies/:id/approve` and `/reject`, `GET /admin/reports`, `PATCH /admin/reports/:id`, `GET /admin/stats`                  | Admin                                 |
| Matching (MVP 2)       | `GET /me/matches` (ranked feed), `GET /listings/:id/match` (score + breakdown)                                                                                       | Candidate                             |
| CV analyser (MVP 2)    | `POST /me/cv-analyses`, `GET /me/cv-analyses/:id`, `POST /me/cv-analyses/:id/apply-to-profile`                                                                       | Candidate                             |
| Employer tools (MVP 3) | `GET /listings/:id/pipeline`, `POST /applications/bulk-status`, `CRUD /applications/:id/interviews`, `GET /listings/:id/analytics`                                   | Owning employer                       |
| Assistant (MVP 3)      | `POST /assistant/threads`, `POST /assistant/threads/:id/messages` (streamed)                                                                                         | Candidate                             |

The internal AI service exposes `POST /extract-skills`, `POST /embed`, `POST /parse-cv` and `POST /score`. Only the API can reach it, and it checks a shared secret.

## Build roadmap

The work is split into four phases, each ending in a gate. We only move on once the gate’s check passes, because each release builds on the data the one before it collects.

![Each release builds on the data the last one collects](images/roadmap.png)

We don’t set dates here because we haven’t agreed on our hours yet. Size each phase once Phase 0 shows how fast we actually move.

1. **Phase 0, Foundations:** monorepo, CI, `AGENTS.md`, Drizzle schema for all MVP 1 tables, auth with three roles, design tokens and base components (buttons, cards, chips, the tibeb border), deployed “hello world” on every host.
2. **Phase 1, MVP 1 Core:** company onboarding and admin verification, listing create/edit/expire, search and filters, portfolio profiles with projects and skills, apply, the status timeline with notifications, saved jobs, reports, seed data. _Gate 2:_ an employer posts a listing, a candidate applies, the employer moves them to Interview, and the candidate sees it, all tested end to end.
3. **Phase 2, MVP 2 AI:** skills taxonomy with autocomplete, AI service, rule-based match score v1, embeddings and v2, the ranked feed, CV parsing, profile pre-fill, CV vs vacancy check. _Gate 3:_ the scorer has unit tests on fixed cases, and every score shows its breakdown.
4. **Phase 3, MVP 3 Hiring:** kanban pipeline, applicant summaries, bulk responses, interviews, listing analytics, the career assistant with tool calls, Amharic answers. _Launch:_ live demo, seeded accounts, README, demo video.

### Design backlog (after the core features)

Interaction ideas to pick up once Phase 1 works end to end. Each one still gets its own plan and
review, and none may get in the way of keyboard use, touch screens or reduced-motion settings.

- Magnetic cursor (buttons pull the pointer slightly)
- Cursor spotlight (a soft light that follows the pointer on dark sections)
- Tilt cards (job and company cards tilt toward the pointer)
- Sticky navigation bar
- Hover feedback on every clickable element
- Dropdown menus (account menu, filters)
- Custom cursor
- Smooth scrolling between sections
- Back-to-top button
- The landing-page motion already previewed on the design canvas (clock intro, tibeb weave, list and ring animations)

## How we work: vibecode, then review together

Every feature follows the same loop. No feature is built until its plan is approved, and nothing merges until it has been reviewed and we can both explain it.

### The loop for every feature

1. **Write a feature plan:** screens (what’s on each), endpoints, database changes, what will be built, what’s out of scope, and the acceptance criteria we’ll test against.
2. **We approve, change or decline it.** Nothing is built before an approved plan.
3. **Build it** on a branch `feat/<name>`: schema first, then API, tests, and UI last. Run the app and the tests before opening a PR.
4. **Review:** open a PR with screenshots and a short summary. We go through the review checklist below and click through the acceptance criteria. Then we accept it or ask for changes, and revise until both of us accept.
5. **Merge and log:** squash-merge to `main`, and add any decision to the decision log.

### Project context file

An `AGENTS.md` at the repo root that every AI session reads. It covers the stack, folder structure, naming conventions, “never do” rules (no secrets in code, no `innerHTML`, no raw SQL outside the ORM, identity only from the session), and how to run tests. This keeps the AI consistent across sessions and between the two of us.

### Review checklist

- [ ] We can both explain what every changed file does
- [ ] Auth: the route checks role _and_ ownership (an employer can only touch their own listings and applicants)
- [ ] Input is validated with Zod; errors return clear messages and the right status codes
- [ ] No secrets, hardcoded URLs or leftover debug code
- [ ] Tests cover the happy path and at least one failure case
- [ ] UI works on a phone-width screen and in both languages
- [ ] No new dependency we didn’t agree on

### Git rules

- `main` is protected: PR only, and CI must pass.
- One feature per branch and per PR, kept small enough to review in one sitting.
- Conventional commit messages (`feat:`, `fix:`, `chore:`), so the history reads well on GitHub.
- Real names on commits from both of us, so the portfolio shows two contributors.

### Decision log

We add a row here whenever we make a choice the code alone doesn’t explain.

| Date       | Decision                                                                                   | Why                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-17 | Drizzle ORM instead of Prisma (pending your review in the Phase 0 PR)                      | Prisma needs native engine binaries the build environment can’t download; Drizzle is pure TypeScript with typed queries and SQL migrations |
| 2026-12-17 | Fonts bundled with the app instead of loaded from Google Fonts                             | Faster on slow connections, works offline, no third-party request                                                                          |
| 2026-12-17 | Every feature starts with an approved plan and ends with a reviewed PR                     | We stay in control of what’s built and understand all of it                                                                                |
| 2026-12-17 | Brand follows the logo: teal, white and light grey, gold for actions, woven-border accents | The first cream palette looked too yellow                                                                                                  |
| 2026-12-17 | Rebuild from scratch; the old project is used as a spec only                               | The main flow is broken and has security holes; a rewrite costs about the same as fixing it                                                |
| 2026-12-17 | Keep all six enhancement features, in three releases                                       | AI features need the core data first                                                                                                       |
| 2026-12-17 | Focus on students and graduates; skills and projects over years of experience              | The clearest gap that existing platforms leave                                                                                             |

## Portfolio checklist and open decisions

The project is portfolio-ready when a recruiter can open the live demo, log in with a demo account, and see working matching within 2 minutes.

### Portfolio checklist

- [ ] Live demo URL with seeded data: real-looking Ethiopian companies, 50+ listings, demo candidate and employer accounts
- [ ] README with the pitch, screenshots/GIF, architecture diagram, stack, how matching works, and local setup in under 5 commands
- [ ] “How matching works” page in the app itself
- [ ] Green CI badge and test coverage on the API and the matching scorer
- [ ] A 2-minute demo video
- [ ] A case-study write-up for each of our personal sites and LinkedIn: problem, our decisions, what we’d do next
- [ ] Clean commit history showing both contributors

### Open decisions

- [ ] Repo: whose GitHub account, or a shared GitHub organisation (recommended: an org, so it’s equally both of ours)
- [ ] Brand colours and motif: approve the direction above after seeing mockups
- [ ] LLM provider for the CV feedback and the assistant, and a monthly budget cap
- [ ] Sessions vs JWT for auth (recommended: sessions in a Postgres store, simpler and safer)
- [ ] Optional extra: job alerts through a Telegram bot, since Telegram is widely used in Ethiopia
- [ ] Do we run the user interviews (10 students, 5 job seekers, 5 employers) before MVP 2, to check the matching idea?
