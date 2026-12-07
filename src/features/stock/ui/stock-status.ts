export type StatusTone = "ok" | "warn" | "bad" | "neutral";

export interface StockStatusInput {
  qty: number;
  thresholdQty: number;
  daysLeft: number | null;
  counted: boolean;
  onOrder: boolean;
  /** Settings: stock that lasts fewer days than this shows as Low. */
  warnDays?: number;
}

export function stockStatus(row: StockStatusInput): { tone: StatusTone; label: string } {
  if (!row.counted) return { tone: "neutral", label: "Not counted" };
  if (row.onOrder) return { tone: "ok", label: "On order" };
  if (row.qty <= 0) return { tone: "bad", label: "Out" };
  if (row.daysLeft !== null && row.daysLeft < 1) return { tone: "bad", label: "Out soon" };
  if (row.qty < row.thresholdQty) return { tone: "warn", label: "Low" };
  if (row.warnDays !== undefined && row.daysLeft !== null && row.daysLeft < row.warnDays) return { tone: "warn", label: "Low" };
  return { tone: "ok", label: "OK" };
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

export function matchesSearch(query: string, name: string, otherNames: string[]): boolean {
  const wanted = normalize(query);
  if (wanted === "") return true;
  return [name, ...otherNames].some((candidate) => normalize(candidate).includes(wanted));
}
