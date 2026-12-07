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
  /** Invoice lines only: price of one, as on the invoice. */
  price?: number | null;
  /** Invoice lines only: what the supplier sells it as (carton, box). */
  unit?: string | null;
}

export interface NewDraft {
  id: string;
  source: "count" | "invoice";
  date?: string;
  lines: DraftLine[];
}

export interface Draft extends NewDraft {
  status: "open" | "confirmed";
  createdAt: Date;
}

export type MovementKind = "count" | "sale" | "delivery" | "correction";

export interface NewMovement {
  itemId: number;
  change: number;
  kind: MovementKind;
  draftId?: string;
  lineNumber?: number;
  saleId?: string;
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

export interface StaleWarning {
  kind: "stale";
  onHand: OnHand[];
}

export class DraftAlreadyConfirmedError extends Error {
  constructor(draftId: string) {
    super(`Draft ${draftId} was already confirmed by a concurrent request`);
    this.name = "DraftAlreadyConfirmedError";
  }
}
