import { isCook, unauthorized } from "@/lib/auth";
import { getCustomer, updateCustomer } from "@/lib/data";

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isCook())) return unauthorized();
  const id = Number((await ctx.params).id);
  if (!getCustomer(id)) return Response.json({ error: "not_found" }, { status: 404 });
  const patch = await request.json().catch(() => ({}));
  updateCustomer(id, patch);
  return Response.json({ customer: getCustomer(id) });
}
