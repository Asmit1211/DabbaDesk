import "server-only";
import { EventEmitter } from "node:events";

/** Something changed that live dashboards should re-fetch. */
export type LiveEvent = {
  kind: "skip" | "unskip" | "customer" | "payment" | "settings" | "reset" | "menu";
  customerName?: string;
  date?: string;
  meal?: string;
  at: string; // IST timestamp
};

declare global {
  var __dabbaBus: EventEmitter | undefined;
}

export function bus(): EventEmitter {
  if (!globalThis.__dabbaBus) {
    globalThis.__dabbaBus = new EventEmitter();
    globalThis.__dabbaBus.setMaxListeners(200);
  }
  return globalThis.__dabbaBus;
}

export function publish(e: LiveEvent) {
  bus().emit("change", e);
}
