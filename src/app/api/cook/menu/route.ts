import type { NextRequest } from "next/server";
import { isCook, unauthorized } from "@/lib/auth";
import { countsFor } from "@/lib/data";
import { db, q } from "@/lib/db";
import { publish } from "@/lib/events";
import { DEFAULT_MENU, dishById } from "@/lib/recipes";
import { addDays, nowIST, todayIST } from "@/lib/time";

export const dynamic = "force-dynamic";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function menuFor(date: string) {
  const rows = await q<{ meal: "lunch" | "dinner"; dishes: string[] }[]>(db().from("menu").select("meal, dishes").eq("date", date));
  const saved = Object.fromEntries(rows.map((r) => [r.meal, r.dishes]));
  return { lunch: saved.lunch ?? DEFAULT_MENU.lunch, dinner: saved.dinner ?? DEFAULT_MENU.dinner, planned: { lunch: !!saved.lunch, dinner: !!saved.dinner } };
}

export async function GET(request: NextRequest) {
  if (!(await isCook())) return unauthorized();
  const q = request.nextUrl.searchParams.get("date");
  const date = q && DATE.test(q) ? q : addDays(todayIST(), 1);
  const [counts, menu] = await Promise.all([countsFor(date), menuFor(date)]);
  return Response.json({ date, counts, menu });
}

/** Body: { date, meal, dishes: string[] } */
export async function PUT(request: Request) {
  if (!(await isCook())) return unauthorized();
  const { date, meal, dishes } = (await request.json().catch(() => ({}))) as { date?: string; meal?: string; dishes?: string[] };
  if (!date || !DATE.test(date) || (meal !== "lunch" && meal !== "dinner") || !Array.isArray(dishes)) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const clean = dishes.filter((d) => dishById.has(d));
  await q(db().from("menu").upsert({ date, meal, dishes: clean }, { onConflict: "date,meal" }));
  await publish({ kind: "menu", date, meal, at: nowIST() });
  return Response.json({ ok: true, menu: await menuFor(date) });
}
