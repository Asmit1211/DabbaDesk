"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLang } from "@/components/lang";
import { cookFetch } from "@/components/use-live";
import type { Cook } from "@/lib/data";

const HOURS = [18, 19, 20, 21, 22, 23, 24];
const hourLabel = (h: number) => (h === 24 ? "12:00 AM (midnight)" : `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "AM" : "PM"}`);

export default function SettingsPage() {
  const { t } = useLang();
  const [cook, setCook] = useState<Cook | null>(null);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    cookFetch<{ cook: Cook }>("/api/cook/settings").then((d) => setCook(d.cook));
  }, []);

  if (!cook) return null;
  const set = <K extends keyof Cook>(k: K, v: Cook[K]) => setCook({ ...cook, [k]: v });

  async function save() {
    setBusy(true);
    try {
      const d = await cookFetch<{ cook: Cook }>("/api/cook/settings", {
        method: "PATCH",
        body: JSON.stringify({ ...cook, ...(pin.length === 4 ? { pin } : {}) }),
      });
      setCook(d.cook);
      setPin("");
      toast.success(t("saved"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{t("settings")}</h1>
      <Card>
        <CardHeader>
          <CardTitle>{t("businessName")}</CardTitle>
          <CardDescription>Shown on customer pages, bills and WhatsApp messages</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label={t("businessName")}>
            <Input value={cook.business_name} onChange={(e) => set("business_name", e.target.value)} />
          </Field>
          <Field label={t("yourName")}>
            <Input value={cook.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label={t("phone")}>
            <Input inputMode="numeric" value={cook.phone} onChange={(e) => set("phone", e.target.value)} />
          </Field>
          <Field label={t("upiId")}>
            <Input value={cook.upi_id} onChange={(e) => set("upi_id", e.target.value)} placeholder="name@okaxis" />
          </Field>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("price")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Field label={`${t("lunch")} (₹)`}>
            <Input type="number" min={1} value={cook.price_lunch} onChange={(e) => set("price_lunch", Number(e.target.value))} />
          </Field>
          <Field label={`${t("dinner")} (₹)`}>
            <Input type="number" min={1} value={cook.price_dinner} onChange={(e) => set("price_dinner", Number(e.target.value))} />
          </Field>
          <Field label={t("cutoff")}>
            <Select value={String(cook.cutoff_hour)} onValueChange={(v) => set("cutoff_hour", Number(v))}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HOURS.map((h) => (
                  <SelectItem key={h} value={String(h)}>
                    {hourLabel(h)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("pin")}</CardTitle>
          <CardDescription>4 digits. Other logged-in devices will need the new PIN.</CardDescription>
        </CardHeader>
        <CardContent>
          <Input className="max-w-40" inputMode="numeric" maxLength={4} placeholder="••••" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        </CardContent>
      </Card>
      <Button size="lg" onClick={save} disabled={busy}>
        {t("save")}
      </Button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
