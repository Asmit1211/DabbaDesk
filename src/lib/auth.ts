import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";

const COOKIE = "dd_cook";
const DEV_SECRET = "dabbadesk-dev-secret-change-me";
const isProd = process.env.NODE_ENV === "production";

/** Session signing key. Production refuses to run with the dev default (checked per request, not at build time). */
function secret(): string {
  const s = process.env.DABBA_SECRET;
  if (s && s.length >= 16) return s;
  if (isProd) throw new Error("DABBA_SECRET must be set to a random string of at least 16 characters in production.");
  return DEV_SECRET;
}

function sessionValue(): string {
  const { pin } = db().prepare("SELECT pin FROM cook WHERE id = 1").get() as { pin: string };
  return createHmac("sha256", secret()).update(`cook:${pin}`).digest("base64url");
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
  return !!value && safeEqual(value, sessionValue());
}

export async function startSession() {
  const jar = await cookies();
  jar.set(COOKIE, sessionValue(), { httpOnly: true, secure: isProd, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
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
 * In-memory, which matches the single-instance deployment (SQLite + in-process SSE).
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

declare global {
  var __dabbaLoginFails: Map<string, { count: number; first: number }> | undefined;
}

function failures() {
  return (globalThis.__dabbaLoginFails ??= new Map());
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

/** Seconds until this IP may try again, or 0 if it is allowed now. */
export function loginBlockedFor(ip: string): number {
  const f = failures().get(ip);
  if (!f) return 0;
  const age = Date.now() - f.first;
  if (age > WINDOW_MS) {
    failures().delete(ip);
    return 0;
  }
  return f.count >= MAX_FAILURES ? Math.ceil((WINDOW_MS - age) / 1000) : 0;
}

export function recordLoginFailure(ip: string) {
  const map = failures();
  const f = map.get(ip);
  if (!f || Date.now() - f.first > WINDOW_MS) map.set(ip, { count: 1, first: Date.now() });
  else f.count += 1;
  if (map.size > 10_000) map.clear(); // bound memory under a spray of spoofed IPs
}

export function clearLoginFailures(ip: string) {
  failures().delete(ip);
}
