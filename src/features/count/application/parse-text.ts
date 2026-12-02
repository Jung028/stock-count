import type { ParsedLine, TextParser } from "~/features/count/domain/types";
import type { StockItem } from "~/features/stock/domain/types";

export async function parseText(
  text: string,
  items: StockItem[],
  ai: TextParser,
  regex: TextParser,
): Promise<ParsedLine[]> {
  try {
    return await ai(text, items);
  } catch {
    return await regex(text, items);
  }
}
