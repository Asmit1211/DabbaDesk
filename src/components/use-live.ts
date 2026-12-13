"use client";

import { useEffect, useRef, useState } from "react";

export type LiveEvent = {
  kind: "skip" | "unskip" | "customer" | "payment" | "settings" | "reset" | "menu";
  customerName?: string;
  date?: string;
  meal?: "lunch" | "dinner";
  at: string;
};

/** Subscribe to the server's SSE stream. Calls `onEvent` for each change; reconnects on its own. */
export function useLive(onEvent: (e: LiveEvent) => void): boolean {
  const [connected, setConnected] = useState(false);
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  });

  useEffect(() => {
    const es = new EventSource("/api/stream");
    es.addEventListener("hello", () => setConnected(true));
    es.addEventListener("change", (m) => handler.current(JSON.parse((m as MessageEvent).data)));
    es.onerror = () => setConnected(false);
    es.onopen = () => setConnected(true);
    return () => es.close();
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
