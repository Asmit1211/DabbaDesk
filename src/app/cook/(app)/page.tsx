import { dashboardView } from "@/lib/views";
import { Dashboard } from "./dashboard";

export const dynamic = "force-dynamic";

export default function CookHome() {
  return <Dashboard initial={dashboardView()} />;
}
