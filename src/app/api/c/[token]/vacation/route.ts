import { getCustomerByToken, skipRange } from "@/lib/data";
import { customerView } from "@/lib/views";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const c = await getCustomerByToken(token);
  if (!c || !c.active) return Response.json({ error: "not_found" }, { status: 404 });
  const { from, to } = (await request.json().catch(() => ({}))) as { from?: string; to?: string };
  if (!from || !to || !DATE.test(from) || !DATE.test(to) || to < from) return Response.json({ error: "bad_range" }, { status: 400 });
  const skipped = await skipRange(c, from, to);
  return Response.json({ ok: true, skipped, view: await customerView(c) });
}
