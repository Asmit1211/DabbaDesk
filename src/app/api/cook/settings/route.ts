import { isCook, startSession, unauthorized } from "@/lib/auth";
import { getCook, updateCook } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isCook())) return unauthorized();
  return Response.json({ cook: await getCook() });
}

export async function PATCH(request: Request) {
  if (!(await isCook())) return unauthorized();
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const num = (v: unknown, min: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : undefined;
  };
  const pin = typeof b.pin === "string" && /^\d{4}$/.test(b.pin) ? b.pin : undefined;
  await updateCook({
    name: typeof b.name === "string" && b.name.trim() ? b.name.trim() : undefined,
    business_name: typeof b.business_name === "string" && b.business_name.trim() ? b.business_name.trim() : undefined,
    phone: typeof b.phone === "string" ? b.phone.replace(/\D/g, "").slice(-10) || undefined : undefined,
    upi_id: typeof b.upi_id === "string" && /^[\w.\-]+@[\w]+$/.test(b.upi_id.trim()) ? b.upi_id.trim() : undefined,
    price_lunch: num(b.price_lunch, 1, 10000),
    price_dinner: num(b.price_dinner, 1, 10000),
    cutoff_hour: num(b.cutoff_hour, 0, 24),
    pin,
  });
  // A new PIN changes the session value: re-issue this device's cookie so the cook stays logged in.
  if (pin) await startSession();
  return Response.json({ cook: await getCook() });
}
