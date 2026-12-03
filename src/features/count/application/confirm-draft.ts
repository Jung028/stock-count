import { lineProblems, type LineProblem } from "~/features/stock/domain/line-problems";
import { unitsAdded } from "~/features/stock/domain/unit-maths";
import {
  DraftAlreadyConfirmedError,
  type Draft,
  type DraftLine,
  type Movement,
  type NewMovement,
  type OnHand,
  type StaleWarning,
} from "~/features/stock/domain/types";

export type GetDraft = (id: string) => Promise<Draft | null>;
export type GetOnHand = () => Promise<OnHand[]>;
export type LatestMovementDates = (itemIds: number[]) => Promise<Map<number, Date>>;
export type GetMovementsByDraft = (draftId: string) => Promise<Movement[]>;
export type AddMovementsAndConfirm = (rows: NewMovement[], draftId: string) => Promise<Movement[]>;

// The lines that produce a movement, each with its original index in draft.lines. Skipped invoice
// lines produce none. The index (not the position after filtering) is the line_number, so it stays
// stable across retries and two lines for the same item never collide on (draft_id, line_number).
function linesToWrite(draft: Draft): Array<{ line: DraftLine; lineNumber: number }> {
  return draft.lines
    .map((line, lineNumber) => ({ line, lineNumber }))
    .filter(({ line }) => draft.source !== "invoice" || !line.skipped);
}

function stockItemIdOf(line: DraftLine): number {
  if (line.stockItemId === null) {
    throw new Error("confirmDraft: a confirmed line has no stockItemId");
  }
  return line.stockItemId;
}

export async function confirmDraft(
  id: string,
  get: GetDraft,
  getOnHand: GetOnHand,
  latestMovementDates: LatestMovementDates,
  getMovementsByDraft: GetMovementsByDraft,
  addMovementsAndConfirm: AddMovementsAndConfirm,
  options: { force?: boolean } = {},
): Promise<Movement[] | LineProblem[] | StaleWarning> {
  const draft = await get(id);
  if (!draft) throw new Error(`confirmDraft: no draft with id ${id}`);

  // Replay guard: a retried confirm returns what the first one wrote, and writes nothing.
  // Runs before everything else, `force` included.
  if (draft.status === "confirmed") return getMovementsByDraft(id);

  const problems = draft.lines.flatMap((line) => lineProblems(line));
  if (problems.length > 0) return problems;

  const entries = linesToWrite(draft);
  const itemIds = [...new Set(entries.map(({ line }) => line.stockItemId).filter((x): x is number => x !== null))];

  // Staleness check: the only step `force` skips.
  if (!options.force && itemIds.length > 0) {
    const latest = await latestMovementDates(itemIds);
    const moved = itemIds.some((itemId) => {
      const at = latest.get(itemId);
      return at !== undefined && at > draft.createdAt;
    });
    if (moved) {
      const onHand = await getOnHand();
      return { kind: "stale", onHand: onHand.filter((row) => itemIds.includes(row.itemId)) };
    }
  }

  let newMovements: NewMovement[];
  if (draft.source === "invoice") {
    newMovements = entries.map(({ line, lineNumber }) => ({
      itemId: stockItemIdOf(line),
      change: unitsAdded(line),
      kind: "delivery",
      draftId: id,
      lineNumber,
    }));
  } else {
    const onHand = await getOnHand();
    const onHandByItem = new Map(onHand.map((row) => [row.itemId, row.qty]));
    newMovements = entries.map(({ line, lineNumber }) => {
      const itemId = stockItemIdOf(line);
      const counted = unitsAdded(line);
      const current = onHandByItem.get(itemId) ?? 0;
      return { itemId, change: counted - current, kind: "count", draftId: id, lineNumber };
    });
  }

  try {
    return await addMovementsAndConfirm(newMovements, id);
  } catch (err) {
    // A concurrent confirm of the same draft won the race: its movements are the real result.
    // Any other error is not ours to hide.
    if (err instanceof DraftAlreadyConfirmedError) return getMovementsByDraft(id);
    throw err;
  }
}
