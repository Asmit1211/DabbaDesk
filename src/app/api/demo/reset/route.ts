import { isCook, unauthorized } from "@/lib/auth";
import { db, DEMO_TOKENS, q } from "@/lib/db";
import { publish } from "@/lib/events";
import { addDays, nowIST, todayIST } from "@/lib/time";

/** Bring the demo back to "40 lunches tomorrow": undo the demo customers' skips for tomorrow. */
export async function POST() {
  if (!(await isCook())) return unauthorized();
  const tomorrow = addDays(todayIST(), 1);
  const demo = await q<{ id: number }[]>(db().from("customers").select("id").in("token", DEMO_TOKENS));
  if (demo.length) {
    await q(db().from("skips").delete().eq("date", tomorrow).in("customer_id", demo.map((c) => c.id)));
  }
  await publish({ kind: "reset", at: nowIST() });
  return Response.json({ ok: true });
}
