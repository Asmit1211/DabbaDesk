"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronLeft, ChevronRight, MessageCircle, QrCode, Undo2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLang } from "@/components/lang";
import { QR } from "@/components/qr";
import { cookFetch, useLive } from "@/components/use-live";
import { rupees } from "@/lib/i18n";
import { addMonths, currentMonthIST, formatDate, formatMonth } from "@/lib/time";
import type { Bill } from "@/lib/data";
import { cn } from "@/lib/utils";

export default function BillsPage() {
  const { t, lang } = useLang();
  // Bills go out at the start of a month for the month that just ended.
  const [month, setMonth] = useState(() => addMonths(currentMonthIST(), -1));
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [filter, setFilter] = useState<"all" | "pending" | "paid">("all");
  const [qrFor, setQrFor] = useState<Bill | null>(null);

  const load = useCallback(async () => {
    const d = await cookFetch<{ bills: Bill[] }>(`/api/cook/bills?month=${month}`);
    setBills(d.bills);
  }, [month]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on month change
    load();
  }, [load]);
  useLive((e) => (e.kind === "payment" || e.kind === "skip" || e.kind === "unskip" || e.kind === "settings") && load());

  const stats = useMemo(() => {
    const all = bills ?? [];
    const total = all.reduce((n, b) => n + b.amount, 0);
    const collected = all.filter((b) => b.paid).reduce((n, b) => n + b.amount, 0);
    return { total, collected, pending: total - collected, paidCount: all.filter((b) => b.paid).length, count: all.length };
  }, [bills]);

  const shown = (bills ?? []).filter((b) => filter === "all" || (filter === "paid" ? b.paid : !b.paid));
  const isCurrent = month >= currentMonthIST();

  async function togglePaid(b: Bill) {
    await cookFetch("/api/cook/bills", { method: "POST", body: JSON.stringify({ customerId: b.customerId, month, paid: !b.paid }) });
    toast.success(b.paid ? `${b.name}: ${t("unpaid")}` : `${b.name}: ${t("paid")} ${rupees(b.amount, lang)}`);
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("monthlyBills")}</h1>
          <p className="text-muted-foreground">{lang === "hi" ? "स्किप अपने आप घट जाते हैं" : "Skipped meals are deducted automatically"}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month">
            <ChevronLeft />
          </Button>
          <span className="min-w-36 text-center font-semibold">{formatMonth(month, lang)}</span>
          <Button variant="outline" size="icon" onClick={() => setMonth(addMonths(month, 1))} disabled={isCurrent} aria-label="Next month">
            <ChevronRight />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={t("total")} value={rupees(stats.total, lang)} sub={`${stats.count} ${t("bills").toLowerCase()}`} />
        <Stat label={t("collected")} value={rupees(stats.collected, lang)} sub={`${stats.paidCount} ${t("paid").toLowerCase()}`} tone="success" />
        <Stat label={t("pending")} value={rupees(stats.pending, lang)} sub={`${stats.count - stats.paidCount} ${t("unpaid").toLowerCase()}`} tone="primary" />
      </div>
      <Progress value={stats.total ? (stats.collected / stats.total) * 100 : 0} className="h-2" />

      <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
        <TabsList>
          <TabsTrigger value="all">{lang === "hi" ? "सभी" : "All"}</TabsTrigger>
          <TabsTrigger value="pending">{t("pending")}</TabsTrigger>
          <TabsTrigger value="paid">{t("paid")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {isCurrent && (
        <p className="rounded-xl bg-accent p-3 text-sm">
          {lang === "hi" ? "यह महीना अभी चल रहा है — आगे के स्किप होने पर बिल बदलेगा।" : "This month is still running — amounts change as customers skip upcoming days."}
        </p>
      )}

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">{t("name")}</TableHead>
                <TableHead className="hidden sm:table-cell">{t("meals")}</TableHead>
                <TableHead className="text-right">{t("total")}</TableHead>
                <TableHead className="pr-4 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((b) => (
                <TableRow key={b.customerId}>
                  <TableCell className="pl-4">
                    <p className="font-medium">{b.name}</p>
                    {b.paid ? (
                      <Badge className="mt-0.5 bg-success text-success-foreground">
                        <Check /> {t("paid")} {b.paidAt && formatDate(b.paidAt.slice(0, 10), lang, { weekday: undefined })}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="mt-0.5 border-primary/40 text-primary">
                        {t("unpaid")}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
                    {b.lunches > 0 || b.skippedLunch > 0 ? `${t("lunch")} ${b.lunches}` : ""}
                    {b.dinners > 0 || b.skippedDinner > 0 ? ` · ${t("dinner")} ${b.dinners}` : ""}
                    {b.skippedLunch + b.skippedDinner > 0 && (
                      <span className="block text-xs">
                        −{b.skippedLunch + b.skippedDinner} {t("skipped").toLowerCase()}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right text-base font-semibold tabular-nums">{rupees(b.amount, lang)}</TableCell>
                  <TableCell className="pr-4">
                    <div className="flex justify-end gap-1">
                      {!b.paid && (
                        <>
                          <Button asChild variant="ghost" size="icon" className="text-success" aria-label={t("sendBill")}>
                            <a href={b.whatsapp} target="_blank" rel="noreferrer">
                              <MessageCircle />
                            </a>
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setQrFor(b)} aria-label="UPI QR">
                            <QrCode />
                          </Button>
                        </>
                      )}
                      <Button variant={b.paid ? "ghost" : "outline"} size="sm" onClick={() => togglePaid(b)} className={cn(!b.paid && "border-success/40 text-success")}>
                        {b.paid ? (
                          <>
                            <Undo2 /> {t("markUnpaid")}
                          </>
                        ) : (
                          <>
                            <Check /> {t("markPaid")}
                          </>
                        )}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!qrFor} onOpenChange={(o) => !o && setQrFor(null)}>
        <DialogContent className="max-w-xs">
          {qrFor && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {qrFor.name} · {rupees(qrFor.amount, lang)}
                </DialogTitle>
                <DialogDescription>
                  {t("billFor")} {formatMonth(qrFor.month, lang)} — {t("scanQr")}
                </DialogDescription>
              </DialogHeader>
              <div className="flex justify-center">
                <QR value={qrFor.upi} size={220} className="rounded-xl border p-2" />
              </div>
              <Button asChild className="w-full">
                <a href={qrFor.whatsapp} target="_blank" rel="noreferrer">
                  <MessageCircle /> {t("sendBill")}
                </a>
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "success" | "primary" }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className={cn("text-3xl tabular-nums", tone === "success" && "text-success", tone === "primary" && "text-primary")}>{value}</CardTitle>
        <p className="text-sm text-muted-foreground">{sub}</p>
      </CardHeader>
    </Card>
  );
}
