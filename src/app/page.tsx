import Link from "next/link";
import { ArrowRight, CalendarOff, ChefHat, IndianRupee, Languages, MonitorPlay, Route, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const FEATURES = [
  { icon: CalendarOff, title: "One-tap skips", body: "Customers get a personal link. 'Skip tomorrow' is one tap. No more “aaj nahi chahiye” messages to scroll through." },
  { icon: ChefHat, title: "Exact count, live", body: "The cook sees exactly how many tiffins to make, updated the second someone skips." },
  { icon: Route, title: "Route sheets", body: "Stops in order for each rider, with skipped homes struck out, plus map and call buttons." },
  { icon: IndianRupee, title: "UPI bills", body: "Monthly bills with skips deducted, UPI links and a QR code. Send them on WhatsApp in one tap." },
  { icon: Languages, title: "हिंदी + English", body: "Every screen works in both languages. Each customer picks their own." },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="flex items-center gap-2">
        <div className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground">
          <UtensilsCrossed className="size-5" />
        </div>
        <span className="text-xl font-bold">DabbaDesk</span>
        <Button asChild variant="ghost" className="ml-auto">
          <Link href="/cook/login">Cook login</Link>
        </Button>
      </header>

      <section className="py-16 md:py-24">
        <p className="font-semibold text-primary">For home tiffin services</p>
        <h1 className="mt-3 max-w-3xl text-5xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
          Tiffin service, without the WhatsApp chaos.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
          Who skipped today, who paid, which route. DabbaDesk answers all three, in Hindi and English, on any phone.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="h-12 rounded-xl px-6 text-base">
            <Link href="/cook">
              Open the kitchen <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-12 rounded-xl px-6 text-base">
            <Link href="/c/priya-demo">See a customer&apos;s page</Link>
          </Button>
          <Button asChild size="lg" variant="ghost" className="h-12 rounded-xl px-6 text-base">
            <Link href="/demo">
              <MonitorPlay /> Live demo
            </Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <Card key={f.title}>
            <CardContent className="space-y-2">
              <f.icon className="size-6 text-primary" />
              <h2 className="font-semibold">{f.title}</h2>
              <p className="text-sm text-muted-foreground">{f.body}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <footer className="mt-16 text-center text-sm text-muted-foreground">All dates and cut-offs follow India Standard Time (Asia/Kolkata).</footer>
    </main>
  );
}
