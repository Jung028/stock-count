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
  skipped: boolean;
}

export interface Draft {
  id: string;
  source: "count" | "invoice";
  date?: string;
  lines: DraftLine[];
}

export type MovementKind = "count" | "sale" | "delivery" | "correction";

export interface NewMovement {
  itemId: number;
  change: number;
  kind: MovementKind;
}

export interface Movement extends NewMovement {
  id: number;
  createdAt: Date;
}

export interface OnHand {
  itemId: number;
  qty: number;
  daysLeft: number | null;
}
