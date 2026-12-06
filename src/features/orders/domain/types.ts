export interface Supplier {
  id: number;
  name: string;
  deliveryDay: string | null;
  leadDays: number | null;
  messageTemplate: string | null;
}

export interface LowStockRow {
  itemId: number;
  name: string;
  unit: string;
  qty: number;
  thresholdQty: number;
  daysLeft: number | null;
  supplierId: number | null;
  targetQty: number;
  onOrder: boolean;
}

export interface OrderLine {
  itemId: number;
  name: string;
  unit: string;
  quantity: number;
}

export interface OrderMessage {
  supplierId: number;
  supplierName: string;
  date: string;
  lines: OrderLine[];
  text: string;
}
