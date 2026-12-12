import { endSession, startSession } from "@/lib/auth";
import { checkPin } from "@/lib/data";

export async function POST(request: Request) {
  const { pin } = (await request.json().catch(() => ({}))) as { pin?: string };
  if (!pin || !checkPin(String(pin))) return Response.json({ ok: false }, { status: 401 });
  await startSession();
  return Response.json({ ok: true });
}

export async function DELETE() {
  await endSession();
  return Response.json({ ok: true });
}
