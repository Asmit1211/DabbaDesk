import type { NextRequest } from "next/server";
import { isCook, unauthorized } from "@/lib/auth";
import { countsFor } from "@/lib/data";
import { db } from "@/lib/db";
import { publish } from "@/lib/events";
import { DEFAULT_MENU, dishById } from "@/lib/recipes";
import { addDays, nowIST, todayIST } from "@/lib/time";

export const dynamic = "force-dynamic";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function menuFor(date: string) {
  const rows = db().prepare("SELECT meal, dishes FROM menu WHERE date = ?").all(date) as { meal: "lunch" | "dinner"; dishes: string }[];
  const saved = Object.fromEntries(rows.map((r) => [r.meal, JSON.parse(r.dishes) as string[]]));
  return { lunch: saved.lunch ?? DEFAULT_MENU.lunch, dinner: saved.dinner ?? DEFAULT_MENU.dinner, planned: { lunch: !!saved.lunch, dinner: !!saved.dinner } };
}

export async function GET(request: NextRequest) {
  if (!(await isCook())) return unauthorized();
  const q = request.nextUrl.searchParams.get("date");
  const date = q && DATE.test(q) ? q : addDays(todayIST(), 1);
  return Response.json({ date, counts: countsFor(date), menu: menuFor(date) });
}

/** Body: { date, meal, dishes: string[] } */
export async function PUT(request: Request) {
  if (!(await isCook())) return unauthorized();
  const { date, meal, dishes } = (await request.json().catch(() => ({}))) as { date?: string; meal?: string; dishes?: string[] };
  if (!date || !DATE.test(date) || (meal !== "lunch" && meal !== "dinner") || !Array.isArray(dishes)) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const clean = dishes.filter((d) => dishById.has(d));
  db().prepare("INSERT OR REPLACE INTO menu (date, meal, dishes) VALUES (?, ?, ?)").run(date, meal, JSON.stringify(clean));
  publish({ kind: "menu", date, meal, at: nowIST() });
  return Response.json({ ok: true, menu: menuFor(date) });
}
