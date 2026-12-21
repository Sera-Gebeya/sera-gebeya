# Company onboarding and verification

**Status:** built, awaiting review · **Branch:** `feat/company-onboarding` · **Approved:** 2026-12-21

An employer sets up their company and submits it for review. An admin approves it or sends it back
with a reason. Only verified companies appear publicly (job listings, company page). Posting jobs
comes in the next feature.

## Screens

1. **Employer dashboard:** shows the company's status.
   - No company yet: a "Set up your company" card.
   - Pending: "We're reviewing your company", with the date it was submitted.
   - Rejected: the admin's reason and a "Fix and resubmit" button.
   - Verified: a verified badge, a link to the public company page, and "Edit details".
2. **Setup wizard** (`/employer/company/new`), three steps with a progress bar:
   1. Company: name, industry, size, city, website (optional)
   2. About: a short description
   3. Verification: TIN, contact person, contact phone, then a summary and "Submit for review"
3. **Edit company** (`/employer/company/edit`): all fields on one page. When the company is verified,
   a note warns that changing the name or TIN sends it back to review.
4. **Admin verification queue** (`/admin/companies`): pending companies, oldest first. Each shows its
   details, with Approve or Reject; rejecting requires a reason.
5. **Public company page** (`/companies/:slug`): verified companies only. Initials badge, name,
   verified badge, industry, size, city, website, description and open roles. Company names in job
   lists link here.

## API

| Method | Path                                  | Who      | What                                                            |
| ------ | ------------------------------------- | -------- | --------------------------------------------------------------- |
| GET    | `/api/v1/employer/company`            | Employer | Their company, or `null`                                        |
| POST   | `/api/v1/employer/company`            | Employer | Create and submit for review. 409 if they already have one      |
| PATCH  | `/api/v1/employer/company`            | Employer | Update. Rules below                                             |
| GET    | `/api/v1/admin/companies?status=`     | Admin    | Companies by status (default `PENDING`), oldest submitted first |
| POST   | `/api/v1/admin/companies/:id/approve` | Admin    | Pending → verified. Emails the employer                         |
| POST   | `/api/v1/admin/companies/:id/reject`  | Admin    | Pending → rejected, reason required. Emails the employer        |
| GET    | `/api/v1/companies/:slug`             | Public   | Verified companies only (404 otherwise), with open roles        |

The employer's company is always found from the session (`company_members.user_id = req.user.id`),
never from an id in the request.

## Rules

- One company per employer (unique on `company_members.user_id`).
- Updating a **rejected** company resubmits it (pending, reason cleared).
- Changing the **name or TIN** of a **verified** company sends it back to pending. Other edits
  (description, website, size…) stay verified.
- Only a pending company can be approved or rejected (409 otherwise).
- TIN: 10 digits. Phone: Ethiopian mobile, stored as `+2519XXXXXXXX` or `+2517XXXXXXXX`; typed as
  `09…`, `9…`, `+251 9…` all work.
- The slug is made from the name when the company is created and doesn't change, so links keep working.

## Database

`companies`: add `contact_name`, `contact_phone`, `submitted_at`, `reviewed_at`, `reviewed_by`
(→ users, set null on delete), `rejection_reason`. `company_members`: unique index on `user_id`.
New migration `0001_…`; the merged `0000_init` is not edited.

## Out of scope

Logo and document uploads (initials badge for now), several recruiters per company, official email
domain check, in-app notifications (emails only for now), editing the slug.

## Acceptance criteria

- [x] An employer completes the wizard and sees "pending"; they can't create a second company
- [x] An admin approves it; the employer gets an email and sees "verified"; the public page works
- [x] An admin rejects one with a reason; the employer sees the reason, fixes it and resubmits
- [x] Changing the name of a verified company sends it back to review; changing the description doesn't
- [x] Unverified companies 404 on the public page; employers can't reach admin routes and vice versa
- [x] Every screen works in English and Amharic, and on a phone
- [x] Browser walkthrough of the whole flow passes (21/21), and the Phase 0 walkthrough still passes (17/17)

## Also in this change

- Form errors and API messages now show in Amharic when Amharic is on (sign-up, log-in and password
  reset included), through one lookup in `am.json` under `messages`.
- Company names in job lists link to the company page.
- `docs/PLAN.md`: a design backlog of interaction ideas for after the core features.

## Screenshots

`docs/screenshots/company-onboarding/`: wizard, pending, rejected, admin queue (desktop and phone),
company page (English and Amharic).
