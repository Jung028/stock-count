import type { StockItem } from "~/features/stock/domain/types";

export interface ParsedLine {
  name: string;
  quantity: number;
  unit: string;
  /** The words this line came from, when the AI read it. */
  heard?: string;
}

export type TextParser = (text: string, items: StockItem[]) => Promise<ParsedLine[]>;
