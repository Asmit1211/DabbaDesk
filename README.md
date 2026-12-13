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

DabbaDesk runs as **one long-lived Node 24 process** with a **persistent disk**: SQLite lives on that disk, and live updates go over an in-process event bus. Serverless hosts (Vercel, Netlify functions) and multiple replicas will not work. Use a VM, Docker host, Fly.io, Railway or Render with a volume, and run a single instance.

| Variable | Required | Purpose |
|---|---|---|
| `DABBA_SECRET` | yes | Signs the cook's session cookie. 16+ random chars. Without it, cook login returns 500 in production. |
| `APP_ORIGIN` | recommended | Public URL (e.g. `https://dabba.example.com`) for links in WhatsApp bills. |
| `DABBA_DATA_DIR` | recommended | Folder for `dabbadesk.db` on the persistent disk. Defaults to `./data` (`/data` in Docker). |
| `DABBA_COOK_PIN` | optional | 4-digit cook PIN used only when the database is first created. Defaults to `1234`. |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

**Plain Node:** `npm ci && npm run build && npm start` (listens on `PORT`, default 3000). Put it behind HTTPS: the session cookie is `Secure` in production.

**Docker:**

```bash
docker build -t dabbadesk .
docker run -d -p 3000:3000 -v dabbadesk-data:/data \
  -e DABBA_SECRET=... -e APP_ORIGIN=https://dabba.example.com dabbadesk
```

`GET /api/health` returns 200 when the database answers. A first start seeds demo data; change the PIN, prices and UPI ID under Settings, and remove the demo customers before real use.

Production hardening already in place: wrong PINs are throttled (5 per 15 minutes per IP), security headers are set, and the reverse proxy must pass `X-Forwarded-For` for the throttle to see real client IPs. If the proxy buffers responses, disable buffering for `/api/stream` (SSE).
