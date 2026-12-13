"use client";

import { useEffect, useRef, useState } from "react";
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";

export type LiveEvent = {
  kind: "skip" | "unskip" | "customer" | "payment" | "settings" | "reset" | "menu";
  customerName?: string;
  date?: string;
  meal?: "lunch" | "dinner";
  at: string;
};

/** One Supabase client per browser tab, shared by every page that listens. */
let shared: SupabaseClient | undefined;
function browserClient(url: string, key: string): SupabaseClient {
  shared ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return shared;
}

/**
 * Subscribe to the cook's Supabase Realtime channel. Calls `onEvent` for each change;
 * supabase-js reconnects on its own. The channel name comes from /api/live (cook-only).
 */
export function useLive(onEvent: (e: LiveEvent) => void): boolean {
  const [connected, setConnected] = useState(false);
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  });

  useEffect(() => {
    let client: SupabaseClient | undefined;
    let channel: RealtimeChannel | undefined;
    let cancelled = false;
    cookFetch<{ url: string; key: string; topic: string }>("/api/live")
      .then(({ url, key, topic }) => {
        if (cancelled) return;
        client = browserClient(url, key);
        channel = client
          .channel(topic)
          .on("broadcast", { event: "change" }, ({ payload }) => {
            for (const e of (payload as { events?: LiveEvent[] }).events ?? []) handler.current(e);
          })
          .subscribe((status) => setConnected(status === "SUBSCRIBED"));
      })
      .catch(() => setConnected(false));
    return () => {
      cancelled = true;
      // Remove (not just unsubscribe) so the next page gets a fresh channel for the same topic.
      if (client && channel) client.removeChannel(channel);
    };
  }, []);

  return connected;
}

/** Fetch JSON with the cook's cookie; redirects to login on 401. */
export async function cookFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json", ...init?.headers } });
  if (res.status === 401) {
    // Full reload on purpose: the session is gone, so drop all client state with it.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/cook/login";
    throw new Error("unauthorized");
  }
  if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? res.statusText);
  return res.json() as Promise<T>;
}
