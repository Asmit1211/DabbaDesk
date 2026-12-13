import { getCustomerByToken, updateCustomer } from "@/lib/data";

export async function POST(request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const c = await getCustomerByToken(token);
  if (!c) return Response.json({ error: "not_found" }, { status: 404 });
  const { lang } = (await request.json().catch(() => ({}))) as { lang?: string };
  if (lang !== "en" && lang !== "hi") return Response.json({ error: "bad_lang" }, { status: 400 });
  await updateCustomer(c.id, { lang });
  return Response.json({ ok: true });
}
