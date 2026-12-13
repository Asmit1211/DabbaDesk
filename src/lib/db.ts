import "server-only";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { addDays, addMonths, currentMonthIST, dateRange, monthBounds, nowIST, todayIST } from "./time";

// Point DABBA_DATA_DIR at a persistent volume in production (e.g. /data).
const DATA_DIR = process.env.DABBA_DATA_DIR ? path.resolve(process.env.DABBA_DATA_DIR) : path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "dabbadesk.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS cook (
  id            INTEGER PRIMARY KEY CHECK (id = 1),
  name          TEXT NOT NULL,
  business_name TEXT NOT NULL,
  phone         TEXT NOT NULL,
  upi_id        TEXT NOT NULL,
  pin           TEXT NOT NULL,
  price_lunch   INTEGER NOT NULL,
  price_dinner  INTEGER NOT NULL,
  cutoff_hour   INTEGER NOT NULL DEFAULT 22   -- IST hour after which tomorrow is locked
);

CREATE TABLE IF NOT EXISTS routes (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  name_hi    TEXT NOT NULL,
  color      TEXT NOT NULL,
  rider      TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS customers (
  id          INTEGER PRIMARY KEY,
  token       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL,
  address     TEXT NOT NULL,
  route_id    INTEGER NOT NULL REFERENCES routes(id),
  stop_order  INTEGER NOT NULL DEFAULT 0,
  lunch       INTEGER NOT NULL DEFAULT 1,
  dinner      INTEGER NOT NULL DEFAULT 0,
  veg_note    TEXT NOT NULL DEFAULT '',
  lang        TEXT NOT NULL DEFAULT 'en',
  active      INTEGER NOT NULL DEFAULT 1,
  start_date  TEXT NOT NULL,              -- IST date YYYY-MM-DD
  created_at  TEXT NOT NULL               -- IST timestamp +05:30
);

CREATE TABLE IF NOT EXISTS skips (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  date        TEXT NOT NULL,              -- IST date YYYY-MM-DD
  meal        TEXT NOT NULL CHECK (meal IN ('lunch','dinner')),
  created_at  TEXT NOT NULL,              -- IST timestamp +05:30
  UNIQUE (customer_id, date, meal)
);
CREATE INDEX IF NOT EXISTS skips_date ON skips(date, meal);

CREATE TABLE IF NOT EXISTS payments (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  month       TEXT NOT NULL,              -- IST month YYYY-MM
  amount      INTEGER NOT NULL,
  paid_at     TEXT NOT NULL,              -- IST timestamp +05:30
  UNIQUE (customer_id, month)
);

CREATE TABLE IF NOT EXISTS activity (
  id          INTEGER PRIMARY KEY,
  kind        TEXT NOT NULL,
  customer_id INTEGER,
  date        TEXT,
  meal        TEXT,
  created_at  TEXT NOT NULL               -- IST timestamp +05:30
);

CREATE TABLE IF NOT EXISTS menu (
  date   TEXT NOT NULL,                   -- IST date YYYY-MM-DD
  meal   TEXT NOT NULL,
  dishes TEXT NOT NULL,                   -- JSON array of dish ids
  PRIMARY KEY (date, meal)
);
`;

declare global {
  var __dabbaDb: DatabaseSync | undefined;
}

export function db(): DatabaseSync {
  if (!globalThis.__dabbaDb) {
    mkdirSync(DATA_DIR, { recursive: true });
    const d = new DatabaseSync(DB_FILE);
    d.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
    d.exec(SCHEMA);
    const row = d.prepare("SELECT COUNT(*) AS n FROM cook").get() as { n: number };
    if (row.n === 0) seed(d);
    globalThis.__dabbaDb = d;
  }
  return globalThis.__dabbaDb;
}

export function newToken(): string {
  return randomBytes(6).toString("base64url");
}

/** Wipe everything and re-seed (used by the demo reset). */
export function reseed() {
  const d = db();
  d.exec("DELETE FROM activity; DELETE FROM payments; DELETE FROM skips; DELETE FROM menu; DELETE FROM customers; DELETE FROM routes; DELETE FROM cook;");
  seed(d);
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

function seed(d: DatabaseSync) {
  const rand = rng(20261208);
  const today = todayIST();
  const created = nowIST();

  d.prepare(
    `INSERT INTO cook (id, name, business_name, phone, upi_id, pin, price_lunch, price_dinner, cutoff_hour)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run("Sunita Kulkarni", "Sunita's Ghar Ka Khana", "9822012345", "sunitakitchen@okaxis", initialPin(), 80, 90, 22);

  const insRoute = d.prepare("INSERT INTO routes (id, name, name_hi, color, rider) VALUES (?, ?, ?, ?, ?)");
  ROUTES.forEach((r, i) => insRoute.run(i + 1, r.name, r.name_hi, r.color, r.rider));

  const prevMonth = addMonths(currentMonthIST(), -1);
  const { first: prevFirst, last: prevLast } = monthBounds(prevMonth);

  const insCust = d.prepare(
    `INSERT INTO customers (token, name, phone, address, route_id, stop_order, lunch, dinner, veg_note, lang, start_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const stopCounter = [0, 0, 0];
  const ids: { id: number; dinner: boolean; start: string }[] = [];

  PEOPLE.forEach(([name, address, r], i) => {
    const token = i < 3 ? DEMO_TOKENS[i] : newToken();
    const phone = `98${String(20000000 + Math.floor(rand() * 79999999)).padStart(8, "0")}`;
    // Everyone takes lunch (that's the 40 in the demo); ~60% also take dinner.
    const dinner = rand() < 0.6 ? 1 : 0;
    const note = rand() < 0.15 ? (rand() < 0.5 ? "No onion-garlic" : "Less spicy") : "";
    const lang = rand() < 0.35 ? "hi" : "en";
    // Most joined before last month; a few joined mid-month.
    const start = rand() < 0.85 ? addDays(prevFirst, -Math.floor(rand() * 60) - 1) : addDays(prevFirst, Math.floor(rand() * 15));
    stopCounter[r] += 1;
    const res = insCust.run(token, name, phone, `${address}, Pune`, r + 1, stopCounter[r], 1, dinner, note, lang, start, created);
    ids.push({ id: Number(res.lastInsertRowid), dinner: !!dinner, start });
  });

  // Realistic skip history: from the first of last month up to yesterday.
  const insSkip = d.prepare("INSERT OR IGNORE INTO skips (customer_id, date, meal, created_at) VALUES (?, ?, ?, ?)");
  for (const c of ids) {
    for (const date of dateRange(prevFirst, addDays(today, -1))) {
      if (date < c.start) continue;
      if (rand() < 0.07) insSkip.run(c.id, date, "lunch", `${addDays(date, -1)}T20:15:00+05:30`);
      if (c.dinner && rand() < 0.09) insSkip.run(c.id, date, "dinner", `${addDays(date, -1)}T19:40:00+05:30`);
    }
  }
  // A few skips today so today's count isn't a round number. Tomorrow stays clean: 40 lunches.
  for (const idx of [8, 19, 33]) insSkip.run(ids[idx].id, today, "lunch", `${addDays(today, -1)}T21:05:00+05:30`);

  // ~70% have paid last month's bill.
  const insPay = d.prepare("INSERT INTO payments (customer_id, month, amount, paid_at) VALUES (?, ?, ?, ?)");
  for (const c of ids) {
    if (rand() < 0.7) {
      const amount = billAmount(d, c.id, prevMonth);
      const paidDay = addDays(prevLast, 1 + Math.floor(rand() * 5));
      if (paidDay <= today) insPay.run(c.id, prevMonth, amount, `${paidDay}T10:${String(10 + Math.floor(rand() * 49))}:00+05:30`);
    }
  }
}

/** Bill amount for one customer and month (used by the seed). Mirrors billing.ts. */
function billAmount(d: DatabaseSync, customerId: number, month: string): number {
  const cook = d.prepare("SELECT price_lunch, price_dinner FROM cook WHERE id = 1").get() as { price_lunch: number; price_dinner: number };
  const c = d.prepare("SELECT lunch, dinner, start_date FROM customers WHERE id = ?").get(customerId) as { lunch: number; dinner: number; start_date: string };
  const { first, last } = monthBounds(month);
  const from = c.start_date > first ? c.start_date : first;
  const days = from > last ? 0 : dateRange(from, last).length;
  const skipped = d.prepare("SELECT meal, COUNT(*) AS n FROM skips WHERE customer_id = ? AND date BETWEEN ? AND ? GROUP BY meal").all(customerId, first, last) as { meal: string; n: number }[];
  const sk = Object.fromEntries(skipped.map((s) => [s.meal, s.n]));
  const lunches = c.lunch ? days - (sk.lunch ?? 0) : 0;
  const dinners = c.dinner ? days - (sk.dinner ?? 0) : 0;
  return lunches * cook.price_lunch + dinners * cook.price_dinner;
}
