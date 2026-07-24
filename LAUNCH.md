# Creator OS — Launch Guide

A complete guide to running, deploying, and configuring **Creator OS** with real
user accounts and cloud storage.

Creator OS is now a full-stack app:

- **Frontend:** React + Vite + TypeScript + Tailwind + Zustand (static SPA).
- **Backend:** Netlify Functions (`netlify/functions/`) for auth + sync.
- **Database:** PostgreSQL (e.g. **Neon**) — stores accounts and each account's
  complete app state as JSON.
- **Auth:** email + password. Passwords are hashed (scrypt + per-user salt) and
  sessions use a signed JWT. Password reset is via emailed link.

Every detail a user enters (pillars, platforms, content board, calendar, posts,
KPIs, goals, ideas, reflections, trips, saved places, integrations, reminders,
and weekly check-ins) is saved to their account and synced automatically.

---

## 1. Prerequisites

- **Node.js 18+** and **npm** (`node -v`, `npm -v`).
- A **GitHub** account (for deploy).
- A **Netlify** account (free).
- A **Neon** account (free Postgres) — or any Postgres database.

---

## 2. Install

```bash
npm install
```

---

## 3. Create the database (Neon)

1. Go to https://neon.tech → create a project.
2. Open the project's **SQL Editor** and run the contents of [`schema.sql`](schema.sql).
   This creates two tables: `accounts` and `user_profiles`.
3. Back on the dashboard, copy the **pooled connection string** (starts with
   `postgresql://...`). You'll paste it into Netlify as `DATABASE_URL`.

> The whole schema lives in `schema.sql` so you always have one source of truth.

---

## 4. Run locally

Two options:

**A. UI only (no login/sync):**

```bash
npm run dev            # http://localhost:5273
```

**B. Full stack (auth + sync work locally):** use the Netlify CLI so the
`/.netlify/functions/*` endpoints run too.

```bash
npm install -g netlify-cli
netlify dev
```

Create a `.env` file in the project root for local secrets (git-ignored):

```
DATABASE_URL=postgresql://...your Neon pooled string...
JWT_SECRET=any-long-random-string
# Optional email provider for password resets (see section 7):
# RESEND_API_KEY=...
```

---

## 5. Build

```bash
npm run build     # tsc -b && vite build -> dist/
npm run preview   # preview the built static output
```

Optional quality checks:

```bash
npm run typecheck
npm run test
```

---

## 6. Deploy to Netlify

1. Push this project to a GitHub repo:

   ```bash
   git init
   git add -A
   git commit -m "Creator OS with accounts + cloud sync"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```

2. In Netlify: **Add new site → Import an existing project** → pick the repo.
   The included `netlify.toml` already sets:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Functions directory:** `netlify/functions`
   - SPA redirect (so refreshes work).

3. **Site settings → Environment variables** → add:
   - `DATABASE_URL` = your Neon pooled connection string
   - `JWT_SECRET` = a long random string (e.g. `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
   - *(optional, for password reset emails)* `RESEND_API_KEY` **or** the `SMTP_*` vars (section 7)
   - *(optional)* `OWNER_EMAILS` = comma-separated emails allowed to export all accounts

4. **Deploy**. Netlify gives you an HTTPS URL. Open it, create an account, and
   your data starts syncing.

> After changing environment variables, trigger a redeploy so functions pick them up.

---

## 7. Password reset emails (optional)

Reset links are emailed. Configure **one** provider as Netlify env vars:

**Resend (simplest):**
- `RESEND_API_KEY` — from https://resend.com
- `RESEND_FROM` — optional, e.g. `Creator OS <onboarding@resend.dev>`

**SMTP (e.g. Gmail app password):**
- `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_PORT` (default 465) and `SMTP_FROM`.

Without a provider, sign-in/sign-up still work; only the "forgot password" email won't send.

---

## 8. Blank slate for new users

The app ships clean for everyone:

- **New accounts** get an empty profile automatically — no sample/demo content.
  (Structural defaults like the starter pillars, platforms, and reflection
  prompts remain so the app is usable immediately.)
- The demo/sample content only exists in-memory before sign-in and is never
  written to any account.

To wipe the whole database and start completely fresh (e.g. before launch), run
this in the Neon SQL editor:

```sql
truncate table user_profiles;
truncate table accounts cascade;
```

That removes every account and all stored data. The next person to visit signs
up into a clean, empty app.

On your own machine, you can also clear any leftover local cache from
development in the browser console:

```js
localStorage.clear(); location.reload();
```

---

## 9. How storage works

- On sign-in, the app **pulls** your account's saved state from the database
  (the cloud is the source of truth).
- As you make changes, the app **pushes** the entire app state (debounced) so
  every field is captured. A "Saved / Saving / Sync now" pill shows status.
- **Settings → Account** lets you change your password, toggle auto-sync, sign
  out, and (for owner emails) export all accounts.

---

## 10. Troubleshooting

- **Login/signup returns a 500:** `DATABASE_URL` or `JWT_SECRET` isn't set on
  Netlify, or the tables weren't created — re-run `schema.sql`.
- **`gen_random_uuid() does not exist`:** run `create extension if not exists pgcrypto;` (already in `schema.sql`).
- **Functions 404 locally:** use `netlify dev` (plain `npm run dev` doesn't run functions).
- **Functions 404 while using plain Vite dev:** this project includes a development-mode
  fallback in cloud/auth calls so core UI testing can continue without functions,
  but full auth + sync behavior should still be tested via `netlify dev`.
- **Reset email not arriving:** configure `RESEND_API_KEY` or `SMTP_*`, then redeploy.
- **Refresh shows 404 on deploy:** the SPA redirect is in `netlify.toml` and `public/_redirects`; make sure they're deployed.

---

## 11. Quick reference

- Install: `npm install`
- Dev (UI): `npm run dev` → http://localhost:5273
- Dev (full stack): `netlify dev`
- Build: `npm run build` → `dist/`
- Typecheck: `npm run typecheck`
- Tests: `npm run test`
- DB schema: `schema.sql`
- Netlify env: `DATABASE_URL`, `JWT_SECRET` (+ optional email + `OWNER_EMAILS`)
