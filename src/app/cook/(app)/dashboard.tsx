"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, CalendarOff, Moon, RotateCcw, Sun } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AnimatedCount, LiveDot } from "@/components/count";
import { useLang } from "@/components/lang";
import { cookFetch, useLive, type LiveEvent } from "@/components/use-live";
import { useSkipGrouper } from "@/components/skip-feed";
import { formatDate, formatTime } from "@/lib/time";
import type { DayCounts } from "@/lib/data";
import type { DashboardView } from "@/lib/views";
import { cn } from "@/lib/utils";

export function Dashboard({ initial }: { initial: DashboardView }) {
  const { t, lang } = useLang();
  const [data, setData] = useState(initial);
  const group = useSkipGrouper();

  const refresh = useCallback(async () => setData(await cookFetch<DashboardView>("/api/cook/summary")), []);

  const connected = useLive((e: LiveEvent) => {
    refresh();
    const g = group(e);
    if (g) {
      const meal = g.meals.map((m) => t(m)).join(" + ");
      const when = g.date === data.tomorrow.date ? t("tomorrow") : g.date === data.today.date ? t("today") : formatDate(g.date, lang);
      // Same toast id → lunch and dinner from one tap update a single toast.
      if (g.kind === "skip") toast(`${g.name} ${t("skippedA")} — ${when} ${meal}`, { id: g.key, icon: <CalendarOff className="size-4" /> });
      else toast(`${g.name} ${t("cameBack")} ${when} ${meal}`, { id: g.key, icon: <RotateCcw className="size-4" /> });
    }
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-sm text-muted-foreground">
            {lang === "hi" ? "नमस्ते" : "Namaste"}, {data.cook.name.split(" ")[0]} 🙏
          </p>
          <h1 className="text-2xl font-bold tracking-tight">{formatDate(data.today.date, lang, { weekday: "long", month: "long" })}</h1>
        </div>
        <LiveDot connected={connected} label={`${t("live")} · IST ${formatTime(data.now, lang)}`} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <DayCard title={t("today")} counts={data.today} highlight={false} />
        <DayCard title={t("tomorrow")} counts={data.tomorrow} highlight />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <RouteBreakdown counts={data.today} />
        <Skippers title={`${t("whoSkipped")} · ${t("tomorrow")}`} list={data.skippersTomorrow} />
        <ActivityFeed activity={data.activity} todayDate={data.today.date} tomorrowDate={data.tomorrow.date} />
      </div>
    </div>
  );
}

function DayCard({ title, counts, highlight }: { title: string; counts: DayCounts; highlight: boolean }) {
  const { t, lang } = useLang();
  return (
    <Card className={cn("relative overflow-hidden", highlight && "border-primary/40 bg-gradient-to-br from-card to-accent")}>
      <CardHeader>
        <CardDescription className="flex items-center justify-between">
          <span className="font-semibold uppercase tracking-wide">{title}</span>
          <span>{formatDate(counts.date, lang)}</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-4">
        {(["lunch", "dinner"] as const).map((m) => (
          <div key={m} data-testid={`${title}-${m}`}>
            <p className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              {m === "lunch" ? <Sun className="size-4 text-turmeric" /> : <Moon className="size-4 text-chart-3" />}
              {t(m)}
            </p>
            <AnimatedCount value={counts[m].count} className="text-6xl font-extrabold leading-none tracking-tight" />
            <p className="mt-1 text-sm text-muted-foreground">{t("toCook")}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              {counts[m].subscribed} {t("subscribed")} ·{" "}
              <span className={cn(counts[m].skipped > 0 && "font-semibold text-primary")}>
                {counts[m].skipped} {t("skippedCount")}
              </span>
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function RouteBreakdown({ counts }: { counts: DayCounts }) {
  const { t, lang } = useLang();
  const max = Math.max(1, ...counts.byRoute.map((r) => r.lunch + r.dinner));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          {t("byRoute")} · {t("today")}
          <Button asChild variant="ghost" size="sm">
            <Link href="/cook/routes">
              {t("routeSheet")} <ArrowRight />
            </Link>
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {counts.byRoute.map(({ route, lunch, dinner }) => (
          <div key={route.id} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-medium">
                <span className="size-2.5 rounded-full" style={{ background: route.color }} />
                {lang === "hi" ? route.name_hi : route.name}
              </span>
              <span className="tabular-nums text-muted-foreground">
                {t("lunch")} {lunch} · {t("dinner")} {dinner}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${((lunch + dinner) / max) * 100}%`, background: route.color }} />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function Skippers({ title, list }: { title: string; list: DashboardView["skippersTomorrow"] }) {
  const { t } = useLang();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("nobodySkipped")}</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {list.map((s, i) => (
              <li key={i}>
                <Badge variant="secondary" className="gap-1">
                  {s.meal === "lunch" ? <Sun /> : <Moon />}
                  {s.name}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function ActivityFeed({ activity, todayDate, tomorrowDate }: { activity: DashboardView["activity"]; todayDate: string; tomorrowDate: string }) {
  const { t, lang } = useLang();
  const when = (d: string) => (d === tomorrowDate ? t("tomorrow") : d === todayDate ? t("today") : formatDate(d, lang));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("recentActivity")}</CardTitle>
      </CardHeader>
      <CardContent>
        {activity.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noActivity")}</p>
        ) : (
          <ul className="space-y-2.5">
            {activity.map((a) => (
              <li key={a.id} className="flex items-start gap-2.5 text-sm animate-in fade-in slide-in-from-top-1">
                <span className={cn("mt-1 size-2 shrink-0 rounded-full", a.kind === "skip" ? "bg-primary" : "bg-success")} />
                <span className="flex-1">
                  <span className="font-medium">{a.name}</span>{" "}
                  {a.kind === "skip" ? t("skippedA") : t("cameBack")} · {when(a.date)} {t(a.meal)}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatTime(a.created_at, lang)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
