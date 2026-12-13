import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCustomerByToken, getCook } from "@/lib/data";
import { customerView } from "@/lib/views";
import { CustomerApp } from "./customer-app";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: `${(await getCook()).business_name} · DabbaDesk` };
}

export default async function CustomerPage({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const c = await getCustomerByToken(token);
  if (!c || !c.active) notFound();
  return <CustomerApp initial={await customerView(c)} />;
}
