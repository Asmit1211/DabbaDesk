import { dashboardView } from "@/lib/views";
import { Dashboard } from "./dashboard";

export const dynamic = "force-dynamic";

export default async function CookHome() {
  return <Dashboard initial={await dashboardView()} />;
}
