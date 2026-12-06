export type StockTone = "ok" | "warn" | "bad";

export function daysLeftTone(daysLeft: number | null): StockTone {
  return daysLeft !== null && daysLeft < 1 ? "bad" : "warn";
}

export function daysLeftLabel(daysLeft: number | null): string {
  if (daysLeft === null) return "Low";
  if (daysLeft < 1) return "Out soon";
  return `${Math.floor(daysLeft)}d left`;
}
