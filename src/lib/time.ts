/**
 * All dates in DabbaDesk are Asia/Kolkata (IST, UTC+05:30) — regardless of
 * the server's or the browser's own timezone.
 *
 *  - Calendar dates are stored as "YYYY-MM-DD" strings for the IST day.
 *  - Months are "YYYY-MM".
 *  - Timestamps are stored as ISO strings with an explicit +05:30 offset,
 *    e.g. "2026-12-08T18:31:05+05:30".
 *
 * Calendar math on "YYYY-MM-DD" strings is done in UTC on purpose: a date
 * string has no timezone, so treating it as UTC midnight keeps day arithmetic
 * exact (no DST drift — and IST has no DST anyway).
 */

export const TZ = "Asia/Kolkata";

type Parts = { year: string; month: string; day: string; hour: string; minute: string; second: string };

function istParts(at: Date = new Date()): Parts {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const out: Record<string, string> = {};
  for (const p of fmt.formatToParts(at)) out[p.type] = p.value;
  return out as unknown as Parts;
}

/** Today's date in IST, "YYYY-MM-DD". */
export function todayIST(at: Date = new Date()): string {
  const p = istParts(at);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Current IST timestamp, "YYYY-MM-DDTHH:mm:ss+05:30". */
export function nowIST(at: Date = new Date()): string {
  const p = istParts(at);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}+05:30`;
}

/** Current hour and minute on the IST clock. */
export function istClock(at: Date = new Date()): { hour: number; minute: number } {
  const p = istParts(at);
  return { hour: Number(p.hour), minute: Number(p.minute) };
}

function toUTC(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, n: number): string {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUTC(d);
}

export function tomorrowIST(): string {
  return addDays(todayIST(), 1);
}

/** Inclusive list of dates between from and to. */
export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function currentMonthIST(): string {
  return monthOf(todayIST());
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export function monthBounds(month: string): { first: string; last: string } {
  const first = `${month}-01`;
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  return { first, last };
}

/** 0 = Sunday … 6 = Saturday, for an IST calendar date. */
export function weekday(date: string): number {
  return toUTC(date).getUTCDay();
}

const LOCALE = { en: "en-IN", hi: "hi-IN" } as const;

/** "Wed, 9 Dec" / "बुध, 9 दिस॰" */
export function formatDate(date: string, lang: "en" | "hi" = "en", opts?: Intl.DateTimeFormatOptions): string {
  return toUTC(date).toLocaleDateString(LOCALE[lang], {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...opts,
  });
}

export function formatMonth(month: string, lang: "en" | "hi" = "en"): string {
  return toUTC(`${month}-01`).toLocaleDateString(LOCALE[lang], { timeZone: "UTC", month: "long", year: "numeric" });
}

/** Format a stored +05:30 timestamp as IST clock time, e.g. "6:31 pm". */
export function formatTime(ts: string, lang: "en" | "hi" = "en"): string {
  return new Date(ts).toLocaleTimeString(LOCALE[lang], { timeZone: TZ, hour: "numeric", minute: "2-digit" });
}
