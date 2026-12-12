"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarOff, RotateCcw, Smartphone, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimatedCount, LiveDot } from "@/components/count";
import { LangProvider, LangToggle, useLang } from "@/components/lang";
import { cookFetch, useLive, type LiveEvent } from "@/components/use-live";
import { useSkipGrouper } from "@/components/skip-feed";
import { formatDate, formatTime } from "@/lib/time";
import type { DashboardView } from "@/lib/views";
import { cn } from "@/lib/utils";

export function DemoStage(props: { initial: DashboardView; tokens: string[] }) {
  return (
    <LangProvider storageKey="dd_cook_lang">
      <Stage {...props} />
    </LangProvider>
  );
}

type Feed = { key: string; text: string; at: string; kind: string };

function Stage({ initial, tokens }: { initial: DashboardView; tokens: string[] }) {
  const { t, lang } = useLang();
  const [data, setData] = useState(initial);
  const [feed, setFeed] = useState<Feed[]>([]);
  const [frameKey, setFrameKey] = useState(0);
  const group = useSkipGrouper();

  const refresh = useCallback(async () => setData(await cookFetch<DashboardView>("/api/cook/summary")), []);

  const connected = useLive((e: LiveEvent) => {
    refresh();
    const g = group(e);
    if (g) {
      const when = g.date === data.tomorrow.date ? t("tomorrow") : formatDate(g.date, lang);
      const meals = g.meals.map((m) => t(m)).join(" + ");
      const text = g.kind === "skip" ? `${g.name} ${t("skippedA")} · ${when} ${meals}` : `${g.name} ${t("cameBack")} ${when} ${meals}`;
      const item = { key: g.key, text, at: g.at, kind: g.kind };
      setFeed((f) => (g.fresh ? [item, ...f] : f.map((x) => (x.key === g.key ? item : x))).slice(0, 6));
    }
  });

  async function reset() {
    await cookFetch("/api/demo/reset", { method: "POST" });
    setFeed([]);
    setFrameKey((k) => k + 1);
  }

  const lunch = data.tomorrow.lunch;

  return (
    <div className="min-h-svh bg-gradient-to-br from-background via-background to-accent">
      <header className="mx-auto flex max-w-7xl items-center gap-3 px-6 py-4">
        <Button asChild variant="ghost" size="sm">
          <Link href="/cook">
            <ArrowLeft /> DabbaDesk
          </Link>
        </Button>
        <LiveDot connected={connected} label={`${t("live")} · IST ${formatTime(data.now, lang)}`} />
        <div className="ml-auto flex gap-2">
          <LangToggle />
          <Button variant="outline" size="sm" onClick={reset}>
            <RotateCcw /> Reset demo
          </Button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl items-start gap-8 px-6 pb-10 lg:grid-cols-[minmax(320px,1fr)_auto]">
        {/* The cook's view */}
        <section className="lg:sticky lg:top-6">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">{lang === "hi" ? "कुक की स्क्रीन" : "The cook's screen"}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{data.cook.business_name}</h1>

          <div className="mt-6 rounded-3xl border-2 border-primary/30 bg-card p-8 shadow-xl">
            <p className="flex flex-wrap items-center gap-2 text-lg font-medium text-muted-foreground">
              <Sun className="size-5 text-turmeric" />
              {t("tomorrow")} · {t("lunch")} · {formatDate(data.tomorrow.date, lang)}
            </p>
            <div className="mt-2">
              <AnimatedCount value={lunch.count} className="text-[8rem] font-extrabold leading-none tracking-tighter sm:text-[10rem]" />
              <p className="text-xl text-muted-foreground">{t("toCook")}</p>
              <p className={cn("mt-1 text-base text-muted-foreground", lunch.skipped > 0 && "font-semibold text-primary")}>
                {lunch.subscribed} {t("subscribed")} − {lunch.skipped} {t("skippedCount")}
              </p>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3">
              {data.tomorrow.byRoute.map(({ route, lunch: n }) => (
                <div key={route.id} className="rounded-2xl bg-muted/60 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <span className="size-2 rounded-full" style={{ background: route.color }} />
                    {lang === "hi" ? route.name_hi : route.name}
                  </p>
                  <AnimatedCount value={n} className="text-3xl font-bold" />
                </div>
              ))}
            </div>
          </div>

          <ul className="mt-5 space-y-2">
            {feed.map((f) => (
              <li
                key={f.key}
                className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-sm animate-in fade-in slide-in-from-top-2 duration-500"
              >
                <CalendarOff className={cn("size-5", f.kind === "skip" ? "text-primary" : "text-success")} />
                <span className="flex-1 font-medium">{f.text}</span>
                <span className="text-xs text-muted-foreground">{formatTime(f.at, lang)}</span>
              </li>
            ))}
            {feed.length === 0 && (
              <li className="rounded-2xl border border-dashed px-4 py-3 text-sm text-muted-foreground">
                {lang === "hi" ? "दाईं ओर किसी फ़ोन पर “कल का टिफिन नहीं चाहिए” दबाएं →" : "Tap “Skip tomorrow” on any phone on the right →"}
              </li>
            )}
          </ul>
        </section>

        {/* Three customers' phones */}
        <section>
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-muted-foreground">
            <Smartphone className="size-4" /> {lang === "hi" ? "ग्राहकों के फ़ोन" : "Customers' phones"}
          </p>
          <div className="flex flex-wrap justify-center gap-5">
            {tokens.map((tok) => (
              <Phone key={`${tok}-${frameKey}`} src={`/c/${tok}`} />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

/** A real customer page inside a phone-shaped frame, scaled down. */
function Phone({ src }: { src: string }) {
  const W = 375;
  const H = 760;
  const scale = 0.62;
  return (
    <div
      className="overflow-hidden rounded-[2.2rem] border-[7px] border-neutral-800 bg-background shadow-2xl"
      style={{ width: W * scale + 14, height: H * scale + 14 }}
    >
      <iframe src={src} title={src} style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: "top left", border: 0 }} />
    </div>
  );
}
