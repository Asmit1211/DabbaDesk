# DabbaDesk

Tiffin service, without the WhatsApp chaos. Customers skip meals from a personal link; the cook sees the exact live count, route sheets, monthly UPI bills, and a menu-driven shopping list. Works in Hindi and English.

## Run

1. Create a Supabase project and run [`supabase/migrations/20261213000000_init.sql`](supabase/migrations/20261213000000_init.sql) in its SQL Editor (or `supabase db push`).
2. Copy `.env.example` to `.env.local` and fill in the Supabase URL, publishable key and secret key.
3. Start the app:

```bash
npm install
npm run dev        # http://localhost:3000
```

Needs Node 20.9+. The first request seeds a demo kitchen into the empty database. To re-seed, empty the tables (`truncate cook, routes, customers, skips, payments, activity, menu, login_attempts restart identity cascade;`) and reload.

| Page | URL |
|---|---|
| Landing | `/` |
| Cook login (PIN **1234**) | `/cook/login` |
| Cook dashboard / routes / customers / bills / menu / settings | `/cook/...` |
| Customer page | `/c/priya-demo`, `/c/rahul-demo`, `/c/anjali-demo` |
| Live demo (split screen) | `/demo` |

## Demo script

1. Log in as the cook, open `/demo`, and press **Reset demo**. Tomorrow's lunch count shows **40**.
2. Tap **Skip tomorrow** on each of the three phones. The count drops 40 → 39 → 38 → 37 live, over Supabase Realtime.

The skip cutoff for tomorrow defaults to **10 PM IST**. If you demo later than that, raise it under Settings.

## Time zone

Everything uses **Asia/Kolkata**, whatever the server or browser time zone (`src/lib/time.ts`):
- Calendar dates are stored as `YYYY-MM-DD` for the IST day, and months as `YYYY-MM`.
- Timestamps are stored as ISO strings with an explicit `+05:30` offset.
- "Today", "tomorrow" and the skip cutoff are all worked out on the IST clock.

## Stack

Next.js 16 (App Router), React 19, Tailwind CSS v4, shadcn/ui (Radix), Supabase Postgres (server-side via `@supabase/supabase-js`), Supabase Realtime broadcast for live updates, `qrcode` for UPI QR codes.

### How data access works

- All reads and writes run on the server with the Supabase **secret** key (`src/lib/db.ts`). Every table has row-level security on and no policies, and the `anon`/`authenticated` roles have no grants, so the public key can't read data.
- Live updates: the server broadcasts change events with `httpSend` (a single REST call, which suits serverless). Cook dashboards subscribe with the **publishable** key to a channel whose name is an HMAC of `DABBA_SECRET`. Only logged-in cooks get that name, from `/api/live`.
- Aggregates (daily counts, route sheets, bill skip counts) and the login throttle are Postgres functions in the migration. Only `service_role` can execute them.

## Deploying to Vercel

1. **Supabase:** create the project and run the migration SQL once (see Run). In **Realtime → Settings**, keep public channel access allowed. The live channel's secret name protects it.
2. **Vercel:** import the repo with `dabbadesk` as the root directory if it lives in a monorepo. The Next.js preset needs no build settings.
3. **Environment variables** (Project → Settings → Environment Variables):

| Variable | Required | Value |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Publishable (`sb_publishable_…`) or legacy anon key |
| `SUPABASE_SECRET_KEY` | yes | Secret (`sb_secret_…`) or legacy service_role key. Server only. |
| `DABBA_SECRET` | yes | 16+ random chars. Signs the cook session and names the live channel. |
| `APP_ORIGIN` | recommended | Public URL for WhatsApp bill links, e.g. `https://dabba.example.com` |
| `DABBA_COOK_PIN` | optional | 4-digit PIN used when the database is first seeded. Default `1234`. |

The Vercel Supabase integration's names (`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) also work.

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

4. Deploy, then open `/api/health` (200 means the database is reachable) and `/cook/login`.

After the first visit seeds demo data, change the PIN, prices and UPI ID under Settings, and remove the demo customers before real use. Wrong PINs are throttled (5 per 15 minutes per IP), and the session cookie is `Secure` in production.
