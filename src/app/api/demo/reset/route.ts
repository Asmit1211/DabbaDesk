import { isCook, unauthorized } from "@/lib/auth";
import { db, DEMO_TOKENS } from "@/lib/db";
import { publish } from "@/lib/events";
import { addDays, nowIST, todayIST } from "@/lib/time";

/** Bring the demo back to "40 lunches tomorrow": undo the demo customers' skips for tomorrow. */
export async function POST() {
  if (!(await isCook())) return unauthorized();
  const tomorrow = addDays(todayIST(), 1);
  const placeholders = DEMO_TOKENS.map(() => "?").join(",");
  db()
    .prepare(`DELETE FROM skips WHERE date = ? AND customer_id IN (SELECT id FROM customers WHERE token IN (${placeholders}))`)
    .run(tomorrow, ...DEMO_TOKENS);
  publish({ kind: "reset", at: nowIST() });
  return Response.json({ ok: true });
}
