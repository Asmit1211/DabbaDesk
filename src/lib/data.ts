import "server-only";
import { db, newToken } from "./db";
import { publish } from "./events";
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

export function getCook(): Cook {
  return db()
    .prepare("SELECT name, business_name, phone, upi_id, price_lunch, price_dinner, cutoff_hour FROM cook WHERE id = 1")
    .get() as Cook;
}

export function checkPin(pin: string): boolean {
  const row = db().prepare("SELECT pin FROM cook WHERE id = 1").get() as { pin: string };
  return row.pin === pin;
}

export function updateCook(patch: Partial<Cook & { pin: string }>) {
  const allowed = ["name", "business_name", "phone", "upi_id", "price_lunch", "price_dinner", "cutoff_hour", "pin"] as const;
  for (const key of allowed) {
    if (patch[key] !== undefined) db().prepare(`UPDATE cook SET ${key} = ? WHERE id = 1`).run(patch[key] as string | number);
  }
  publish({ kind: "settings", at: nowIST() });
}

export function getRoutes(): Route[] {
  return db().prepare("SELECT * FROM routes ORDER BY id").all() as Route[];
}

export function listCustomers(includeInactive = false): Customer[] {
  return db()
    .prepare(`SELECT * FROM customers ${includeInactive ? "" : "WHERE active = 1"} ORDER BY route_id, stop_order, name`)
    .all() as Customer[];
}

export function getCustomerByToken(token: string): Customer | undefined {
  return db().prepare("SELECT * FROM customers WHERE token = ?").get(token) as Customer | undefined;
}

export function getCustomer(id: number): Customer | undefined {
  return db().prepare("SELECT * FROM customers WHERE id = ?").get(id) as Customer | undefined;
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

export function createCustomer(input: CustomerInput): Customer {
  const d = db();
  const max = d.prepare("SELECT COALESCE(MAX(stop_order), 0) AS m FROM customers WHERE route_id = ?").get(input.route_id) as { m: number };
  const res = d
    .prepare(
      `INSERT INTO customers (token, name, phone, address, route_id, stop_order, lunch, dinner, veg_note, lang, start_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      newToken(),
      input.name.trim(),
      input.phone.replace(/\D/g, "").slice(-10),
      input.address.trim(),
      input.route_id,
      max.m + 1,
      input.lunch ? 1 : 0,
      input.dinner ? 1 : 0,
      input.veg_note?.trim() ?? "",
      input.lang ?? "en",
      input.start_date ?? addDays(todayIST(), 1),
      nowIST(),
    );
  const c = getCustomer(Number(res.lastInsertRowid))!;
  publish({ kind: "customer", customerName: c.name, at: nowIST() });
  return c;
}

export function updateCustomer(id: number, patch: Partial<CustomerInput & { active: boolean; stop_order: number }>) {
  const d = db();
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
  for (const [k, v] of Object.entries(map)) {
    if (v !== undefined) d.prepare(`UPDATE customers SET ${k} = ? WHERE id = ?`).run(v as string | number, id);
  }
  publish({ kind: "customer", customerName: getCustomer(id)?.name, at: nowIST() });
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

export function skipsFor(customerId: number, from: string, to: string): Set<string> {
  const rows = db()
    .prepare("SELECT date, meal FROM skips WHERE customer_id = ? AND date BETWEEN ? AND ?")
    .all(customerId, from, to) as { date: string; meal: Meal }[];
  return new Set(rows.map((r) => `${r.date}|${r.meal}`));
}

export type SkipResult = { ok: true } | { ok: false; error: "locked" | "not_subscribed" | "before_start" };

export function setSkip(customer: Customer, date: string, meal: Meal, skip: boolean): SkipResult {
  const cook = getCook();
  if (!editable(date, cook.cutoff_hour)) return { ok: false, error: "locked" };
  if (!customer[meal]) return { ok: false, error: "not_subscribed" };
  if (date < customer.start_date) return { ok: false, error: "before_start" };
  const d = db();
  const at = nowIST();
  if (skip) {
    const res = d.prepare("INSERT OR IGNORE INTO skips (customer_id, date, meal, created_at) VALUES (?, ?, ?, ?)").run(customer.id, date, meal, at);
    if (res.changes) logActivity("skip", customer, date, meal, at);
  } else {
    const res = d.prepare("DELETE FROM skips WHERE customer_id = ? AND date = ? AND meal = ?").run(customer.id, date, meal);
    if (res.changes) logActivity("unskip", customer, date, meal, at);
  }
  return { ok: true };
}

/** Skip every subscribed meal in a range (vacation / going home). Locked days are left alone. */
export function skipRange(customer: Customer, from: string, to: string): number {
  let n = 0;
  for (const date of dateRange(from, to).slice(0, 62)) {
    for (const meal of MEALS) {
      if (customer[meal] && setSkip(customer, date, meal, true).ok) n++;
    }
  }
  return n;
}

function logActivity(kind: "skip" | "unskip", c: Customer, date: string, meal: Meal, at: string) {
  db().prepare("INSERT INTO activity (kind, customer_id, date, meal, created_at) VALUES (?, ?, ?, ?, ?)").run(kind, c.id, date, meal, at);
  publish({ kind, customerName: c.name, date, meal, at });
}

export type Activity = { id: number; kind: string; name: string; date: string; meal: Meal; created_at: string };

export function recentActivity(limit = 12): Activity[] {
  return db()
    .prepare(
      `SELECT a.id, a.kind, c.name, a.date, a.meal, a.created_at FROM activity a
       JOIN customers c ON c.id = a.customer_id ORDER BY a.id DESC LIMIT ?`,
    )
    .all(limit) as Activity[];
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
export function countsFor(date: string): DayCounts {
  const d = db();
  const routes = getRoutes();
  const rows = d
    .prepare(
      `SELECT c.route_id,
              SUM(c.lunch)  AS lunch_subs,
              SUM(c.dinner) AS dinner_subs,
              SUM(CASE WHEN c.lunch  = 1 AND EXISTS (SELECT 1 FROM skips s WHERE s.customer_id = c.id AND s.date = ? AND s.meal = 'lunch')  THEN 1 ELSE 0 END) AS lunch_skips,
              SUM(CASE WHEN c.dinner = 1 AND EXISTS (SELECT 1 FROM skips s WHERE s.customer_id = c.id AND s.date = ? AND s.meal = 'dinner') THEN 1 ELSE 0 END) AS dinner_skips
       FROM customers c
       WHERE c.active = 1 AND c.start_date <= ?
       GROUP BY c.route_id`,
    )
    .all(date, date, date) as { route_id: number; lunch_subs: number; dinner_subs: number; lunch_skips: number; dinner_skips: number }[];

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
export function skippersOn(date: string): { name: string; meal: Meal; created_at: string }[] {
  return db()
    .prepare(
      `SELECT c.name, s.meal, s.created_at FROM skips s JOIN customers c ON c.id = s.customer_id
       WHERE s.date = ? AND c.active = 1 ORDER BY s.created_at DESC`,
    )
    .all(date) as { name: string; meal: Meal; created_at: string }[];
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

export function routeSheet(date: string, meal: Meal): { route: Route; stops: Stop[]; deliver: number }[] {
  const d = db();
  const rows = d
    .prepare(
      `SELECT c.id, c.name, c.phone, c.address, c.stop_order, c.veg_note, c.route_id,
              EXISTS (SELECT 1 FROM skips s WHERE s.customer_id = c.id AND s.date = ? AND s.meal = ?) AS skipped
       FROM customers c
       WHERE c.active = 1 AND c.start_date <= ? AND c.${meal === "lunch" ? "lunch" : "dinner"} = 1
       ORDER BY c.route_id, c.stop_order`,
    )
    .all(date, meal, date) as (Omit<Stop, "skipped"> & { route_id: number; skipped: number })[];
  return getRoutes().map((route) => {
    const stops = rows.filter((r) => r.route_id === route.id).map((r) => ({ ...r, skipped: !!r.skipped }));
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

function computeBill(cook: Cook, c: Customer, month: string, origin: string): Bill {
  const { first, last } = monthBounds(month);
  const from = c.start_date > first ? c.start_date : first;
  const days = from > last ? 0 : dateRange(from, last).length;
  const sk = db()
    .prepare("SELECT meal, COUNT(*) AS n FROM skips WHERE customer_id = ? AND date BETWEEN ? AND ? GROUP BY meal")
    .all(c.id, from, last) as { meal: Meal; n: number }[];
  const skippedLunch = c.lunch ? (sk.find((s) => s.meal === "lunch")?.n ?? 0) : 0;
  const skippedDinner = c.dinner ? (sk.find((s) => s.meal === "dinner")?.n ?? 0) : 0;
  const lunches = c.lunch ? days - skippedLunch : 0;
  const dinners = c.dinner ? days - skippedDinner : 0;
  const amount = lunches * cook.price_lunch + dinners * cook.price_dinner;
  const pay = db().prepare("SELECT amount, paid_at FROM payments WHERE customer_id = ? AND month = ?").get(c.id, month) as
    | { amount: number; paid_at: string }
    | undefined;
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

export function billsFor(month: string, origin = appOrigin()): Bill[] {
  const cook = getCook();
  const { last } = monthBounds(month);
  return listCustomers(true)
    .filter((c) => c.start_date <= last)
    .map((c) => computeBill(cook, c, month, origin))
    .filter((b) => b.days > 0 && (b.lunches + b.dinners > 0 || b.paid));
}

export function billFor(c: Customer, month: string, origin = appOrigin()): Bill {
  return computeBill(getCook(), c, month, origin);
}

export function setPaid(customerId: number, month: string, paid: boolean) {
  const c = getCustomer(customerId);
  if (!c) return;
  if (paid) {
    const bill = billFor(c, month);
    db()
      .prepare("INSERT OR REPLACE INTO payments (customer_id, month, amount, paid_at) VALUES (?, ?, ?, ?)")
      .run(customerId, month, bill.amount, nowIST());
  } else {
    db().prepare("DELETE FROM payments WHERE customer_id = ? AND month = ?").run(customerId, month);
  }
  publish({ kind: "payment", customerName: c.name, at: nowIST() });
}
