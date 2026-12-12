import { isCook, unauthorized } from "@/lib/auth";
import { appOrigin, createCustomer, getRoutes, listCustomers, type CustomerInput } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await isCook())) return unauthorized();
  return Response.json({ customers: listCustomers(true), routes: getRoutes(), origin: appOrigin(request) });
}

export async function POST(request: Request) {
  if (!(await isCook())) return unauthorized();
  const body = (await request.json().catch(() => null)) as CustomerInput | null;
  if (!body?.name?.trim() || !body.phone || !body.address?.trim() || !body.route_id) {
    return Response.json({ error: "missing_fields" }, { status: 400 });
  }
  if (!body.lunch && !body.dinner) return Response.json({ error: "no_meal" }, { status: 400 });
  return Response.json({ customer: createCustomer(body) });
}
