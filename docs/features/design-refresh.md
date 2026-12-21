# Design refresh

**Status:** built, awaiting review · **Branch:** `feat/design-refresh` · **Approved:** 2026-12-21

The approved design (teal and gold, tibeb borders, Ethiopian clock, English/Amharic throughout)
applied to every page that exists today. The job feed, job detail and mobile job screens take
the same design when those features are built.

## What's built

**API**

- `GET /api/v1/listings/latest`: public, read-only. Returns up to 8 listings that are `LIVE`,
  from a `VERIFIED` company, with a deadline today or later in Addis Ababa time. Optional `q`
  (title) and `location` searches, matched case-insensitively with `%` and `_` treated as text.
  Also returns `totalOpen`, the count of all open listings. No description or private fields.
- Query schema and response types in `packages/shared/src/listings.ts`.

**Web**

- New palette in `styles.css` (gold `#efb02e`, teal, buna brown) under the same token names, plus
  `body`, `mint`, `mist`, `sea` and `earth-500`. Gold focus ring, gold text selection, aligned digits.
- `lib/ethiopian-date.ts`: Gregorian ↔ Ethiopian calendar, Ethiopian time, Ge'ez numerals.
  English pages show Gregorian dates (GC); Amharic pages show Ethiopian dates (EC).
- `components/EthiopianClock.tsx`: live clock in Ethiopian time with Ge'ez numerals.
  Screen readers hear the time, not the drawing. With reduced motion it updates once a minute
  and has no second hand.
- Landing page rebuilt:
  - top bar with today's date and the open-role count
  - hero with a working search and the clock
  - "Hiring this week" from the new endpoint, with loading, empty, error and no-results states
  - how it works
  - employer section with the verification checklist
  - footer
- The logo name follows the language (Sera Gebeya / ሥራ ገበያ). English mode shows no Amharic text
  and Amharic mode shows no English text, apart from the EN button, skill names and acronyms,
  and job titles or company names as employers type them.
- Sign-up, log-in, password reset, verify email, dashboards and error pages restyled; behaviour
  unchanged.
- Assets: `public/city.webp` (Addis Ababa skyline, recoloured teal; original photo from Pexels,
  free licence), `public/tibeb.svg` and `public/tibeb-edge.svg` (drawn for this project).
- New dependency: `@fontsource-variable/noto-serif-ethiopic`, the Ge'ez numerals on the clock.

## Acceptance criteria

- [x] Landing page shows real open jobs; search narrows them; empty, error and loading states work
- [x] EN/አማ switch changes every string, the logo name and the calendar
- [x] Ethiopian calendar conversion correct for Pagume, Genna and September 12 new years (tests)
- [x] Clock shows Ethiopian time in Addis Ababa from any time zone (tests)
- [x] Phase 0 walkthrough still passes in a real browser (17/17)
- [x] No sideways scroll at phone width
- [x] `format:check`, `lint`, `typecheck`, `test` (63 tests), `build` all pass

## Out of scope

Job feed, job detail, company pages and matching scores (Phase 1). Header links that point to pages
that don't exist yet: the landing page links to its own sections instead.

## Screenshots

`docs/screenshots/design-refresh/`: home (English, Amharic, phone), log in, employer dashboard (Amharic).
