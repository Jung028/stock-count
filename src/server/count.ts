import { createServerFn } from "@tanstack/react-start";
import { parseText } from "~/features/count/application/parse-text";
import { matchLines } from "~/features/count/application/match-lines";
import { regexTextParser } from "~/features/count/infrastructure/regex-text-parser";
import { aiTextParser } from "~/features/count/infrastructure/ai-text-parser";
import { save } from "~/features/count/infrastructure/draft-repository";
import { findByAlias, list } from "~/features/stock/infrastructure/stock-item-repository";
import type { NewDraft } from "~/features/stock/domain/types";
import { confirmReviewed, type ReviewedLine } from "./internal/confirm-reviewed";

export type { ConfirmOutcome, ReviewedLine } from "./internal/confirm-reviewed";

export interface HeardLine {
  name: string;
  quantity: number;
  unit: string;
  /** The words this line came from, when Claude read it. */
  heard: string;
  stockItemId: number | null;
}

/** Reads what was said into lines, each matched to a stock item when one goes by that name. */
export const parseCountServerFn = createServerFn({ method: "POST" })
  .validator((text: string) => text)
  .handler(async ({ data: text }): Promise<{ draftId: string; lines: HeardLine[] }> => {
    const parsed = await parseText(text, await list(), aiTextParser, regexTextParser);
    const matched = await matchLines(parsed, findByAlias);
    const draft: NewDraft = { id: crypto.randomUUID(), source: "count", lines: matched };
    await save(draft);
    return {
      draftId: draft.id,
      lines: parsed.map((line, index) => ({ name: line.name, quantity: line.quantity, unit: line.unit, heard: line.heard ?? "", stockItemId: matched[index]?.stockItemId ?? null })),
    };
  });

/** "Type it in": rows the person typed become a draft, matched to stock like spoken lines. */
export const draftFromRowsServerFn = createServerFn({ method: "POST" })
  .validator((rows: { name: string; quantity: number }[]) => rows.filter((row) => row.name.trim() !== ""))
  .handler(async ({ data: rows }) => {
    const lines = await matchLines(rows.map((row) => ({ name: row.name.trim(), quantity: row.quantity, unit: "" })), findByAlias);
    const draft: NewDraft = { id: crypto.randomUUID(), source: "count", lines };
    await save(draft);
    return draft;
  });

export const confirmCountServerFn = createServerFn({ method: "POST" })
  .validator((data: { draftId: string; lines: ReviewedLine[]; force: boolean }) => data)
  .handler(({ data }) => confirmReviewed(data.draftId, "count", data.lines, data.force));
