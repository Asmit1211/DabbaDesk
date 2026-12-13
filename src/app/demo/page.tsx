import { redirect } from "next/navigation";
import { isCook } from "@/lib/auth";
import { DEMO_TOKENS } from "@/lib/db";
import { dashboardView } from "@/lib/views";
import { DemoStage } from "./stage";

export const dynamic = "force-dynamic";

export default async function DemoPage() {
  if (!(await isCook())) redirect("/cook/login?next=/demo");
  return <DemoStage initial={await dashboardView()} tokens={DEMO_TOKENS} />;
}
