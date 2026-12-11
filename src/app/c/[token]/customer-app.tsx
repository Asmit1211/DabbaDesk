"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarOff, Check, Lock, Moon, Phone, Plane, Sun, UtensilsCrossed, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { LangProvider, LangToggle, useLang } from "@/components/lang";
import { QR } from "@/components/qr";
import { rupees, type Lang } from "@/lib/i18n";
import { addDays, formatDate, formatMonth, formatTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { CustomerView, DayView, MealState } from "@/lib/views";
import type { Bill } from "@/lib/data";

type Meal = "lunch" | "dinner";

export function CustomerApp({ initial }: { initial: CustomerView }) {
  const token = initial.customer.token;
  const saveLang = useCallback(
    (lang: Lang) => {
      fetch(`/api/c/${token}/lang`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lang }) });
    },
    [token],
  );
  return (
    <LangProvider initial={initial.customer.lang} onChange={saveLang}>
      <CustomerScreen initial={initial} />
    </LangProvider>
  );
}

function CustomerScreen({ initial }: { initial: CustomerView }) {
  const { t, lang } = useLang();
  const [view, setView] = useState(initial);
  const [, startTransition] = useTransition();
  const { customer, cook } = view;
  const firstName = customer.name.split(" ")[0];
  const tomorrow = view.days.find((d) => d.date === view.tomorrow)!;

  /** Optimistic: flip the UI now, then reconcile with what the server says. */
  const change = useCallback(
    async (date: string, meal: Meal | "both", skip: boolean, toastMsg?: string) => {
      const before = view;
      setView((v) => ({
        ...v,
        days: v.days.map((d) => {
          if (d.date !== date) return d;
          const next = { ...d };
          for (const m of meal === "both" ? (["lunch", "dinner"] as Meal[]) : [meal]) {
            if (next[m] !== "na") next[m] = skip ? "skipped" : "coming";
          }
          return next;
        }),
      }));
      const res = await fetch(`/api/c/${customer.token}/skip`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ date, meal, skip }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setView(data?.view ?? before);
        toast.error(data?.error === "locked" ? `${t("locked")} — ${t("lockedHelp")} ${cutoffLabel(cook.cutoff_hour)}` : "Something went wrong");
        return;
      }
      startTransition(() => setView(data.view));
      if (toastMsg) toast.success(toastMsg);
    },
    [view, customer.token, t, cook.cutoff_hour],
  );

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-16 pt-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <UtensilsCrossed className="size-5" />
          </div>
          <div className="leading-tight">
            <p className="text-xs text-muted-foreground">{t("yourTiffin")}</p>
            <p className="font-semibold">{cook.business_name}</p>
          </div>
        </div>
        <LangToggle />
      </header>

      <h1 className="mt-6 text-3xl font-bold tracking-tight">
        {t("hello")}, {firstName} 🙏
      </h1>

      {/* Tomorrow — the one-tap action */}
      <TomorrowCard day={tomorrow} cutoffHour={cook.cutoff_hour} onChange={change} />

      {/* Next two weeks */}
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>{t("next14")}</CardTitle>
          <CardDescription>{t("tapToSkip")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {view.days.map((d) => (
            <DayRow key={d.date} day={d} isToday={d.date === view.today} onChange={change} showDinner={customer.dinner} showLunch={customer.lunch} />
          ))}
        </CardContent>
      </Card>

      <VacationDialog token={customer.token} firstDay={tomorrow.editable ? view.tomorrow : addDays(view.tomorrow, 1)} onDone={setView} />

      {/* Bills */}
      {view.prevBill && <BillCard bill={view.prevBill} payable />}
      <BillCard bill={view.bill} estimate />

      <Separator className="my-6" />
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {cook.name} · {cook.business_name}
        </span>
        <Button asChild variant="ghost" size="sm">
          <a href={`tel:+91${cook.phone}`}>
            <Phone /> {t("contactCook")}
          </a>
        </Button>
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {lang === "hi" ? "सभी समय भारतीय समय (IST) में" : "All times in India Standard Time (IST)"} · DabbaDesk
      </p>
    </div>
  );
}

function cutoffLabel(hour: number): string {
  if (hour >= 24) return "midnight";
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:00 ${hour < 12 ? "AM" : "PM"}`;
}

function TomorrowCard({
  day,
  cutoffHour,
  onChange,
}: {
  day: DayView;
  cutoffHour: number;
  onChange: (date: string, meal: Meal | "both", skip: boolean, toastMsg?: string) => void;
}) {
  const { t, lang } = useLang();
  const meals = (["lunch", "dinner"] as Meal[]).filter((m) => day[m] !== "na");
  const allSkipped = meals.length > 0 && meals.every((m) => day[m] === "skipped");

  return (
    <Card
      className={cn(
        "mt-4 overflow-hidden border-2 transition-colors",
        allSkipped ? "border-muted bg-muted/60" : "border-primary/30 bg-gradient-to-br from-card to-accent",
      )}
    >
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">{t("tomorrow")}</p>
            <p className="text-xl font-semibold">{formatDate(day.date, lang, { weekday: "long" })}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {meals.map((m) => (
              <Badge key={m} variant={day[m] === "skipped" ? "secondary" : "default"} className={cn(day[m] === "coming" && "bg-success text-success-foreground")}>
                {m === "lunch" ? <Sun /> : <Moon />}
                {t(m)}: {day[m] === "skipped" ? t("skipped") : t("coming")}
              </Badge>
            ))}
          </div>
        </div>

        {!day.editable ? (
          <div className="flex items-center gap-2 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
            <Lock className="size-4 shrink-0" />
            {t("locked")} — {t("lockedHelp")} {cutoffLabel(cutoffHour)} IST
          </div>
        ) : allSkipped ? (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-card p-3">
            <p className="flex items-center gap-2 font-medium">
              <CalendarOff className="size-5 text-primary" /> {t("skipped")}
            </p>
            <Button variant="outline" onClick={() => onChange(day.date, "both", false, t("unskippedToast"))}>
              {t("undo")}
            </Button>
          </div>
        ) : (
          <>
            <Button
              size="lg"
              className="h-16 w-full rounded-2xl text-xl font-bold shadow-md"
              onClick={() => onChange(day.date, "both", true, t("skippedTomorrowToast"))}
              data-testid="skip-tomorrow"
            >
              <CalendarOff className="size-6" />
              {t("skipTomorrow")}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {t("skipTomorrowSub")} {t("lockedHelp")} {cutoffLabel(cutoffHour)} IST.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function MealChip({
  meal,
  state,
  editable,
  onClick,
}: {
  meal: Meal;
  state: MealState;
  editable: boolean;
  onClick: () => void;
}) {
  const { t } = useLang();
  if (state === "na") {
    return <span className="flex h-10 flex-1 items-center justify-center rounded-xl text-xs text-muted-foreground/60">—</span>;
  }
  const Icon = meal === "lunch" ? Sun : Moon;
  return (
    <button
      type="button"
      disabled={!editable}
      onClick={onClick}
      className={cn(
        "flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border text-sm font-medium transition-all active:scale-95",
        state === "coming" ? "border-success/30 bg-success/10 text-success" : "border-dashed border-muted-foreground/40 bg-muted text-muted-foreground line-through",
        !editable && "cursor-not-allowed opacity-60",
      )}
      aria-label={`${t(meal)}: ${state === "coming" ? t("coming") : t("skipped")}`}
    >
      {state === "coming" ? <Check className="size-4" /> : <Icon className="size-4" />}
      {t(meal)}
    </button>
  );
}

function DayRow({
  day,
  isToday,
  showLunch,
  showDinner,
  onChange,
}: {
  day: DayView;
  isToday: boolean;
  showLunch: boolean;
  showDinner: boolean;
  onChange: (date: string, meal: Meal, skip: boolean) => void;
}) {
  const { t, lang } = useLang();
  return (
    <div className={cn("flex items-center gap-2 rounded-xl px-1 py-0.5", isToday && "bg-muted/50")}>
      <div className="w-24 shrink-0 leading-tight">
        <p className="text-sm font-semibold">{isToday ? t("today") : formatDate(day.date, lang, { day: undefined, month: undefined })}</p>
        <p className="text-xs text-muted-foreground">{formatDate(day.date, lang, { weekday: undefined })}</p>
      </div>
      {showLunch && <MealChip meal="lunch" state={day.lunch} editable={day.editable} onClick={() => onChange(day.date, "lunch", day.lunch === "coming")} />}
      {showDinner && <MealChip meal="dinner" state={day.dinner} editable={day.editable} onClick={() => onChange(day.date, "dinner", day.dinner === "coming")} />}
      {!day.editable && <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-label={isToday ? t("lockedToday") : t("locked")} />}
    </div>
  );
}

function VacationDialog({ token, firstDay, onDone }: { token: string; firstDay: string; onDone: (v: CustomerView) => void }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(firstDay);
  const [to, setTo] = useState(addDays(firstDay, 3));
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    const res = await fetch(`/api/c/${token}/vacation`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ from, to }),
    });
    const data = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) return toast.error("Please check the dates");
    onDone(data.view);
    setOpen(false);
    toast.success(`${data.skipped} ${t("vacationDone")}`);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="mt-4 flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left transition hover:bg-accent">
          <div className="grid size-10 place-items-center rounded-xl bg-accent text-primary">
            <Plane className="size-5" />
          </div>
          <div>
            <p className="font-semibold">{t("goingAway")}</p>
            <p className="text-sm text-muted-foreground">{t("goingAwaySub")}</p>
          </div>
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("goingAway")}</DialogTitle>
          <DialogDescription>{t("goingAwaySub")}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="from">{t("from")}</Label>
            <Input id="from" type="date" min={firstDay} value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="to">{t("to")}</Label>
            <Input id="to" type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={busy || !from || !to || to < from} className="w-full">
            <CalendarOff /> {t("skipDates")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BillCard({ bill, payable, estimate }: { bill: Bill; payable?: boolean; estimate?: boolean }) {
  const { t, lang } = useLang();
  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Wallet className="size-5 text-primary" />
            {estimate ? t("thisMonthSoFar") : t("yourBill")}
          </span>
          {bill.paid ? (
            <Badge className="bg-success text-success-foreground">{t("paid")}</Badge>
          ) : payable ? (
            <Badge variant="destructive">{t("unpaid")}</Badge>
          ) : null}
        </CardTitle>
        <CardDescription>
          {t("billFor")} {formatMonth(bill.month, lang)}
          {estimate && (lang === "hi" ? " (अनुमान)" : " (estimate)")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1 text-sm">
          {bill.lunches + bill.skippedLunch > 0 && (
            <div className="flex justify-between">
              <span>
                {t("lunch")} · {bill.lunches} {t("meals")}
                {bill.skippedLunch > 0 && <span className="text-muted-foreground"> ({bill.skippedLunch} {t("skipped").toLowerCase()})</span>}
              </span>
            </div>
          )}
          {bill.dinners + bill.skippedDinner > 0 && (
            <div className="flex justify-between">
              <span>
                {t("dinner")} · {bill.dinners} {t("meals")}
                {bill.skippedDinner > 0 && <span className="text-muted-foreground"> ({bill.skippedDinner} {t("skipped").toLowerCase()})</span>}
              </span>
            </div>
          )}
        </div>
        <div className="flex items-baseline justify-between border-t pt-3">
          <span className="font-medium">{t("total")}</span>
          <span className="text-2xl font-bold">{rupees(bill.amount, lang)}</span>
        </div>
        {payable && !bill.paid && (
          <div className="space-y-3 pt-1">
            <Button asChild size="lg" className="h-12 w-full rounded-xl text-base">
              <a href={bill.upi}>
                <Wallet /> {t("payUpi")} · {rupees(bill.amount, lang)}
              </a>
            </Button>
            <div className="flex flex-col items-center gap-1">
              <QR value={bill.upi} size={168} className="rounded-xl border p-1" />
              <p className="text-xs text-muted-foreground">{t("scanQr")}</p>
            </div>
          </div>
        )}
        {bill.paid && bill.paidAt && (
          <p className="text-sm text-muted-foreground">
            {t("paidOn")} {formatDate(bill.paidAt.slice(0, 10), lang)}, {formatTime(bill.paidAt, lang)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
