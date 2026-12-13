import { redirect } from "next/navigation";
import { isCook } from "@/lib/auth";
import { getCook } from "@/lib/data";
import { CookShell } from "./shell";

export const dynamic = "force-dynamic";

export default async function CookLayout({ children }: LayoutProps<"/cook">) {
  if (!(await isCook())) redirect("/cook/login");
  const cook = await getCook();
  return <CookShell business={cook.business_name}>{children}</CookShell>;
}
