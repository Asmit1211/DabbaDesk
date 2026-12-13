import type { NextRequest } from "next/server";
import { isCook, unauthorized } from "@/lib/auth";
import { routeSheet, type Meal } from "@/lib/data";
import { todayIST } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await isCook())) return unauthorized();
  const date = request.nextUrl.searchParams.get("date") ?? todayIST();
  const meal = (request.nextUrl.searchParams.get("meal") === "dinner" ? "dinner" : "lunch") as Meal;
  return Response.json({ date, meal, routes: await routeSheet(date, meal) });
}
