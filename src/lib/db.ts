import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { addDays, addMonths, currentMonthIST, dateRange, monthBounds, nowIST, todayIST } from "./time";

// ------------------------------------------------------------------ client

function env(...names: string[]): string | undefined {
  for (const n of names) if (process.env[n]) return process.env[n];
  return undefined;
}

export function supabaseUrl(): string {
  const url = env("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL");
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set.");
  return url;
}

/** Browser-safe key, handed to the cook's dashboard for Realtime only (RLS blocks all table access). */
export function supabasePublicKey(): string {
  const key = env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_ANON_KEY");
  if (!key) throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY) is not set.");
  return key;
}

declare global {
  var __dabbaDb: SupabaseClient | undefined;
}

/** Server-side Supabase client with the secret key. Never import this from client code. */
export function db(): SupabaseClient {
  if (!globalThis.__dabbaDb) {
    const key = env("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY");
    if (!key) throw new Error("SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) is not set.");
    globalThis.__dabbaDb = createClient(supabaseUrl(), key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return globalThis.__dabbaDb;
}

/**
 * Await a Supabase query and throw on error, so failures surface as 500s instead of silent empty data.
 * The row type is given by the caller (there are no generated DB types); many-to-one embeds come back as objects.
 */
export async function q<T = unknown>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`Supabase: ${error.message}`);
  return data as T;
}

export function newToken(): string {
  return randomBytes(6).toString("base64url");
}

// ------------------------------------------------------------------ cook row (+ first-run seed)

export type CookRow = {
  id: 1;
  name: string;
  business_name: string;
  phone: string;
  upi_id: string;
  pin: string;
  price_lunch: number;
  price_dinner: number;
  cutoff_hour: number;
};

/** The single cook row. Seeds the demo kitchen the first time the database is used. */
export async function cookRow(): Promise<CookRow> {
  const read = () => q<CookRow | null>(db().from("cook").select("*").eq("id", 1).maybeSingle());
  const row = await read();
  if (row) return row;
  await seed();
  const seeded = await read();
  if (!seeded) throw new Error("Seeding the cook row failed.");
  return seeded;
}

// ---------------------------------------------------------------- seed data

/** Deterministic PRNG so the seeded month looks the same on every machine. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const ROUTES = [
  { name: "Kothrud", name_hi: "कोथरूड", color: "#e07a2f", rider: "Santosh" },
  { name: "Karve Nagar", name_hi: "कर्वे नगर", color: "#2f8f5b", rider: "Imran" },
  { name: "Erandwane", name_hi: "एरंडवणे", color: "#3b6fd1", rider: "Ganesh" },
];

// [name, street address, route index]
const PEOPLE: [string, string, number][] = [
  ["Priya Sharma", "B-204, Shivtirth Nagar, Paud Road", 0],
  ["Rahul Verma", "Flat 12, Mayur Colony", 0],
  ["Anjali Deshmukh", "7, Bhusari Colony", 0],
  ["Amit Kulkarni", "C-3, Ideal Colony", 0],
  ["Sneha Joshi", "401, Sahyadri Apts, Karishma Society", 0],
  ["Rohan Patil", "Room 5, Shree Hostel, Dahanukar Colony", 0],
  ["Kavya Iyer", "A-11, Gandhi Bhavan Road", 0],
  ["Vikram Singh", "PG near Kothrud Depot", 0],
  ["Neha Gupta", "302, Lokmanya Colony", 0],
  ["Arjun Nair", "16, Mahatma Society", 0],
  ["Pooja Bhosale", "B-7, Ashish Garden", 0],
  ["Siddharth Rao", "Flat 9, Vanaz Corner", 0],
  ["Meera Pillai", "204, Jai Bhavani Nagar", 0],
  ["Aditya Jadhav", "2nd floor, Hingne Home Colony", 1],
  ["Shruti Apte", "A-5, Karve Nagar Housing", 1],
  ["Karan Mehta", "Room 12, Nav Sahyadri Hostel", 1],
  ["Divya Gokhale", "11, Kakade City", 1],
  ["Harsh Pandey", "PG, Warje Bridge Lane 2", 1],
  ["Ishita Bansal", "C-102, Alankar Society", 1],
  ["Manish Tiwari", "45, Hingne Khurd", 1],
  ["Ritika Shinde", "B-18, Tilak Nagar", 1],
  ["Nikhil Chavan", "3, Gananjay Society", 1],
  ["Aarti Kale", "D-6, Panchavati Society", 1],
  ["Yash Agarwal", "Flat 21, Anand Park", 1],
  ["Sakshi More", "601, Sai Paradise", 1],
  ["Tanmay Dixit", "7, Shivneri Colony", 1],
  ["Gauri Pawar", "B-1, Kalpataru Apts, Law College Road", 2],
  ["Abhishek Mishra", "Room 3, FC Road Boys Hostel", 2],
  ["Nandini Kapoor", "502, Prabhat Road Lane 4", 2],
  ["Sahil Khan", "12, Bhandarkar Road", 2],
  ["Tejal Wagh", "A-9, Deccan Gymkhana", 2],
  ["Varun Reddy", "PG, Kamla Nehru Park Lane", 2],
  ["Ankita Sawant", "3rd floor, Mehendale Garage Rd", 2],
  ["Kunal Bhatt", "B-14, Damle Path", 2],
  ["Riya Malhotra", "701, Kanchan Galli", 2],
  ["Omkar Gaikwad", "5, Shiroli Society", 2],
  ["Swati Naik", "C-8, Pathak Baug", 2],
  ["Pranav Saxena", "Flat 4, Erandwane Gaothan", 2],
  ["Bhavna Thakur", "201, Model Colony Lane 3", 2],
  ["Deepak Yadav", "B-22, Happy Colony", 2],
];

/** The three customers used in the live demo, with readable links. */
export const DEMO_TOKENS = ["priya-demo", "rahul-demo", "anjali-demo"];

/** First-run cook PIN: DABBA_COOK_PIN if it is 4 digits, else the demo PIN 1234 (change it under Settings). */
function initialPin(): string {
  const pin = process.env.DABBA_COOK_PIN;
  return pin && /^\d{4}$/.test(pin) ? pin : "1234";
}

const PRICE_LUNCH = 80;
const PRICE_DINNER = 90;

type SeedSkip = { customer_id: number; date: string; meal: "lunch" | "dinner"; created_at: string };

async function insertChunks(table: string, rows: object[], size = 500) {
  for (let i = 0; i < rows.length; i += size) await q(db().from(table).insert(rows.slice(i, i + size)));
}

/**
 * Seed the demo kitchen. Safe under concurrent first requests: only the request
 * that manages to create the cook row goes on to insert everything else.
 */
async function seed() {
  const created = nowIST();
  const claimed = await q<{ id: number }[]>(
    db()
      .from("cook")
      .upsert(
        {
          id: 1,
          name: "Sunita Kulkarni",
          business_name: "Sunita's Ghar Ka Khana",
          phone: "9822012345",
          upi_id: "sunitakitchen@okaxis",
          pin: initialPin(),
          price_lunch: PRICE_LUNCH,
          price_dinner: PRICE_DINNER,
          cutoff_hour: 22,
        },
        { onConflict: "id", ignoreDuplicates: true },
      )
      .select("id"),
  );
  if (!claimed.length) return; // another request is seeding (or already did)

  const rand = rng(20261208);
  const today = todayIST();

  await q(db().from("routes").upsert(ROUTES.map((r, i) => ({ id: i + 1, ...r })), { onConflict: "id", ignoreDuplicates: true }));

  const prevMonth = addMonths(currentMonthIST(), -1);
  const { first: prevFirst, last: prevLast } = monthBounds(prevMonth);

  const stopCounter = [0, 0, 0];
  const people = PEOPLE.map(([name, address, r], i) => {
    const token = i < 3 ? DEMO_TOKENS[i] : newToken();
    const phone = `98${String(20000000 + Math.floor(rand() * 79999999)).padStart(8, "0")}`;
    // Everyone takes lunch (that's the 40 in the demo); ~60% also take dinner.
    const dinner = rand() < 0.6 ? 1 : 0;
    const note = rand() < 0.15 ? (rand() < 0.5 ? "No onion-garlic" : "Less spicy") : "";
    const lang = rand() < 0.35 ? "hi" : "en";
    // Most joined before last month; a few joined mid-month.
    const start = rand() < 0.85 ? addDays(prevFirst, -Math.floor(rand() * 60) - 1) : addDays(prevFirst, Math.floor(rand() * 15));
    stopCounter[r] += 1;
    return {
      token,
      name,
      phone,
      address: `${address}, Pune`,
      route_id: r + 1,
      stop_order: stopCounter[r],
      lunch: 1,
      dinner,
      veg_note: note,
      lang,
      start_date: start,
      created_at: created,
    };
  });
  const inserted = await q<{ id: number; token: string }[]>(db().from("customers").insert(people).select("id, token"));
  const idOf = new Map(inserted.map((c) => [c.token, c.id]));
  const ids = people.map((p) => ({ id: idOf.get(p.token)!, dinner: !!p.dinner, start: p.start_date }));

  // Realistic skip history: from the first of last month up to yesterday.
  const skips: SeedSkip[] = [];
  for (const c of ids) {
    for (const date of dateRange(prevFirst, addDays(today, -1))) {
      if (date < c.start) continue;
      if (rand() < 0.07) skips.push({ customer_id: c.id, date, meal: "lunch", created_at: `${addDays(date, -1)}T20:15:00+05:30` });
      if (c.dinner && rand() < 0.09) skips.push({ customer_id: c.id, date, meal: "dinner", created_at: `${addDays(date, -1)}T19:40:00+05:30` });
    }
  }
  // A few skips today so today's count isn't a round number. Tomorrow stays clean: 40 lunches.
  for (const idx of [8, 19, 33]) skips.push({ customer_id: ids[idx].id, date: today, meal: "lunch", created_at: `${addDays(today, -1)}T21:05:00+05:30` });
  await insertChunks("skips", skips);

  // ~70% have paid last month's bill.
  const payments: object[] = [];
  for (const c of ids) {
    if (rand() < 0.7) {
      const amount = seedBillAmount(c, skips, prevMonth);
      const paidDay = addDays(prevLast, 1 + Math.floor(rand() * 5));
      if (paidDay <= today) payments.push({ customer_id: c.id, month: prevMonth, amount, paid_at: `${paidDay}T10:${String(10 + Math.floor(rand() * 49))}:00+05:30` });
    }
  }
  await insertChunks("payments", payments);
}

/** Bill amount for one seeded customer and month, computed from the in-memory seed. Mirrors computeBill in data.ts. */
function seedBillAmount(c: { id: number; dinner: boolean; start: string }, skips: SeedSkip[], month: string): number {
  const { first, last } = monthBounds(month);
  const from = c.start > first ? c.start : first;
  const days = from > last ? 0 : dateRange(from, last).length;
  const mine = skips.filter((s) => s.customer_id === c.id && s.date >= first && s.date <= last);
  const lunches = days - mine.filter((s) => s.meal === "lunch").length;
  const dinners = c.dinner ? days - mine.filter((s) => s.meal === "dinner").length : 0;
  return lunches * PRICE_LUNCH + dinners * PRICE_DINNER;
}
