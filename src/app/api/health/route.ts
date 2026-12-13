import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Liveness + readiness for the host's health check: confirms the SQLite file opens and answers. */
export async function GET() {
  try {
    db().prepare("SELECT 1").get();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
