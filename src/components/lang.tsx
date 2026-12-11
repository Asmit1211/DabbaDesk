"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t as translate, type DictKey, type Lang } from "@/lib/i18n";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: DictKey) => string };

const LangContext = createContext<Ctx | null>(null);

/**
 * Language per device. `initial` comes from the customer's saved preference;
 * `storageKey` remembers the cook's choice in this browser.
 */
export function LangProvider({
  initial = "en",
  storageKey,
  onChange,
  children,
}: {
  initial?: Lang;
  storageKey?: string;
  onChange?: (l: Lang) => void;
  children: React.ReactNode;
}) {
  const [lang, setLangState] = useState<Lang>(initial);

  useEffect(() => {
    if (!storageKey) return;
    const saved = localStorage.getItem(storageKey);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from localStorage after hydration
    if (saved === "en" || saved === "hi") setLangState(saved);
  }, [storageKey]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback(
    (l: Lang) => {
      setLangState(l);
      if (storageKey) localStorage.setItem(storageKey, l);
      onChange?.(l);
    },
    [storageKey, onChange],
  );

  return <LangContext.Provider value={{ lang, setLang, t: (k) => translate(lang, k) }}>{children}</LangContext.Provider>;
}

export function useLang(): Ctx {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang outside LangProvider");
  return ctx;
}

export function LangToggle({ className }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      onClick={() => setLang(lang === "en" ? "hi" : "en")}
      aria-label="Switch language"
    >
      <Languages />
      {lang === "en" ? "हिंदी" : "English"}
    </Button>
  );
}
