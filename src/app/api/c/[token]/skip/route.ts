import { getCustomerByToken, setSkips, type Meal } from "@/lib/data";
import { customerView } from "@/lib/views";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Body: { date: "YYYY-MM-DD" (IST), meal: "lunch" | "dinner" | "both", skip: boolean } */
export async function POST(request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const c = await getCustomerByToken(token);
  if (!c || !c.active) return Response.json({ error: "not_found" }, { status: 404 });

  const body = (await request.json().catch(() => ({}))) as { date?: string; meal?: string; skip?: boolean };
  if (!body.date || !DATE.test(body.date)) return Response.json({ error: "bad_date" }, { status: 400 });
  const meals: Meal[] =
    body.meal === "both" ? (["lunch", "dinner"] as Meal[]).filter((m) => c[m]) : body.meal === "dinner" ? ["dinner"] : ["lunch"];

  const r = await setSkips(c, body.date, meals, body.skip !== false);
  if (!r.ok) return Response.json({ error: r.error, view: await customerView(c) }, { status: 409 });
  return Response.json({ ok: true, view: await customerView(c) });
}
