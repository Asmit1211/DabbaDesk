import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cookRow, db, q } from "./db";

const COOKIE = "dd_cook";
const DEV_SECRET = "dabbadesk-dev-secret-change-me";
const isProd = process.env.NODE_ENV === "production";

/** Session signing key. Production refuses to run with the dev default (checked per request, not at build time). */
export function sessionSecret(): string {
  const s = process.env.DABBA_SECRET;
  if (s && s.length >= 16) return s;
  if (isProd) throw new Error("DABBA_SECRET must be set to a random string of at least 16 characters in production.");
  return DEV_SECRET;
}

async function sessionValue(): Promise<string> {
  const { pin } = await cookRow();
  return createHmac("sha256", sessionSecret()).update(`cook:${pin}`).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** True when the request carries a valid cook session. Changing the PIN logs everyone out. */
export async function isCook(): Promise<boolean> {
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value;
  return !!value && safeEqual(value, await sessionValue());
}

export async function startSession() {
  const jar = await cookies();
  jar.set(COOKIE, await sessionValue(), { httpOnly: true, secure: isProd, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export const unauthorized = () => Response.json({ error: "unauthorized" }, { status: 401 });

// ------------------------------------------------------------------ login throttle

/**
 * The cook PIN is only 4 digits, so wrong guesses are throttled per client IP:
 * 5 failures in 15 minutes locks that IP out for the rest of the window.
 * Stored in Postgres (login_attempts) so it holds across serverless instances.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

/** Seconds until this IP may try again, or 0 if it is allowed now. */
export async function loginBlockedFor(ip: string): Promise<number> {
  const f = await q<{ count: number; first_at: string } | null>(
    db().from("login_attempts").select("count, first_at").eq("ip", ip).maybeSingle(),
  );
  if (!f) return 0;
  const age = Date.now() - new Date(f.first_at).getTime();
  if (age > WINDOW_MS) return 0;
  return f.count >= MAX_FAILURES ? Math.ceil((WINDOW_MS - age) / 1000) : 0;
}

export async function recordLoginFailure(ip: string) {
  await q(db().rpc("record_login_failure", { p_ip: ip }));
}

export async function clearLoginFailures(ip: string) {
  await q(db().from("login_attempts").delete().eq("ip", ip));
}
