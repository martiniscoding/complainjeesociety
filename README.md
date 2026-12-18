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
    TurnstileWidget.tsx          The bot check, rendered explicitly (off)
    Field.tsx  Button.tsx  Toast.tsx  Seal.tsx  Wordmark.tsx
    admin/
      AdminDashboard.tsx         Fetching, filters, optimistic ticking
      ComplaintRow.tsx  StatCard.tsx  FilterTabs.tsx
      SearchBar.tsx  EmptyState.tsx  LoginForm.tsx  LogoutButton.tsx
  db/schema.ts                   The complaints table
  lib/auth.ts                    JWT sign + verify, cookie handling
  lib/validation.ts              zod schemas shared by client and server
  lib/rate-limit.ts              Per-IP limiter
  lib/turnstile.ts               Turnstile siteverify (server only, off)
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

**Spam protection** is three layers right now: a honeypot field that people
never see, a per-IP limit of 5 complaints an hour, and a global hourly ceiling
on how much can be written at all. A bot that fills the honeypot gets the same
`{ ok: true }` as everyone else and nothing is written, so it learns nothing.
Sign-in attempts are limited separately (10 per 15 minutes).

A fourth layer, the Cloudflare Turnstile check, is **switched off** — see
below.

`POST /api/complaints` runs the cheap checks first, so a request already headed
for rejection never costs a round trip: honeypot → field validation → per-IP
limit → *(Turnstile, when on)* → global cap → insert. The global cap is counted
**last**, deliberately: counting rejected attempts would let anyone exhaust the
hourly budget with garbage and lock out the whole school — a denial of service
dressed up as protection.

### Turnstile is off

`TURNSTILE_ENABLED` in `src/lib/validation.ts` is `false`, so the form renders
no widget and the API verifies no token. Everything else about the integration
is still in the tree and still wired up — the widget component, the siteverify
call, the action binding, the hostname allowlist. **Flip that one constant to
`true` to bring the check back.** It is a constant rather than an environment
variable on purpose: turning the check *off* needs no configuration anywhere,
so no deploy can quietly re-enable it, and no missing variable can quietly
disable it.

When it is on, verification **fails closed** — if Cloudflare is unreachable the
submission is refused with a 503 rather than waved through, so nobody can
disable the check by making siteverify time out. Tokens are bound to the
`complaint` action, so a token minted against another form on the same sitekey
won't spend here.

### What this does and doesn't stop

With Turnstile off, nothing stops a headless script from posting. It can't beat
the per-IP limit from one address, but IP rotation is cheap, and the honeypot
only catches bots naive enough to fill every field they find.

Turnstile, when on, ends that attack: a script with no browser can't get a
token at all. Even then it is **not** a ceiling, and two gaps are worth knowing
about. Cloudflare's replay rejection is *eventually consistent* — their SLO
covers repeats arriving five seconds or more after the first redemption, and
they note that concurrent requests may both succeed. So one token, fired as a
burst of simultaneous requests, can partly land. Separately,
Turnstile-solving services sell tokens for roughly $1–3 per thousand.

Either way the inbox is listed with a `.limit(500)` and no pagination, so
roughly 500 junk rows would bury every real complaint. That is what the
**global hourly cap** is for: a ceiling on total writes per hour, default 60,
set with `COMPLAINT_GLOBAL_HOURLY_LIMIT`. It is the only layer that holds
regardless of IP rotation, replay races or solver services — and with the bot
check off, it and the per-IP limit are the only ones left that hold at all.
When it trips, the form answers 503 and says nothing was lost; the server logs
it loudly, because it also turns real students away.

### Where the counters live

Both limits count in the `rate_limits` table, not in process memory. That
matters on Vercel: each serverless instance has its own memory, so an in-memory
limit silently becomes (limit × instances) and resets on every cold start —
loosening precisely when a flood scales the app out.

Each check is one atomic upsert, so concurrent requests on different instances
cannot race into a lost update; Postgres serialises them on the primary key.
Expired rows are pruned opportunistically on write, so the table stays small
without a cron job.

If the database is unreachable, `checkRateLimit` falls back to the old
in-process limiter and flags the result `degraded`. A weak limit during an
outage beats no limit at all.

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

| Name              | Value                             |
| ----------------- | --------------------------------- |
| `DATABASE_URL`    | The Neon pooled connection string |
| `ADMIN_PASSWORD`  | A long password                   |
| `JWT_SECRET`      | `openssl rand -base64 32`         |

`COMPLAINT_GLOBAL_HOURLY_LIMIT` is optional and defaults to 60.

The two Turnstile variables are **not needed** while the bot check is off, and
setting them does nothing on its own. If you turn it back on by flipping
`TURNSTILE_ENABLED` in `src/lib/validation.ts`, add both:

| Name                             | Value                                    |
| -------------------------------- | ---------------------------------------- |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | The Turnstile sitekey (public)           |
| `TURNSTILE_SECRET_KEY`           | The Turnstile secret (never in a bundle) |

Both come from the Cloudflare dashboard → **Turnstile** → your widget, and both
must belong to the *same* widget. Add the deployment's hostname to that widget,
or the check fails in the browser. Optionally set `TURNSTILE_ALLOWED_HOSTNAMES`
to a comma-separated list to reject tokens solved anywhere else; leave it unset
to keep previews working.

Locally you need neither: with both unset, the app falls back to Cloudflare's
always-passes test keys, which work on `localhost`. Don't set only one — a real
sitekey paired with the test secret always fails, because test secrets accept
only the dummy token.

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
