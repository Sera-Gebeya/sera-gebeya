# Deploying Sera Gebeya

Three free services, connected to GitHub so every merge to `main` deploys by itself.

| Part     | Host            | Config in this repo            |
| -------- | --------------- | ------------------------------ |
| Database | Neon (Postgres) | none: just a connection string |
| API      | Render          | `render.yaml`                  |
| Web app  | Vercel          | `apps/web/vercel.json`         |

The browser only ever talks to the Vercel address. Vercel forwards `/api/*` to the API on Render
(`apps/web/vercel.json`), so the login cookie belongs to the Vercel site and works normally.

Set them up in this order: **Neon → Render → Vercel**. Sign up for each with your GitHub account.

## 1. Neon (database)

1. Go to **neon.tech** → **Sign up** with GitHub.
2. Create a project: name `sera-gebeya`, Postgres version: the default, region **AWS Europe (Frankfurt)**.
3. On the project dashboard click **Connect**. Copy the connection string. It looks like
   `postgresql://neondb_owner:...@ep-...eu-central-1.aws.neon.tech/neondb?sslmode=require`.
   Keep it private: it contains the database password.

## 2. Render (API)

1. Go to **render.com** → **Get Started** → sign up with GitHub.
2. **New + → Blueprint** → connect GitHub if asked → pick `Sera-Gebeya/sera-gebeya`.
3. Render reads `render.yaml` and shows one service, `sera-gebeya-api`. It asks for two values:
   - `DATABASE_URL`: paste the Neon connection string.
   - `WEB_ORIGIN`: `https://sera-gebeya.vercel.app` (fix it in step 4 if Vercel gives you a different address).
4. **Apply**. The first build takes 3–5 minutes. The log ends with
   `Migrations applied.`, `Demo data: added to the empty database.` and `Sera Gebeya API listening…`.
5. Copy the service URL from the top of its page, e.g. `https://sera-gebeya-api.onrender.com`.
   Open `<that URL>/api/v1/health`: it should show `{"ok":true}`.
6. **If the URL is not exactly `https://sera-gebeya-api.onrender.com`** (Render adds a suffix when a name is
   taken), put your URL into `apps/web/vercel.json` → `rewrites[0].destination`, and merge that change.

If Render won't create a Blueprint on the free plan, create it by hand instead: **New + → Web Service** →
pick the repo → Runtime **Node**, Region **Frankfurt**, Instance **Free**, and copy **Build Command**,
**Start Command**, **Health Check Path** and every **environment variable** from `render.yaml`.

## 3. Vercel (web app)

1. Go to **vercel.com** → **Sign up** with GitHub.
2. **Add New… → Project** → import `Sera-Gebeya/sera-gebeya`.
3. Project name: `sera-gebeya`. **Root Directory: click Edit → choose `apps/web`.** Leave the build settings
   as they are: `apps/web/vercel.json` sets them.
4. **Deploy**. It takes about a minute. Your address is shown at the end, e.g. `https://sera-gebeya.vercel.app`.

## 4. Connect them

- If your Vercel address differs from what you typed for `WEB_ORIGIN` on Render, change it: Render →
  `sera-gebeya-api` → **Environment** → edit `WEB_ORIGIN` → **Save, rebuild and deploy**.

## 5. Check it

- Open the Vercel address on your phone. The first load after a quiet spell can take 30–50 s: the free API
  sleeps after 15 minutes without visitors.
- Log in with a demo account (`candidate@demo.sera`, `employer@demo.sera`, `admin@demo.sera`,
  password `Demo1234`), and try another role's page: you should be blocked.

## Settings reference (Render → Environment)

| Variable         | Value                  | What it does                                                               |
| ---------------- | ---------------------- | -------------------------------------------------------------------------- |
| `DATABASE_URL`   | Neon connection string | The database                                                               |
| `WEB_ORIGIN`     | Your Vercel address    | Allowed origin + links in emails                                           |
| `NODE_ENV`       | `production`           | Secure cookies, rate limits on                                             |
| `TRUST_PROXY`    | `2`                    | Browser → Vercel → Render: so rate limits see real visitor IPs             |
| `SEED_DEMO_DATA` | `true` / `false`       | Adds demo data to an **empty** database on start. Never touches real data. |

## Known limits (free tier)

- The API sleeps after 15 minutes idle; the first request wakes it in ~30–50 s.
- No real emails yet (needs a domain + Resend). Verification links go to Render's log; the
  "confirm your email" banner just stays, and nothing is blocked by it.
- The Render address itself is public. Requests sent straight to it skip Vercel, so they could
  fake the visitor IP that rate limits use. Fine for a portfolio; fix later with a private service or a
  shared secret header.
