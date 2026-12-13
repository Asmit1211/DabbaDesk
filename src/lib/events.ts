import "server-only";
import { createHmac } from "node:crypto";
import { db } from "./db";
import { sessionSecret } from "./auth";

/** Something changed that live dashboards should re-fetch. */
export type LiveEvent = {
  kind: "skip" | "unskip" | "customer" | "payment" | "settings" | "reset" | "menu";
  customerName?: string;
  date?: string;
  meal?: string;
  at: string; // IST timestamp
};

/**
 * Realtime channel for the cook's dashboards. It is a public Supabase broadcast
 * channel, so its name is the secret: an HMAC of DABBA_SECRET, handed out only
 * to logged-in cooks by /api/live. Rotating DABBA_SECRET rotates the channel.
 */
export function liveTopic(): string {
  return `dabba-live-${createHmac("sha256", sessionSecret()).update("live").digest("hex").slice(0, 32)}`;
}

/**
 * Push events to open dashboards. Awaited so serverless functions don't freeze
 * before the message leaves; failures are logged, never thrown (the data change
 * already happened, and dashboards also refresh on reconnect).
 */
export async function publish(...events: LiveEvent[]) {
  if (!events.length) return;
  // Never subscribed: httpSend goes over Realtime's REST endpoint, no websocket is opened.
  // channel() returns the same instance per topic, so this does not accumulate.
  try {
    await db().channel(liveTopic()).httpSend("change", { events });
  } catch (err) {
    console.error("Realtime publish failed:", err);
  }
}
