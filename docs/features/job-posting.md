# Job posting

**Status:** built, awaiting review · **Branch:** `feat/job-posting` · **Approved:** 2026-12-21

Verified companies post jobs and internships; anyone can open a job's page. Applying comes in a
later feature.

## Screens

1. **My jobs** (`/employer/jobs`): the company's listings with status (Draft, Live, Closed, Expired),
   deadline and Edit / Close / Reopen.
2. **Post or edit a job** (`/employer/jobs/new`, `/employer/jobs/:id/edit`):
   - title, type (full-time, part-time, contract, internship), work mode (on-site, remote, hybrid), city
   - salary range in ETB and/or "Negotiable", experience level
   - deadline: a date picker; the hint repeats it in the other calendar
   - description, and skills from the list (up to 10, each required or nice-to-have)
   - **Save draft** or **Publish**
3. **Job page** (`/jobs/:id`): job details, required and nice-to-have skills, salary, deadline, company
   card. Where the match panel will go: "Create a profile to see your match". Apply leads to sign-up
   until applying exists.
4. Job rows on the landing and company pages open the job page; the employer dashboard links to My jobs.

## API

| Method | Path                                    | Who      | What                                                        |
| ------ | --------------------------------------- | -------- | ----------------------------------------------------------- |
| GET    | `/api/v1/employer/listings`             | Employer | Their company's listings, newest first                      |
| POST   | `/api/v1/employer/listings`             | Employer | Create as draft, or publish straight away (`publish`)       |
| GET    | `/api/v1/employer/listings/:id`         | Employer | One of their listings, with skills                          |
| PATCH  | `/api/v1/employer/listings/:id`         | Employer | Update fields and skills                                    |
| POST   | `/api/v1/employer/listings/:id/publish` | Employer | Draft or closed → live                                      |
| POST   | `/api/v1/employer/listings/:id/close`   | Employer | Live → closed                                               |
| GET    | `/api/v1/listings/:id`                  | Public   | A live listing from a verified company, before its deadline |
| GET    | `/api/v1/skills?q=`                     | Public   | Up to 20 skills matching a name or alias                    |

A listing that isn't the employer's own company's answers 404, the same as one that doesn't exist.

## Rules

- Drafts can be saved any time the employer has a company; **publishing needs a verified company**.
- If the company goes back to review, its live jobs leave public view until it is approved again.
- Salary: a range, "Negotiable", or both; never neither. Max ≥ min.
- Deadline: from tomorrow to 60 days ahead (Addis Ababa time) when publishing. After it passes, the
  job shows as Expired and leaves public view; no scheduled job is needed.
- Type "Internship" makes the listing an internship; everything else is a job.
- Skills: 1–10, no duplicates, at least one marked required.

## Database

`listings`: add `salary_negotiable` (boolean, default false). New migration `0002_…`.

## Out of scope

Applying, the search page with filters, match scores, formatted descriptions, editing a job's company,
deleting listings (close them instead).

## Acceptance criteria

- [x] A verified employer posts a job; it appears on the landing page, the company page and its own page
- [x] An employer whose company is pending can save a draft but not publish
- [x] Closing a job removes it from public view; reopening brings it back
- [x] Salary shows as a range, "negotiable", or both, in English and Amharic
- [x] One employer can't see or change another company's listings
- [x] Every screen works in English and Amharic, and on a phone

## Screenshots

See `docs/screenshots/job-posting/`: dashboard card, jobs list, form errors, filled form, job page (English, Amharic, phone) and the form on a phone.
