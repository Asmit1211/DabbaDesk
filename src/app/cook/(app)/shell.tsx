"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChefHat, LayoutDashboard, LogOut, MonitorPlay, Route as RouteIcon, Settings, Users, UtensilsCrossed, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LangProvider, LangToggle, useLang } from "@/components/lang";
import type { DictKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const NAV: { href: string; key: DictKey; icon: typeof Users }[] = [
  { href: "/cook", key: "dashboard", icon: LayoutDashboard },
  { href: "/cook/routes", key: "routes", icon: RouteIcon },
  { href: "/cook/customers", key: "customers", icon: Users },
  { href: "/cook/bills", key: "bills", icon: Wallet },
  { href: "/cook/menu", key: "menu", icon: ChefHat },
  { href: "/cook/settings", key: "settings", icon: Settings },
];

export function CookShell({ business, children }: { business: string; children: React.ReactNode }) {
  return (
    <LangProvider storageKey="dd_cook_lang">
      <Shell business={business}>{children}</Shell>
    </LangProvider>
  );
}

function Shell({ business, children }: { business: string; children: React.ReactNode }) {
  const { t } = useLang();
  const path = usePathname();
  const router = useRouter();
  const active = (href: string) => (href === "/cook" ? path === "/cook" : path.startsWith(href));

  async function logout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.replace("/cook/login");
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="no-print sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <Link href="/cook" className="flex items-center gap-2">
            <div className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <UtensilsCrossed className="size-4" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold">{t("appName")}</p>
              <p className="max-w-40 truncate text-xs text-muted-foreground">{business}</p>
            </div>
          </Link>
          <nav className="ml-4 hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition hover:bg-accent hover:text-foreground",
                  active(n.href) && "bg-accent text-foreground",
                )}
              >
                <n.icon className="size-4" />
                {t(n.key)}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/demo">
                <MonitorPlay /> {t("demo")}
              </Link>
            </Button>
            <LangToggle />
            <Button variant="ghost" size="icon" onClick={logout} aria-label={t("logout")}>
              <LogOut />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 md:pb-10">{children}</main>

      {/* Bottom tab bar on phones */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t bg-background/95 backdrop-blur md:hidden">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground", active(n.href) && "text-primary")}
          >
            <n.icon className="size-5" />
            {t(n.key)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
