"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QR({ value, size = 180, className }: { value: string; size?: number; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1, color: { dark: "#3a2414", light: "#ffffff" } }).then((url) => {
      if (alive) setSrc(url);
    });
    return () => {
      alive = false;
    };
  }, [value, size]);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- data URL, nothing to optimise
    <img src={src} width={size} height={size} alt="UPI QR code" className={className} />
  ) : (
    <div style={{ width: size, height: size }} className={`animate-pulse rounded-lg bg-muted ${className ?? ""}`} />
  );
}
