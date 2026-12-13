import { db, q } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Each requirement and the env var names that satisfy it. Only names are reported, never values. */
const REQUIRED: [string, string[]][] = [
  ["NEXT_PUBLIC_SUPABASE_URL", ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL"]],
  ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_ANON_KEY"]],
  ["SUPABASE_SECRET_KEY", ["SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"]],
];

/**
 * Liveness + readiness for the host: confirms config is present and the database answers.
 * On failure it says which variable is missing or what the database said, to make deploy issues obvious.
 */
export async function GET() {
  const missing = REQUIRED.filter(([, names]) => !names.some((n) => process.env[n])).map(([label]) => label);
  if (!process.env.DABBA_SECRET || process.env.DABBA_SECRET.length < 16) missing.push("DABBA_SECRET (16+ chars)");
  if (missing.length) return Response.json({ ok: false, missing }, { status: 503 });

  try {
    await q(db().from("cook").select("id").limit(1));
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Health check failed:", err);
    // Supabase messages here are like "Invalid API key" or "Could not find the table": no secrets.
    return Response.json({ ok: false, database: err instanceof Error ? err.message : "unreachable" }, { status: 503 });
  }
}
