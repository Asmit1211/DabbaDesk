import { getCustomerByToken } from "@/lib/data";
import { customerView } from "@/lib/views";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const c = await getCustomerByToken(token);
  if (!c || !c.active) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json(await customerView(c));
}
