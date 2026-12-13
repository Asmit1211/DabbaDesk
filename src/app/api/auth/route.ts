import { clearLoginFailures, clientIp, endSession, loginBlockedFor, recordLoginFailure, startSession } from "@/lib/auth";
import { checkPin } from "@/lib/data";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const wait = await loginBlockedFor(ip);
  if (wait > 0) {
    return Response.json({ ok: false, error: "too_many_attempts" }, { status: 429, headers: { "Retry-After": String(wait) } });
  }
  const { pin } = (await request.json().catch(() => ({}))) as { pin?: string };
  if (!pin || !(await checkPin(String(pin)))) {
    await recordLoginFailure(ip);
    return Response.json({ ok: false }, { status: 401 });
  }
  await clearLoginFailures(ip);
  await startSession();
  return Response.json({ ok: true });
}

export async function DELETE() {
  await endSession();
  return Response.json({ ok: true });
}
