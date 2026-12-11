import "server-only";
import { billFor, countsFor, editable, getCook, getRoutes, recentActivity, skippersOn, skipsFor, type Customer, type Meal } from "./data";
import { addDays, addMonths, currentMonthIST, nowIST, todayIST } from "./time";

/** node:sqlite rows have a null prototype; React only passes plain objects to client components. */
function plain<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

export type MealState = "coming" | "skipped" | "na";
export type DayView = { date: string; editable: boolean; lunch: MealState; dinner: MealState };

export function customerView(c: Customer) {
  const cook = getCook();
  const today = todayIST();
  const tomorrow = addDays(today, 1);
  const end = addDays(today, 13);
  const skips = skipsFor(c.id, today, end);
  const state = (date: string, meal: Meal): MealState =>
    !c[meal] || date < c.start_date ? "na" : skips.has(`${date}|${meal}`) ? "skipped" : "coming";

  const days: DayView[] = [];
  for (let d = today; d <= end; d = addDays(d, 1)) {
    days.push({ date: d, editable: editable(d, cook.cutoff_hour), lunch: state(d, "lunch"), dinner: state(d, "dinner") });
  }

  const month = currentMonthIST();
  const prev = billFor(c, addMonths(month, -1));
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
    bill: billFor(c, month),
    prevBill: prev.days > 0 ? prev : null,
  });
}
export type CustomerView = ReturnType<typeof customerView>;

export function dashboardView() {
  const today = todayIST();
  const tomorrow = addDays(today, 1);
  const cook = getCook();
  return plain({
    cook: { name: cook.name, business_name: cook.business_name, cutoff_hour: cook.cutoff_hour },
    now: nowIST(),
    today: countsFor(today),
    tomorrow: countsFor(tomorrow),
    skippersToday: skippersOn(today),
    skippersTomorrow: skippersOn(tomorrow),
    activity: recentActivity(15),
    routes: getRoutes(),
  });
}
export type DashboardView = ReturnType<typeof dashboardView>;
