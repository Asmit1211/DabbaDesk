"use client";

import { useRef } from "react";
import type { LiveEvent } from "./use-live";

export type Grouped = { key: string; kind: "skip" | "unskip"; name: string; date: string; meals: ("lunch" | "dinner")[]; at: string; fresh: boolean };

/**
 * One tap on "Skip tomorrow" skips lunch AND dinner — two events.
 * This merges events for the same person/day/kind that arrive within 4s into one entry.
 */
export function useSkipGrouper() {
  const last = useRef<Map<string, Grouped & { t: number }>>(new Map());
  return (e: LiveEvent): Grouped | null => {
    if ((e.kind !== "skip" && e.kind !== "unskip") || !e.customerName || !e.date || !e.meal) return null;
    const key = `${e.kind}|${e.customerName}|${e.date}`;
    const now = Date.now();
    const prev = last.current.get(key);
    if (prev && now - prev.t < 4000) {
      if (!prev.meals.includes(e.meal)) prev.meals.push(e.meal);
      prev.t = now;
      return { ...prev, fresh: false };
    }
    const g = { key: `${key}|${now}`, kind: e.kind, name: e.customerName, date: e.date, meals: [e.meal], at: e.at, t: now, fresh: true };
    last.current.set(key, g);
    return { ...g };
  };
}
