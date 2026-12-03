import { lineProblems, type LineProblem } from "~/features/stock/domain/line-problems";
import { unitsAdded } from "~/features/stock/domain/unit-maths";
import type { Draft, Movement, NewMovement, OnHand } from "~/features/stock/domain/types";

export type GetDraft = (id: string) => Promise<Draft | null>;
export type GetOnHand = () => Promise<OnHand[]>;
export type AddMovements = (rows: NewMovement[]) => Promise<Movement[]>;
export type ConfirmDraftRow = (id: string) => Promise<void>;

export async function confirmDraft(
  id: string,
  get: GetDraft,
  getOnHand: GetOnHand,
  addMovements: AddMovements,
  confirmRow: ConfirmDraftRow,
): Promise<Movement[] | LineProblem[]> {
  const draft = await get(id);
  if (!draft) throw new Error(`confirmDraft: no draft with id ${id}`);

  const problems = draft.lines.flatMap((line) => lineProblems(line));
  if (problems.length > 0) return problems;

  let newMovements: NewMovement[];
  if (draft.source === "invoice") {
    newMovements = draft.lines
      .filter((line) => !line.skipped)
      .map((line) => {
        if (line.stockItemId === null) {
          throw new Error("confirmDraft: a confirmed line has no stockItemId");
        }
        return { itemId: line.stockItemId, change: unitsAdded(line), kind: "delivery" };
      });
  } else {
    const onHand = await getOnHand();
    const onHandByItem = new Map(onHand.map((row) => [row.itemId, row.qty]));

    newMovements = draft.lines.map((line) => {
      if (line.stockItemId === null) {
        throw new Error("confirmDraft: a confirmed line has no stockItemId");
      }
      const counted = unitsAdded(line);
      const current = onHandByItem.get(line.stockItemId) ?? 0;
      return { itemId: line.stockItemId, change: counted - current, kind: "count" };
    });
  }

  const movements = await addMovements(newMovements);
  await confirmRow(id);
  return movements;
}
