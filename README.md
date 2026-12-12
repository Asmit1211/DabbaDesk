# DabbaDesk

Tiffin service, without the WhatsApp chaos. Customers skip meals from a personal link; the cook sees the exact live count, route sheets, monthly UPI bills, and a menu-driven shopping list. Works in Hindi and English.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
```

Needs Node 24+ (uses the built-in `node:sqlite`). The database is created and seeded on first request at `data/dabbadesk.db`. Delete that file to re-seed.

| Page | URL |
|---|---|
| Landing | `/` |
| Cook login (PIN **1234**) | `/cook/login` |
| Cook dashboard / routes / customers / bills / menu / settings | `/cook/...` |
| Customer page | `/c/priya-demo`, `/c/rahul-demo`, `/c/anjali-demo` |
| Live demo (split screen) | `/demo` |

## Demo script

1. Log in as the cook, open `/demo`, and press **Reset demo**. Tomorrow's lunch count shows **40**.
2. Tap **Skip tomorrow** on each of the three phones. The count drops 40 → 39 → 38 → 37 live, over Server-Sent Events.

The skip cutoff for tomorrow defaults to **10 PM IST**. If you demo later than that, raise it under Settings.

## Time zone

Everything uses **Asia/Kolkata**, whatever the server or browser time zone (`src/lib/time.ts`):
- Calendar dates are stored as `YYYY-MM-DD` for the IST day, and months as `YYYY-MM`.
- Timestamps are stored as ISO strings with an explicit `+05:30` offset.
- "Today", "tomorrow" and the skip cutoff are all worked out on the IST clock.

## Stack

Next.js 16 (App Router), React 19, Tailwind CSS v4, shadcn/ui (Radix), SQLite via `node:sqlite`, SSE for live updates, `qrcode` for UPI QR codes.

## Deploying

Set `APP_ORIGIN` (for example `https://dabba.example.com`) so WhatsApp messages carry the public link, and `DABBA_SECRET` for the session cookie. The host needs a persistent disk for `data/`.
