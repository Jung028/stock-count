import type { DraftLine } from "~/features/stock/domain/types";

export function unitsAdded(line: Pick<DraftLine, "quantity" | "cartonSize" | "packSize">): number {
  return line.quantity * line.cartonSize * line.packSize;
}
