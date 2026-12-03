import type { ParsedLine } from "~/features/count/domain/types";
import { matchLines, type FindByAlias } from "~/features/count/application/match-lines";
import type { SaveDraft } from "~/features/count/application/record-count";
import type { NewDraft } from "~/features/stock/domain/types";

// Dates and times are stored in UTC but shown and reasoned about in the cafe's time zone
// (docs/REQUIREMENTS.md's constraints section). The skip check below must compare calendar
// dates as the shop sees them, not the raw UTC instant a count's `created_at` happens to carry
// — the shop is 10-11 hours ahead of UTC, so a UTC-instant comparison gets the calendar day wrong
// for roughly the first third of every Sydney day.
export const SYDNEY_TIME_ZONE = "Australia/Sydney";

/** The calendar date (`"YYYY-MM-DD"`) that a UTC instant falls on in Sydney. */
export function toSydneyDateString(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SYDNEY_TIME_ZONE }).format(date);
}

export async function recordInvoice(
  date: string,
  rawLines: ParsedLine[],
  findByAlias: FindByAlias,
  latestCountDates: Map<number, Date>,
  save: SaveDraft,
): Promise<NewDraft> {
  const matched = await matchLines(rawLines, findByAlias);
  const lines = matched.map((line) => ({
    ...line,
    // DR-32: a count already includes everything on hand as of the day it was taken, so an
    // invoice line is skipped when its item's latest count falls on or after the invoice's own
    // date (comparing Sydney calendar dates, both as "YYYY-MM-DD" strings, not UTC instants).
    skipped:
      line.stockItemId != null &&
      latestCountDates.has(line.stockItemId) &&
      date <= toSydneyDateString(latestCountDates.get(line.stockItemId)!),
  }));
  const draft: NewDraft = { id: crypto.randomUUID(), source: "invoice", date, lines };
  await save(draft);
  return draft;
}
