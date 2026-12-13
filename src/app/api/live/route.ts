import { isCook, unauthorized } from "@/lib/auth";
import { supabasePublicKey, supabaseUrl } from "@/lib/db";
import { liveTopic } from "@/lib/events";

export const dynamic = "force-dynamic";

/** Realtime connection details for a logged-in cook's dashboard. The topic name is the access secret. */
export async function GET() {
  if (!(await isCook())) return unauthorized();
  return Response.json({ url: supabaseUrl(), key: supabasePublicKey(), topic: liveTopic() });
}
