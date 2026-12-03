import type { ParsedLine } from "~/features/count/domain/types";
import { matchLines, type FindByAlias } from "~/features/count/application/match-lines";
import type { SaveDraft } from "~/features/count/application/record-count";
import type { Draft } from "~/features/stock/domain/types";

export async function recordInvoice(
  date: string,
  rawLines: ParsedLine[],
  findByAlias: FindByAlias,
  latestCountDates: Map<number, Date>,
  save: SaveDraft,
): Promise<Draft> {
  const matched = await matchLines(rawLines, findByAlias);
  const lines = matched.map((line) => ({
    ...line,
    skipped:
      line.stockItemId != null &&
      latestCountDates.has(line.stockItemId) &&
      new Date(date) < latestCountDates.get(line.stockItemId)!,
  }));
  const draft: Draft = { id: crypto.randomUUID(), source: "invoice", date, lines };
  await save(draft);
  return draft;
}
