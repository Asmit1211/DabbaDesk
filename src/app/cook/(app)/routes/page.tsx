"use client";

import { useCallback, useEffect, useState } from "react";
import { Bike, MapPin, Moon, Phone, Printer, Sun } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLang } from "@/components/lang";
import { cookFetch, useLive } from "@/components/use-live";
import { addDays, formatDate, todayIST } from "@/lib/time";
import type { Route, Stop } from "@/lib/data";
import { cn } from "@/lib/utils";

type Sheet = { date: string; meal: "lunch" | "dinner"; routes: { route: Route; stops: Stop[]; deliver: number }[] };

export default function RoutesPage() {
  const { t, lang } = useLang();
  const today = todayIST();
  const [date, setDate] = useState(today);
  const [meal, setMeal] = useState<"lunch" | "dinner">("lunch");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [routeFilter, setRouteFilter] = useState<number | "all">("all");

  const load = useCallback(async () => {
    setSheet(await cookFetch<Sheet>(`/api/cook/routes?date=${date}&meal=${meal}`));
  }, [date, meal]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on filter change
    load();
  }, [load]);
  useLive(() => load());

  const routes = sheet?.routes.filter((r) => routeFilter === "all" || r.route.id === routeFilter) ?? [];
  const total = routes.reduce((n, r) => n + r.deliver, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("routeSheet")}</h1>
          <p className="text-muted-foreground">
            {formatDate(date, lang, { weekday: "long", month: "long" })} · {t(meal)} ·{" "}
            <span className="font-semibold text-foreground">
              {total} {t("deliver")}
            </span>
          </p>
        </div>
        <Button variant="outline" onClick={() => window.print()} className="no-print">
          <Printer /> {t("print")}
        </Button>
      </div>

      <div className="no-print flex flex-wrap gap-2">
        <Tabs value={date} onValueChange={setDate}>
          <TabsList>
            <TabsTrigger value={today}>{t("today")}</TabsTrigger>
            <TabsTrigger value={addDays(today, 1)}>{t("tomorrow")}</TabsTrigger>
          </TabsList>
        </Tabs>
        <Tabs value={meal} onValueChange={(v) => setMeal(v as "lunch" | "dinner")}>
          <TabsList>
            <TabsTrigger value="lunch">
              <Sun /> {t("lunch")}
            </TabsTrigger>
            <TabsTrigger value="dinner">
              <Moon /> {t("dinner")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Tabs value={String(routeFilter)} onValueChange={(v) => setRouteFilter(v === "all" ? "all" : Number(v))}>
          <TabsList>
            <TabsTrigger value="all">{t("allStops")}</TabsTrigger>
            {sheet?.routes.map((r) => (
              <TabsTrigger key={r.route.id} value={String(r.route.id)}>
                {lang === "hi" ? r.route.name_hi : r.route.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {routes.map(({ route, stops, deliver }) => (
          <Card key={route.id} className="print-break gap-0 overflow-hidden py-0">
            <CardHeader className="border-b py-4" style={{ borderTop: `4px solid ${route.color}` }}>
              <CardTitle className="flex items-center justify-between">
                <span>{lang === "hi" ? route.name_hi : route.name}</span>
                <Badge style={{ background: route.color }} className="text-white">
                  {deliver} {t("deliver")}
                </Badge>
              </CardTitle>
              <CardDescription className="flex items-center gap-1.5">
                <Bike className="size-4" /> {t("rider")}: {route.rider} · {stops.length} {t("stops")}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <ol>
                {stops.map((s, i) => (
                  <li key={s.id} className={cn("flex items-start gap-3 border-b px-4 py-3 last:border-0", s.skipped && "bg-muted/60")}>
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold text-white",
                        s.skipped && "bg-muted-foreground/40!",
                      )}
                      style={{ background: route.color }}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cn("font-semibold", s.skipped && "text-muted-foreground line-through")}>
                        {s.name}
                        {s.skipped && (
                          <Badge variant="outline" className="ml-2 no-underline">
                            {t("skipped")}
                          </Badge>
                        )}
                      </p>
                      <p className="text-sm text-muted-foreground">{s.address}</p>
                      {s.veg_note && !s.skipped && <p className="mt-0.5 text-xs font-medium text-primary">⚠ {s.veg_note}</p>}
                    </div>
                    {!s.skipped && (
                      <div className="no-print flex shrink-0 gap-1">
                        <Button asChild variant="ghost" size="icon" aria-label={t("openMaps")}>
                          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}`} target="_blank" rel="noreferrer">
                            <MapPin />
                          </a>
                        </Button>
                        <Button asChild variant="ghost" size="icon" aria-label={t("call")}>
                          <a href={`tel:+91${s.phone}`}>
                            <Phone />
                          </a>
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
