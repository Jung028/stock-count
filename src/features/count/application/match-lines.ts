import type { ParsedLine } from "~/features/count/domain/types";
import type { DraftLine } from "~/features/stock/domain/types";

export type FindByAlias = (name: string) => Promise<{ id: number } | null>;

export async function matchLines(
  lines: ParsedLine[],
  findByAlias: FindByAlias,
): Promise<DraftLine[]> {
  const result: DraftLine[] = [];
  for (const line of lines) {
    const item = await findByAlias(line.name);
    result.push({
      stockItemId: item?.id ?? null,
      name: line.name,
      quantity: line.quantity,
      cartonSize: 1,
      packSize: 1,
      resolution: item ? "confirmed" : "pending",
      skipped: false,
    });
  }
  return result;
}
