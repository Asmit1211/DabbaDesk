import "server-only";
import { cookRow, db, newToken, q } from "./db";
import { publish, type LiveEvent } from "./events";
import { addDays, dateRange, formatMonth, istClock, monthBounds, nowIST, todayIST } from "./time";

export type Meal = "lunch" | "dinner";
export const MEALS: Meal[] = ["lunch", "dinner"];

export type Cook = {
  name: string;
  business_name: string;
  phone: string;
  upi_id: string;
  price_lunch: number;
  price_dinner: number;
  cutoff_hour: number;
};

export type Route = { id: number; name: string; name_hi: string; color: string; rider: string };

export type Customer = {
  id: number;
  token: string;
  name: string;
  phone: string;
  address: string;
  route_id: number;
  stop_order: number;
  lunch: number;
  dinner: number;
  veg_note: string;
  lang: "en" | "hi";
  active: number;
  start_date: string;
  created_at: string;
};

// ------------------------------------------------------------------ basics

export async function getCook(): Promise<Cook> {
  const { name, business_name, phone, upi_id, price_lunch, price_dinner, cutoff_hour } = await cookRow();
  return { name, business_name, phone, upi_id, price_lunch, price_dinner, cutoff_hour };
}

export async function checkPin(pin: string): Promise<boolean> {
  return (await cookRow()).pin === pin;
}

export async function updateCook(patch: Partial<Cook & { pin: string }>) {
  const allowed = ["name", "business_name", "phone", "upi_id", "price_lunch", "price_dinner", "cutoff_hour", "pin"] as const;
  const set: Record<string, string | number> = {};
  for (const key of allowed) if (patch[key] !== undefined) set[key] = patch[key] as string | number;
  if (Object.keys(set).length) await q(db().from("cook").update(set).eq("id", 1));
  await publish({ kind: "settings", at: nowIST() });
}

export async function getRoutes(): Promise<Route[]> {
  return q<Route[]>(db().from("routes").select("*").order("id"));
}

export async function listCustomers(includeInactive = false): Promise<Customer[]> {
  let query = db().from("customers").select("*");
  if (!includeInactive) query = query.eq("active", 1);
  return q<Customer[]>(query.order("route_id").order("stop_order").order("name"));
}

export async function getCustomerByToken(token: string): Promise<Customer | undefined> {
  return (await q<Customer | null>(db().from("customers").select("*").eq("token", token).maybeSingle())) ?? undefined;
}

export async function getCustomer(id: number): Promise<Customer | undefined> {
  if (!Number.isInteger(id)) return undefined;
  return (await q<Customer | null>(db().from("customers").select("*").eq("id", id).maybeSingle())) ?? undefined;
}

export type CustomerInput = {
  name: string;
  phone: string;
  address: string;
  route_id: number;
  lunch: boolean;
  dinner: boolean;
  veg_note?: string;
  lang?: "en" | "hi";
  start_date?: string;
};

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  const last = await q<{ stop_order: number }[]>(
    db().from("customers").select("stop_order").eq("route_id", input.route_id).order("stop_order", { ascending: false }).limit(1),
  );
  const c = await q<Customer>(
    db()
      .from("customers")
      .insert({
        token: newToken(),
        name: input.name.trim(),
        phone: input.phone.replace(/\D/g, "").slice(-10),
        address: input.address.trim(),
        route_id: input.route_id,
        stop_order: (last[0]?.stop_order ?? 0) + 1,
        lunch: input.lunch ? 1 : 0,
        dinner: input.dinner ? 1 : 0,
        veg_note: input.veg_note?.trim() ?? "",
        lang: input.lang ?? "en",
        start_date: input.start_date ?? addDays(todayIST(), 1),
        created_at: nowIST(),
      })
      .select("*")
      .single(),
  );
  await publish({ kind: "customer", customerName: c.name, at: nowIST() });
  return c;
}

export async function updateCustomer(id: number, patch: Partial<CustomerInput & { active: boolean; stop_order: number }>) {
  const map: Record<string, unknown> = {
    name: patch.name?.trim(),
    phone: patch.phone?.replace(/\D/g, "").slice(-10),
    address: patch.address?.trim(),
    route_id: patch.route_id,
    stop_order: patch.stop_order,
    lunch: patch.lunch === undefined ? undefined : patch.lunch ? 1 : 0,
    dinner: patch.dinner === undefined ? undefined : patch.dinner ? 1 : 0,
    veg_note: patch.veg_note?.trim(),
    lang: patch.lang,
    active: patch.active === undefined ? undefined : patch.active ? 1 : 0,
    start_date: patch.start_date,
  };
  const set = Object.fromEntries(Object.entries(map).filter(([, v]) => v !== undefined));
  const rows = Object.keys(set).length
    ? await q<{ name: string }[]>(db().from("customers").update(set).eq("id", id).select("name"))
    : await q<{ name: string }[]>(db().from("customers").select("name").eq("id", id));
  await publish({ kind: "customer", customerName: rows[0]?.name, at: nowIST() });
}

// ------------------------------------------------------------------ skips

/**
 * Can a customer still change this date?
 * Today and earlier are locked (food is already cooked). Tomorrow is open until
 * the cook's cutoff hour on the IST clock. Anything later is always open.
 */
export function editable(date: string, cutoffHour: number): boolean {
  const today = todayIST();
  if (date <= today) return false;
  if (date === addDays(today, 1)) return istClock().hour < cutoffHour;
  return true;
}

export async function skipsFor(customerId: number, from: string, to: string): Promise<Set<string>> {
  const rows = await q<{ date: string; meal: Meal }[]>(
    db().from("skips").select("date, meal").eq("customer_id", customerId).gte("date", from).lte("date", to),
  );
  return new Set(rows.map((r) => `${r.date}|${r.meal}`));
}

export type SkipResult = { ok: true } | { ok: false; error: "locked" | "not_subscribed" | "before_start" };

function skipCheck(cook: Cook, customer: Customer, date: string, meal: Meal): SkipResult {
  if (!editable(date, cook.cutoff_hour)) return { ok: false, error: "locked" };
  if (!customer[meal]) return { ok: false, error: "not_subscribed" };
  if (date < customer.start_date) return { ok: false, error: "before_start" };
  return { ok: true };
}

/**
 * Skip (or un-skip) a set of date/meal pairs that already passed skipCheck.
 * Only rows that actually changed are logged and broadcast.
 */
async function applySkips(customer: Customer, pairs: { date: string; meal: Meal }[], skip: boolean) {
  if (!pairs.length) return;
  const at = nowIST();
  let changed: { date: string; meal: Meal }[];
  if (skip) {
    changed = await q<{ date: string; meal: Meal }[]>(
      db()
        .from("skips")
        .upsert(
          pairs.map((p) => ({ customer_id: customer.id, date: p.date, meal: p.meal, created_at: at })),
          { onConflict: "customer_id,date,meal", ignoreDuplicates: true },
        )
        .select("date, meal"),
    );
  } else {
    changed = [];
    for (const p of pairs) {
      const del = await q<{ date: string; meal: Meal }[]>(
        db().from("skips").delete().match({ customer_id: customer.id, date: p.date, meal: p.meal }).select("date, meal"),
      );
      changed.push(...del);
    }
  }
  if (!changed.length) return;
  const kind = skip ? "skip" : "unskip";
  await q(db().from("activity").insert(changed.map((c) => ({ kind, customer_id: customer.id, date: c.date, meal: c.meal, created_at: at }))));
  await publish(...changed.map((c): LiveEvent => ({ kind, customerName: customer.name, date: c.date, meal: c.meal, at })));
}

/** Skip or un-skip meals on one date. Stops at the first meal that may not change, like the per-meal loop it replaces. */
export async function setSkips(customer: Customer, date: string, meals: Meal[], skip: boolean): Promise<SkipResult> {
  const cook = await getCook();
  const ok: { date: string; meal: Meal }[] = [];
  let result: SkipResult = { ok: true };
  for (const meal of meals) {
    const r = skipCheck(cook, customer, date, meal);
    if (!r.ok) {
      result = r;
      break;
    }
    ok.push({ date, meal });
  }
  await applySkips(customer, ok, skip);
  return result;
}

export async function setSkip(customer: Customer, date: string, meal: Meal, skip: boolean): Promise<SkipResult> {
  return setSkips(customer, date, [meal], skip);
}

/** Skip every subscribed meal in a range (vacation / going home). Locked days are left alone. */
export async function skipRange(customer: Customer, from: string, to: string): Promise<number> {
  const cook = await getCook();
  const pairs: { date: string; meal: Meal }[] = [];
  for (const date of dateRange(from, to).slice(0, 62)) {
    for (const meal of MEALS) {
      if (customer[meal] && skipCheck(cook, customer, date, meal).ok) pairs.push({ date, meal });
    }
  }
  await applySkips(customer, pairs, true);
  return pairs.length;
}

export type Activity = { id: number; kind: string; name: string; date: string; meal: Meal; created_at: string };

export async function recentActivity(limit = 12): Promise<Activity[]> {
  const rows = await q<{ id: number; kind: string; date: string; meal: Meal; created_at: string; customers: { name: string } }[]>(
    db().from("activity").select("id, kind, date, meal, created_at, customers!inner(name)").order("id", { ascending: false }).limit(limit),
  );
  return rows.map(({ customers, ...a }) => ({ ...a, name: customers.name }));
}

// ------------------------------------------------------------------ counts

export type MealCount = { subscribed: number; skipped: number; count: number };
export type DayCounts = {
  date: string;
  lunch: MealCount;
  dinner: MealCount;
  byRoute: { route: Route; lunch: number; dinner: number }[];
};

/** Exact number of tiffins to cook on an IST date. */
export async function countsFor(date: string, routesIn?: Route[]): Promise<DayCounts> {
  const [routes, raw] = await Promise.all([
    routesIn ?? getRoutes(),
    q<{ route_id: number; lunch_subs: number | string; dinner_subs: number | string; lunch_skips: number | string; dinner_skips: number | string }[]>(
      db().rpc("day_counts", { p_date: date }),
    ),
  ]);
  // Postgres bigint sums may arrive as strings; normalise to numbers.
  const rows = raw.map((r) => ({
    route_id: r.route_id,
    lunch_subs: Number(r.lunch_subs),
    dinner_subs: Number(r.dinner_subs),
    lunch_skips: Number(r.lunch_skips),
    dinner_skips: Number(r.dinner_skips),
  }));

  const lunch = { subscribed: 0, skipped: 0, count: 0 };
  const dinner = { subscribed: 0, skipped: 0, count: 0 };
  const byRoute = routes.map((route) => {
    const r = rows.find((x) => x.route_id === route.id);
    const l = r ? r.lunch_subs - r.lunch_skips : 0;
    const dn = r ? r.dinner_subs - r.dinner_skips : 0;
    if (r) {
      lunch.subscribed += r.lunch_subs;
      lunch.skipped += r.lunch_skips;
      dinner.subscribed += r.dinner_subs;
      dinner.skipped += r.dinner_skips;
    }
    return { route, lunch: l, dinner: dn };
  });
  lunch.count = lunch.subscribed - lunch.skipped;
  dinner.count = dinner.subscribed - dinner.skipped;
  return { date, lunch, dinner, byRoute };
}

/** Who skipped on a date (for the dashboard list). */
export async function skippersOn(date: string): Promise<{ name: string; meal: Meal; created_at: string }[]> {
  const rows = await q<{ meal: Meal; created_at: string; customers: { name: string } }[]>(
    db()
      .from("skips")
      .select("meal, created_at, customers!inner(name, active)")
      .eq("date", date)
      .eq("customers.active", 1)
      .order("created_at", { ascending: false }),
  );
  return rows.map((r) => ({ name: r.customers.name, meal: r.meal, created_at: r.created_at }));
}

// ------------------------------------------------------------------ route sheet

export type Stop = {
  id: number;
  name: string;
  phone: string;
  address: string;
  stop_order: number;
  veg_note: string;
  skipped: boolean;
};

export async function routeSheet(date: string, meal: Meal): Promise<{ route: Route; stops: Stop[]; deliver: number }[]> {
  const [routes, rows] = await Promise.all([
    getRoutes(),
    q<(Stop & { route_id: number })[]>(db().rpc("route_sheet", { p_date: date, p_meal: meal })),
  ]);
  return routes.map((route) => {
    const stops: Stop[] = rows
      .filter((r) => r.route_id === route.id)
      .map((r) => ({ id: r.id, name: r.name, phone: r.phone, address: r.address, stop_order: r.stop_order, veg_note: r.veg_note, skipped: !!r.skipped }));
    return { route, stops, deliver: stops.filter((s) => !s.skipped).length };
  });
}

// ------------------------------------------------------------------ billing

export type Bill = {
  customerId: number;
  name: string;
  phone: string;
  token: string;
  lang: "en" | "hi";
  month: string;
  days: number;
  lunches: number;
  dinners: number;
  skippedLunch: number;
  skippedDinner: number;
  amount: number;
  paid: boolean;
  paidAt: string | null;
  upi: string;
  whatsapp: string;
};

export function upiLink(cook: Cook, amount: number, note: string): string {
  const q = new URLSearchParams({ pa: cook.upi_id, pn: cook.business_name, am: amount.toFixed(2), cu: "INR", tn: note });
  return `upi://pay?${q.toString().replace(/\+/g, "%20")}`;
}

export function whatsappLink(phone: string, text: string): string {
  const p = phone.replace(/\D/g, "");
  return `https://wa.me/${p.length === 10 ? "91" + p : p}?text=${encodeURIComponent(text)}`;
}

/** Public origin for links sent to customers. Set APP_ORIGIN when deployed; otherwise the request's host is used. */
export function appOrigin(request?: Request): string {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN;
  if (request) {
    const h = request.headers;
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) return `${h.get("x-forwarded-proto") ?? "http"}://${host}`;
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

function billMessage(cook: Cook, b: Omit<Bill, "whatsapp">, origin: string): string {
  const monthLabel = formatMonth(b.month, b.lang);
  const link = `${origin}/c/${b.token}`;
  if (b.lang === "hi") {
    return [
      `नमस्ते ${b.name} जी 🙏`,
      `${cook.business_name} — ${monthLabel} का बिल`,
      `लंच: ${b.lunches} × ₹${cook.price_lunch}` + (b.dinners ? `\nडिनर: ${b.dinners} × ₹${cook.price_dinner}` : ""),
      `कुल: ₹${b.amount}`,
      `UPI से भुगतान करें: ${cook.upi_id}`,
      `बिल और QR देखें: ${link}`,
    ].join("\n");
  }
  return [
    `Hi ${b.name} 🙏`,
    `${cook.business_name} — bill for ${monthLabel}`,
    `Lunch: ${b.lunches} × ₹${cook.price_lunch}` + (b.dinners ? `\nDinner: ${b.dinners} × ₹${cook.price_dinner}` : ""),
    `Total: ₹${b.amount}`,
    `Pay by UPI: ${cook.upi_id}`,
    `View bill & QR: ${link}`,
  ].join("\n");
}

type Payment = { customer_id: number; amount: number; paid_at: string };

/** Pure bill calculation from pre-fetched skip counts (counted from the customer's start date) and payment. */
function computeBill(cook: Cook, c: Customer, month: string, origin: string, sk: { lunch: number; dinner: number }, pay: Payment | undefined): Bill {
  const { first, last } = monthBounds(month);
  const from = c.start_date > first ? c.start_date : first;
  const days = from > last ? 0 : dateRange(from, last).length;
  const skippedLunch = c.lunch ? sk.lunch : 0;
  const skippedDinner = c.dinner ? sk.dinner : 0;
  const lunches = c.lunch ? days - skippedLunch : 0;
  const dinners = c.dinner ? days - skippedDinner : 0;
  const amount = lunches * cook.price_lunch + dinners * cook.price_dinner;
  const base = {
    customerId: c.id,
    name: c.name,
    phone: c.phone,
    token: c.token,
    lang: c.lang,
    month,
    days,
    lunches,
    dinners,
    skippedLunch,
    skippedDinner,
    amount,
    paid: !!pay,
    paidAt: pay?.paid_at ?? null,
    upi: upiLink(cook, amount, `${cook.business_name} ${month} ${c.name}`.slice(0, 60)),
  };
  return { ...base, whatsapp: whatsappLink(c.phone, billMessage(cook, base, origin)) };
}

export async function billsFor(month: string, origin = appOrigin()): Promise<Bill[]> {
  const { first, last } = monthBounds(month);
  const [cook, customers, counts, payments] = await Promise.all([
    getCook(),
    listCustomers(true),
    q<{ customer_id: number; meal: Meal; n: number | string }[]>(db().rpc("skip_counts", { p_from: first, p_to: last })),
    q<Payment[]>(db().from("payments").select("customer_id, amount, paid_at").eq("month", month)),
  ]);
  const skipsOf = (id: number) => ({
    lunch: Number(counts.find((r) => r.customer_id === id && r.meal === "lunch")?.n ?? 0),
    dinner: Number(counts.find((r) => r.customer_id === id && r.meal === "dinner")?.n ?? 0),
  });
  return customers
    .filter((c) => c.start_date <= last)
    .map((c) => computeBill(cook, c, month, origin, skipsOf(c.id), payments.find((p) => p.customer_id === c.id)))
    .filter((b) => b.days > 0 && (b.lunches + b.dinners > 0 || b.paid));
}

export async function billFor(c: Customer, month: string, origin = appOrigin(), cookIn?: Cook): Promise<Bill> {
  const { first, last } = monthBounds(month);
  const from = c.start_date > first ? c.start_date : first;
  const [cook, skips, pay] = await Promise.all([
    cookIn ?? getCook(),
    q<{ meal: Meal }[]>(db().from("skips").select("meal").eq("customer_id", c.id).gte("date", from).lte("date", last)),
    q<Payment | null>(db().from("payments").select("customer_id, amount, paid_at").eq("customer_id", c.id).eq("month", month).maybeSingle()),
  ]);
  const sk = { lunch: skips.filter((s) => s.meal === "lunch").length, dinner: skips.filter((s) => s.meal === "dinner").length };
  return computeBill(cook, c, month, origin, sk, pay ?? undefined);
}

export async function setPaid(customerId: number, month: string, paid: boolean) {
  const c = await getCustomer(customerId);
  if (!c) return;
  if (paid) {
    const bill = await billFor(c, month);
    await q(
      db().from("payments").upsert({ customer_id: customerId, month, amount: bill.amount, paid_at: nowIST() }, { onConflict: "customer_id,month" }),
    );
  } else {
    await q(db().from("payments").delete().eq("customer_id", customerId).eq("month", month));
  }
  await publish({ kind: "payment", customerName: c.name, at: nowIST() });
}
