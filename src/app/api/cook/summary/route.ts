import { isCook, unauthorized } from "@/lib/auth";
import { dashboardView } from "@/lib/views";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isCook())) return unauthorized();
  return Response.json(await dashboardView());
}
