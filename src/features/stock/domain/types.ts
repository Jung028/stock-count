export type ContentsMeasure = "g" | "ml" | "each";

export interface StockItem {
  id: number;
  name: string;
  unit: string;
  contentsMeasure: ContentsMeasure;
  contentsSize: number;
  packSize: number | null;
  thresholdQty: number;
  targetQty: number;
  supplierId: number | null;
}

export type Resolution = "pending" | "temporary" | "confirmed";

export interface DraftLine {
  stockItemId: number | null;
  name: string;
  quantity: number;
  cartonSize: number;
  packSize: number;
  resolution: Resolution;
}

export interface Draft {
  id: string;
  lines: DraftLine[];
}
