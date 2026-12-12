"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Moon, Printer, ShoppingBasket, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnimatedCount } from "@/components/count";
import { useLang } from "@/components/lang";
import { cookFetch, useLive } from "@/components/use-live";
import { DISHES, formatQty, shoppingList } from "@/lib/recipes";
import { addDays, formatDate, todayIST } from "@/lib/time";
import type { DayCounts } from "@/lib/data";
import { cn } from "@/lib/utils";

type Meal = "lunch" | "dinner";
type MenuData = { date: string; counts: DayCounts; menu: Record<Meal, string[]> & { planned: Record<Meal, boolean> } };

export default function MenuPage() {
  const { t, lang } = useLang();
  const today = todayIST();
  const days = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(today, n));
  const [date, setDate] = useState(addDays(today, 1));
  const [data, setData] = useState<MenuData | null>(null);

  const load = useCallback(async () => setData(await cookFetch<MenuData>(`/api/cook/menu?date=${date}`)), [date]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on date change
    load();
  }, [load]);
  useLive((e) => (e.kind !== "menu" || e.date === date) && load());

  async function toggle(meal: Meal, id: string) {
    if (!data) return;
    const cur = data.menu[meal];
    const dishes = cur.includes(id) ? cur.filter((d) => d !== id) : [...cur, id];
    setData({ ...data, menu: { ...data.menu, [meal]: dishes } });
    await cookFetch("/api/cook/menu", { method: "PUT", body: JSON.stringify({ date, meal, dishes }) });
  }

  const list = useMemo(
    () =>
      data
        ? shoppingList([
            { dishes: data.menu.lunch, count: data.counts.lunch.count },
            { dishes: data.menu.dinner, count: data.counts.dinner.count },
          ])
        : [],
    [data],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{lang === "hi" ? "मेन्यू और सामान" : "Menu & shopping list"}</h1>
          <p className="text-muted-foreground">
            {lang === "hi" ? "गिनती के हिसाब से सामान अपने आप" : "Ingredients scale with the live meal count"}
          </p>
        </div>
        <Button variant="outline" className="no-print" onClick={() => window.print()}>
          <Printer /> {t("print")}
        </Button>
      </div>

      <Tabs value={date} onValueChange={setDate} className="no-print">
        <TabsList className="h-auto flex-wrap">
          {days.map((d, i) => (
            <TabsTrigger key={d} value={d}>
              {i === 0 ? t("today") : i === 1 ? t("tomorrow") : formatDate(d, lang, { month: undefined })}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {data && (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-3">
            {(["lunch", "dinner"] as Meal[]).map((meal) => (
              <Card key={meal}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      {meal === "lunch" ? <Sun className="size-5 text-turmeric" /> : <Moon className="size-5 text-chart-3" />}
                      {t(meal)}
                    </span>
                    <span className="text-sm font-normal text-muted-foreground">
                      <AnimatedCount value={data.counts[meal].count} className="text-2xl font-bold text-foreground" /> {t("toCook")}
                    </span>
                  </CardTitle>
                  {!data.menu.planned[meal] && (
                    <CardDescription>{lang === "hi" ? "रोज़ का मेन्यू — बदलने के लिए टैप करें" : "Usual plate — tap to change"}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {DISHES.map((d) => {
                    const on = data.menu[meal].includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => toggle(meal, d.id)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-sm transition active:scale-95",
                          on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-accent",
                        )}
                      >
                        {lang === "hi" ? d.hi : d.en}
                      </button>
                    );
                  })}
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingBasket className="size-5 text-primary" />
                {lang === "hi" ? "सामान की सूची" : "Shopping list"}
              </CardTitle>
              <CardDescription>
                {formatDate(date, lang, { weekday: "long" })} · {data.counts.lunch.count + data.counts.dinner.count} tiffins
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {list.map((l) => (
                  <li key={l.ingredient.key} className="flex items-center justify-between py-2 text-sm">
                    <span>{lang === "hi" ? l.ingredient.hi : l.ingredient.en}</span>
                    <span className="font-semibold tabular-nums">{formatQty(l.amount, l.ingredient.unit)}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
