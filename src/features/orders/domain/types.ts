export interface LowStockRow {
  itemId: number;
  name: string;
  unit: string;
  qty: number;
  thresholdQty: number;
  daysLeft: number | null;
}
