import "server-only";
import { billFor, countsFor, editable, getCook, getRoutes, recentActivity, skippersOn, skipsFor, type Customer, type Meal } from "./data";
import { addDays, addMonths, currentMonthIST, nowIST, todayIST } from "./time";

/** React only passes plain JSON-safe objects to client components. */
function plain<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

export type MealState = "coming" | "skipped" | "na";
export type DayView = { date: string; editable: boolean; lunch: MealState; dinner: MealState };

export async function customerView(c: Customer) {
  const today = todayIST();
  const tomorrow = addDays(today, 1);
  const end = addDays(today, 13);
  const month = currentMonthIST();
  const cook = await getCook();
  const [skips, bill, prev] = await Promise.all([
    skipsFor(c.id, today, end),
    billFor(c, month, undefined, cook),
    billFor(c, addMonths(month, -1), undefined, cook),
  ]);
  const state = (date: string, meal: Meal): MealState =>
    !c[meal] || date < c.start_date ? "na" : skips.has(`${date}|${meal}`) ? "skipped" : "coming";

  const days: DayView[] = [];
  for (let d = today; d <= end; d = addDays(d, 1)) {
    days.push({ date: d, editable: editable(d, cook.cutoff_hour), lunch: state(d, "lunch"), dinner: state(d, "dinner") });
  }

  return plain({
    customer: { name: c.name, token: c.token, lang: c.lang, lunch: !!c.lunch, dinner: !!c.dinner, active: !!c.active },
    cook: {
      business_name: cook.business_name,
      name: cook.name,
      phone: cook.phone,
      cutoff_hour: cook.cutoff_hour,
      price_lunch: cook.price_lunch,
      price_dinner: cook.price_dinner,
    },
    today,
    tomorrow,
    now: nowIST(),
    days,
    bill,
    prevBill: prev.days > 0 ? prev : null,
  });
}
export type CustomerView = Awaited<ReturnType<typeof customerView>>;

export async function dashboardView() {
  const today = todayIST();
  const tomorrow = addDays(today, 1);
  const [cook, routes] = await Promise.all([getCook(), getRoutes()]);
  const [todayCounts, tomorrowCounts, skippersToday, skippersTomorrow, activity] = await Promise.all([
    countsFor(today, routes),
    countsFor(tomorrow, routes),
    skippersOn(today),
    skippersOn(tomorrow),
    recentActivity(15),
  ]);
  return plain({
    cook: { name: cook.name, business_name: cook.business_name, cutoff_hour: cook.cutoff_hour },
    now: nowIST(),
    today: todayCounts,
    tomorrow: tomorrowCounts,
    skippersToday,
    skippersTomorrow,
    activity,
    routes,
  });
}
export type DashboardView = Awaited<ReturnType<typeof dashboardView>>;
