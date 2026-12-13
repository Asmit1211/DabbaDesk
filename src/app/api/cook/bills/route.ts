import type { NextRequest } from "next/server";
import { isCook, unauthorized } from "@/lib/auth";
import { appOrigin, billsFor, setPaid } from "@/lib/data";
import { currentMonthIST } from "@/lib/time";

export const dynamic = "force-dynamic";

const MONTH = /^\d{4}-\d{2}$/;

export async function GET(request: NextRequest) {
  if (!(await isCook())) return unauthorized();
  const q = request.nextUrl.searchParams.get("month");
  const month = q && MONTH.test(q) ? q : currentMonthIST();
  return Response.json({ month, bills: await billsFor(month, appOrigin(request)) });
}

/** Body: { customerId, month: "YYYY-MM", paid: boolean } */
export async function POST(request: Request) {
  if (!(await isCook())) return unauthorized();
  const { customerId, month, paid } = (await request.json().catch(() => ({}))) as { customerId?: number; month?: string; paid?: boolean };
  if (!customerId || !month || !MONTH.test(month)) return Response.json({ error: "bad_request" }, { status: 400 });
  await setPaid(customerId, month, paid !== false);
  return Response.json({ ok: true });
}
