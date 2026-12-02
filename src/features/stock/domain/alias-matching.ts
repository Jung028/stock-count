import type { StockItem } from "~/features/stock/domain/types";

export interface StockItemAlias {
  stockItemId: number;
  alias: string;
}

export function normalizeName(name: string): string {
  const folded = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  return folded.endsWith("s") && !folded.endsWith("ss") ? folded.slice(0, -1) : folded;
}

export function findMatchingItem(
  name: string,
  items: StockItem[],
  aliases: StockItemAlias[],
): number | null {
  const target = normalizeName(name);
  const byName = items.find((item) => normalizeName(item.name) === target);
  if (byName) return byName.id;
  const byAlias = aliases.find((alias) => normalizeName(alias.alias) === target);
  return byAlias?.stockItemId ?? null;
}
