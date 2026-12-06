export type DeliveryMode = "none" | "days" | "every" | "any";

export interface DeliverySchedule {
  mode: DeliveryMode;
  /** 0 = Sunday. Used when mode is "days". */
  days: number[];
  /** Used when mode is "every". */
  every: number | null;
  /** Order this many days before the delivery. */
  leadDays: number;
}

export const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function weekday(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

/** The next `count` days a delivery can arrive if you order on `today` (YYYY-MM-DD). */
export function nextDeliveryDates(schedule: DeliverySchedule, today: string, count = 4): string[] {
  const earliest = addDays(today, Math.max(0, schedule.leadDays));
  const result: string[] = [];
  if (schedule.mode === "none") return result;
  if (schedule.mode === "every") {
    const step = Math.max(1, schedule.every ?? 1);
    for (let i = 0; result.length < count; i += step) result.push(addDays(earliest, i));
    return result;
  }
  for (let i = 0; result.length < count && i < 400; i++) {
    const day = addDays(earliest, i);
    if (schedule.mode === "any" || schedule.days.includes(weekday(day))) result.push(day);
  }
  return result;
}

export function describeSchedule(schedule: DeliverySchedule): string {
  const lead = schedule.leadDays === 0 ? "order the same day" : `order ${schedule.leadDays} day${schedule.leadDays === 1 ? "" : "s"} before`;
  if (schedule.mode === "none") return "No delivery days set yet";
  if (schedule.mode === "any") return `Delivers any day · ${lead}`;
  if (schedule.mode === "every") return `Delivers every ${schedule.every ?? 1} days · ${lead}`;
  const days = [...schedule.days].sort().map((day) => WEEKDAY_NAMES[day]).join(", ");
  return `Delivers ${days || "no days"} · ${lead}`;
}

/** "Thu 10 Dec" for a YYYY-MM-DD date. */
export function shortDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][date.getUTCMonth()];
  return `${WEEKDAY_NAMES[date.getUTCDay()]} ${date.getUTCDate()} ${month}`;
}
