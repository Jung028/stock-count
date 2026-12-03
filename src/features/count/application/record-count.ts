import type { TextParser } from "~/features/count/domain/types";
import { parseText } from "~/features/count/application/parse-text";
import { matchLines, type FindByAlias } from "~/features/count/application/match-lines";
import type { NewDraft, StockItem } from "~/features/stock/domain/types";

export type SaveDraft = (draft: NewDraft) => Promise<void>;

export async function recordCount(
  text: string,
  items: StockItem[],
  ai: TextParser,
  regex: TextParser,
  findByAlias: FindByAlias,
  save: SaveDraft,
): Promise<NewDraft> {
  const parsedLines = await parseText(text, items, ai, regex);
  const lines = await matchLines(parsedLines, findByAlias);
  const draft: NewDraft = { id: crypto.randomUUID(), source: "count", lines };
  await save(draft);
  return draft;
}
