import "server-only";
import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";

const COOKIE = "dd_cook";
const SECRET = process.env.DABBA_SECRET ?? "dabbadesk-dev-secret-change-me";

function sessionValue(): string {
  const { pin } = db().prepare("SELECT pin FROM cook WHERE id = 1").get() as { pin: string };
  return createHmac("sha256", SECRET).update(`cook:${pin}`).digest("base64url");
}

/** True when the request carries a valid cook session. Changing the PIN logs everyone out. */
export async function isCook(): Promise<boolean> {
  const jar = await cookies();
  return jar.get(COOKIE)?.value === sessionValue();
}

export async function startSession() {
  const jar = await cookies();
  jar.set(COOKIE, sessionValue(), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export const unauthorized = () => Response.json({ error: "unauthorized" }, { status: 401 });
