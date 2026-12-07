import { confirmDraft } from "~/features/count/application/confirm-draft";
import { get, save } from "~/features/count/infrastructure/draft-repository";
import { addAlias } from "~/features/stock/infrastructure/stock-item-repository";
import { addMovementsAndConfirm, getByDraftId, latestMovementDates, onHand } from "~/features/stock/infrastructure/movement-repository";
import type { DraftLine, Movement, OnHand } from "~/features/stock/domain/types";
import type { LineProblem } from "~/features/stock/domain/line-problems";
import { isProblems } from "~/features/count/domain/confirm-outcome";
import { addStockItem } from "./stock-rows";

// Server-only: import it from server-function handlers only (see stock-rows.ts).

/** What the person decided for one reviewed line. */
export interface ReviewedLine {
  name: string;
  quantity: number;
  /** Units in one of what they counted in (1 = the item's own unit). */
  cartonSize: number;
  stockItemId: number | null;
  /** The spoken name, saved as another name for the item it was linked to. */
  linkedFrom: string | null;
  action: "keep" | "add" | "skip";
  /** For a new item: what it is counted in. */
  unit: string;
}

export type ConfirmOutcome =
  | { kind: "done"; movements: Movement[]; itemIds: (number | null)[] }
  | { kind: "problems"; problems: LineProblem[] }
  | { kind: "stale"; onHand: OnHand[]; names: Record<number, string> };

/** Resolves every reviewed line (link, add as new, skip), saves the draft and confirms it. */
export async function confirmReviewed(draftId: string, source: "count" | "invoice", lines: ReviewedLine[], force: boolean, extra?: Partial<DraftLine>[]): Promise<ConfirmOutcome> {
  const kept = lines.map((line, index) => ({ line, index })).filter(({ line }) => line.action !== "skip" && line.name.trim() !== "");
  const resolved: DraftLine[] = [];
  const itemIds: (number | null)[] = lines.map(() => null);
  for (const { line, index } of kept) {
    let id = line.stockItemId;
    if (id === null) id = await addStockItem({ name: line.name, unit: line.unit, contentsMeasure: "each", contentsSize: 1, thresholdQty: 0, targetQty: 0, supplierName: null });
    if (line.linkedFrom && line.linkedFrom.trim()) await addAlias(id, line.linkedFrom.trim(), source);
    itemIds[index] = id;
    resolved.push({
      stockItemId: id,
      name: line.name,
      quantity: line.quantity,
      cartonSize: line.cartonSize > 0 ? line.cartonSize : 1,
      packSize: 1,
      resolution: "confirmed",
      skipped: false,
      ...(extra?.[index] ?? {}),
    });
  }
  const existing = await get(draftId);
  await save({ id: draftId, source, date: existing?.date, lines: resolved });
  const outcome = await confirmDraft(draftId, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm, { force });
  if (!Array.isArray(outcome)) {
    const names = Object.fromEntries(resolved.map((line) => [line.stockItemId, line.name]));
    return { kind: "stale", onHand: outcome.onHand, names };
  }
  if (isProblems(outcome)) return { kind: "problems", problems: outcome };
  return { kind: "done", movements: outcome, itemIds };
}

