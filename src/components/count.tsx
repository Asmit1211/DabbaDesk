"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** A number that rolls to its new value and pops when it changes. */
export function AnimatedCount({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const [pop, setPop] = useState(0);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    from.current = value;
    const steps = Math.min(Math.abs(value - start), 12);
    let i = 0;
    const id = setInterval(() => {
      i++;
      setShown(Math.round(start + ((value - start) * i) / steps));
      if (i >= steps) {
        clearInterval(id);
        setPop((p) => p + 1);
      }
    }, 45);
    return () => clearInterval(id);
  }, [value]);

  return (
    <span key={pop} className={cn("inline-block tabular-nums", pop > 0 && "count-pop", className)}>
      {shown}
    </span>
  );
}

export function LiveDot({ connected, label }: { connected: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
      <span className="relative flex size-2.5">
        {connected && <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />}
        <span className={cn("relative inline-flex size-2.5 rounded-full", connected ? "bg-success" : "bg-muted-foreground/50")} />
      </span>
      {label}
    </span>
  );
}
