import { isCook, unauthorized } from "@/lib/auth";
import { getCustomer, getRoutes, updateCustomer, type CustomerInput } from "@/lib/data";

type Patch = Partial<CustomerInput & { active: boolean; stop_order: number }>;

/** Keep only well-typed fields from the request body. */
async function clean(b: Record<string, unknown>): Promise<Patch | null> {
  const p: Patch = {};
  const str = (k: "name" | "phone" | "address" | "veg_note", max: number) => {
    if (b[k] === undefined) return true;
    if (typeof b[k] !== "string" || (b[k] as string).length > max) return false;
    if (k !== "veg_note" && !(b[k] as string).trim()) return false;
    p[k] = b[k] as string;
    return true;
  };
  if (!str("name", 100) || !str("phone", 20) || !str("address", 300) || !str("veg_note", 200)) return null;
  for (const k of ["lunch", "dinner", "active"] as const) {
    if (b[k] === undefined) continue;
    if (typeof b[k] !== "boolean") return null;
    p[k] = b[k] as boolean;
  }
  if (b.route_id !== undefined) {
    if (!(await getRoutes()).some((r) => r.id === b.route_id)) return null;
    p.route_id = b.route_id as number;
  }
  if (b.stop_order !== undefined) {
    if (!Number.isInteger(b.stop_order) || (b.stop_order as number) < 0) return null;
    p.stop_order = b.stop_order as number;
  }
  if (b.lang !== undefined) {
    if (b.lang !== "en" && b.lang !== "hi") return null;
    p.lang = b.lang;
  }
  if (b.start_date !== undefined) {
    if (typeof b.start_date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.start_date)) return null;
    p.start_date = b.start_date;
  }
  return p;
}

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isCook())) return unauthorized();
  const id = Number((await ctx.params).id);
  if (!(await getCustomer(id))) return Response.json({ error: "not_found" }, { status: 404 });
  const body = await request.json().catch(() => null);
  const patch = body && typeof body === "object" ? await clean(body as Record<string, unknown>) : null;
  if (!patch) return Response.json({ error: "bad_request" }, { status: 400 });
  await updateCustomer(id, patch);
  return Response.json({ customer: await getCustomer(id) });
}
