import type { Metadata, Viewport } from "next";
import { Mukta } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// Mukta covers both Latin and Devanagari, so Hindi and English look like one family.
const mukta = Mukta({
  variable: "--font-mukta",
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "DabbaDesk — tiffin service, without the WhatsApp chaos",
  description: "Skips, counts, delivery routes and UPI bills for home tiffin services.",
};

export const viewport: Viewport = {
  themeColor: "#d8692a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: browser extensions (e.g. Grammarly adds data-gr-* to <body>) and the
    // language toggle (sets <html lang>) change these attributes before React hydrates. It only
    // silences attribute mismatches on these two elements, not in the page content.
    <html lang="en" className={`${mukta.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
