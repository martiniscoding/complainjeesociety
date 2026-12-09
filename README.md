# JEE Society — Complaint Portal

A confidential complaint box for JEE Society students, and a private inbox for
Sreyash Bhaiya to work through it.

- **`/`** — public form. No login. Mentor name, student name, complaint.
- **`/admin`** — password-protected dashboard. Filter, search, and tick
  complaints off as they get handled.

Dark mode only, mobile first.

---

## Stack

| Piece      | Choice                                             |
| ---------- | -------------------------------------------------- |
| Framework  | Next.js 16 (App Router, TypeScript)                |
| Styling    | Tailwind CSS v4                                     |
| Database   | Postgres (Neon) via Drizzle ORM + postgres.js      |
| Validation | zod, shared by the browser and the server          |
| Auth       | `jose` JWT in a signed, httpOnly cookie            |

---

## Quick start

### 1. Install

```bash
npm install
```

### 2. Set your environment

```bash
cp .env.example .env.local
```

Then fill in `.env.local`:

| Variable         | What it is                                                      |
| ---------------- | --------------------------------------------------------------- |
| `DATABASE_URL`   | Postgres connection string                                       |
| `ADMIN_PASSWORD` | The one password for `/admin`. Make it long.                     |
| `JWT_SECRET`     | Signs the session cookie. 32+ characters.                        |

Generate a secret:

```bash
openssl rand -base64 32
```

### 3. Get a database

**Option A — Neon (what production uses).** Create a project at
[neon.tech](https://neon.tech), copy the **pooled** connection string into
`DATABASE_URL`, and keep `?sslmode=require` on the end.

**Option B — no account needed.** This repo ships a throwaway Postgres that
runs locally (PGlite over a real TCP socket, so everything behaves as it would
against Neon). In its own terminal:

```bash
npm run db:local
```

Then point `.env.local` at it:

```
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/postgres"
```

Data lives in `./.pglite` — delete that folder to start clean.

### 4. Create the table

```bash
npm run db:migrate
```

### 5. Run it

```bash
npm run dev
```

- Form: <http://localhost:3000>
- Admin: <http://localhost:3000/admin>

---

## Scripts

| Command               | What it does                                          |
| --------------------- | ----------------------------------------------------- |
| `npm run dev`         | Dev server                                             |
| `npm run build`       | Production build                                       |
| `npm run start`       | Serve the production build                             |
| `npm run lint`        | ESLint                                                 |
| `npm run typecheck`   | `tsc --noEmit`                                         |
| `npm run db:local`    | Local throwaway Postgres on port 5432                  |
| `npm run db:generate` | Write a migration from changes to `src/db/schema.ts`   |
| `npm run db:migrate`  | Apply pending migrations                               |
| `npm run db:push`     | Push the schema without a migration file (dev only)    |
| `npm run db:studio`   | Drizzle Studio, to browse the data                     |

---

## Project structure

```
src/
  app/
    page.tsx                     Public complaint form
    admin/page.tsx               Dashboard
    admin/login/page.tsx         Password sign-in
    api/complaints/              POST — public, creates a complaint
    api/admin/complaints/        GET — list, filter, search
    api/admin/complaints/[id]/   PATCH — tick resolved / unresolved
    api/admin/login/             POST — sets the session cookie
    api/admin/logout/            POST — clears it
  components/
    ComplaintForm.tsx            Form, validation, success state
    TrustNotes.tsx               The two promises above the form
    Field.tsx  Button.tsx  Toast.tsx  Seal.tsx  Wordmark.tsx
    admin/
      AdminDashboard.tsx         Fetching, filters, optimistic ticking
      ComplaintRow.tsx  StatCard.tsx  FilterTabs.tsx
      SearchBar.tsx  EmptyState.tsx  LoginForm.tsx  LogoutButton.tsx
  db/schema.ts                   The complaints table
  lib/auth.ts                    JWT sign + verify, cookie handling
  lib/validation.ts              zod schemas shared by client and server
  lib/rate-limit.ts              Per-IP limiter
  proxy.ts                       Route guard (Next 16's name for middleware)
drizzle/                         Generated SQL migrations
scripts/local-db.mts             The local Postgres
```

---

## How the pieces work

**Nothing leaks through the public routes.** `POST /api/complaints` only ever
answers `{ ok: true }`. Reading complaints happens exclusively under
`/api/admin/*`.

**Two locks on the admin side.** `src/proxy.ts` turns away any request to
`/admin` or `/api/admin/*` without a valid session, and every admin route
handler checks again on its own. A routing mistake alone can't expose the inbox.

**The session cookie** is a `jose` HS256 JWT — httpOnly, `sameSite=lax`, secure
in production, seven days. Changing `JWT_SECRET` signs everyone out.

**Spam protection** is two layers: a honeypot field that people never see, and a
per-IP limit of 5 complaints an hour. A bot that fills the honeypot gets the
same `{ ok: true }` as everyone else and nothing is written, so it learns
nothing. Sign-in attempts are limited separately (10 per 15 minutes).

The limiter lives in process memory — simple, and it resets on deploy. On
Vercel each serverless instance counts separately, which is fine at this scale.
To make it exact, swap the body of `checkRateLimit` in
[`src/lib/rate-limit.ts`](src/lib/rate-limit.ts) for Vercel KV or Upstash
Redis; nothing that calls it changes.

**Ticking a complaint off** updates the screen immediately and rolls back with
an error toast if the server disagrees. A resolved row dims and strikes
through, and it can always be unticked.

---

## Deploying to Vercel

### 1. Create the Neon database

1. Make a project at [neon.tech](https://neon.tech).
2. Copy the **pooled** connection string (the host contains `-pooler`).

### 2. Push this repo to GitHub

```bash
git add .
git commit -m "JEE Society complaint portal"
git remote add origin git@github.com:your-account/your-repo.git
git push -u origin main
```

### 3. Import it into Vercel

[vercel.com/new](https://vercel.com/new) → pick the repo. The framework is
detected automatically; no build settings to change.

### 4. Add the environment variables

Under **Settings → Environment Variables**, for Production *and* Preview:

| Name             | Value                                        |
| ---------------- | -------------------------------------------- |
| `DATABASE_URL`   | The Neon pooled connection string            |
| `ADMIN_PASSWORD` | A long password                              |
| `JWT_SECRET`     | `openssl rand -base64 32`                    |

### 5. Create the table in Neon

Migrations don't run during a Vercel build. Run them once from your machine,
pointed at Neon:

```bash
DATABASE_URL="your-neon-pooled-url" npm run db:migrate
```

Repeat this after any future `npm run db:generate`.

### 6. Deploy, then check

Visit the deployment, submit a test complaint, sign in at `/admin`, tick it off,
untick it. Then delete the test row in Drizzle Studio or the Neon console.

> **Rotating the admin password** is just editing `ADMIN_PASSWORD` in Vercel and
> redeploying. Existing sessions survive — to sign everyone out, change
> `JWT_SECRET` too.

---

## Changing the look

The whole palette is six values at the top of
[`src/app/globals.css`](src/app/globals.css). `--color-royal` is the single
accent; swap it and the buttons, tabs, seal, focus rings and pending count all
follow. `--color-royal-bright` is the same hue lightened for small text on the
near-black ground, and `--color-alarm` is the amber reserved for errors.

Type is set in [`src/app/layout.tsx`](src/app/layout.tsx): Newsreader for
headings and the two promises, Hanken Grotesk for everything else.
