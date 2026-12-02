import type { StockItem } from "~/features/stock/domain/types";

export interface ParsedLine {
  name: string;
  quantity: number;
  unit: string;
}

export type TextParser = (text: string, items: StockItem[]) => Promise<ParsedLine[]>;
