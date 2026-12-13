"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Delete, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LangProvider, LangToggle, useLang } from "@/components/lang";
import { cn } from "@/lib/utils";
import { Suspense } from "react";

export default function LoginPage() {
  return (
    <LangProvider storageKey="dd_cook_lang">
      <Suspense>
        <PinPad />
      </Suspense>
    </LangProvider>
  );
}

function PinPad() {
  const { t } = useLang();
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/cook";
  const [pin, setPin] = useState("");
  const [error, setError] = useState<false | "wrongPin" | "tooManyTries">(false);
  const [busy, setBusy] = useState(false);

  async function submit(value: string) {
    setBusy(true);
    const res = await fetch("/api/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin: value }) });
    setBusy(false);
    if (res.ok) {
      // Only same-site paths: "//host" would leave the app.
      router.replace(next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/cook");
      router.refresh();
    } else {
      setError(res.status === 429 ? "tooManyTries" : "wrongPin");
      setPin("");
    }
  }

  function press(d: string) {
    if (busy) return;
    setError(false);
    const v = (pin + d).slice(0, 4);
    setPin(v);
    if (v.length === 4) submit(v);
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center px-6 py-10">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <UtensilsCrossed className="size-5" />
          </div>
          <span className="text-xl font-bold">{t("appName")}</span>
        </div>
        <LangToggle />
      </div>
      <Card>
        <CardContent className="space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold">{t("cookLogin")}</h1>
            <p className={cn("mt-1 text-sm", error ? "text-destructive" : "text-muted-foreground")}>{error ? t(error) : t("enterPin")}</p>
          </div>
          <div className={cn("flex justify-center gap-3", error && "animate-[shake_0.3s]")}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={cn("size-4 rounded-full border-2 border-primary transition", i < pin.length && "bg-primary")} />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <Button key={d} variant="secondary" className="h-14 rounded-2xl text-2xl font-semibold" onClick={() => press(d)}>
                {d}
              </Button>
            ))}
            <span />
            <Button variant="secondary" className="h-14 rounded-2xl text-2xl font-semibold" onClick={() => press("0")}>
              0
            </Button>
            <Button variant="ghost" className="h-14 rounded-2xl" onClick={() => setPin(pin.slice(0, -1))} aria-label="Delete">
              <Delete className="size-6" />
            </Button>
          </div>
          <p className="text-center text-xs text-muted-foreground">Demo PIN: 1234</p>
        </CardContent>
      </Card>
    </main>
  );
}
