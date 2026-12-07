/** How much to order to get back up to the target, in stock units, rounded up to whole packs. 0 if not low. */
export function suggestOrderQty(qty: number, thresholdQty: number, targetQty: number, packSize: number | null): number {
  if (!(thresholdQty > 0) || qty >= thresholdQty) return 0;
  const want = Math.max(targetQty, thresholdQty) - qty;
  if (want <= 0) return 0;
  const pack = packSize && packSize > 1 ? packSize : 1;
  return Math.ceil(want / pack) * pack;
}

export interface MessageLine {
  name: string;
  quantity: number;
  unit: string;
}

export type MessageStyle = "Friendly" | "Short";

/** The text sent to a supplier, as the prototype words it. deliveryLabel is "Wed 9 Dec", or null when no day is picked. */
export function orderMessageText(supplierName: string, deliveryLabel: string | null, lines: MessageLine[], style: MessageStyle, businessName = ""): string {
  const items = lines.map((line) => `- ${line.name}: ${line.quantity} ${line.unit}`);
  const delivery = `Delivery ${deliveryLabel ?? "day to be confirmed"}`;
  if (style === "Short") return [`Order${businessName ? ` for ${businessName}` : ""}:`, ...items, delivery].join("\n");
  return [`Hi ${supplierName}, order for ${businessName || "us"}:`, ...items, delivery, "Thanks!"].join("\n");
}

/** The New order suggestion: back up to the level when below it; with no level, enough for 7 days. Null when there is nothing to go on. */
export function suggestForWeek(row: { qty: number; thresholdQty: number; targetQty: number; daysLeft: number | null; counted: boolean }): number | null {
  if (!row.counted) return null;
  if (row.thresholdQty > 0) {
    if (row.qty >= row.thresholdQty) return 0;
    return Math.max(0, Math.ceil((row.targetQty > 0 ? row.targetQty : row.thresholdQty) - row.qty));
  }
  if (row.daysLeft === null || !(row.qty > 0)) return null;
  return Math.max(0, Math.ceil((row.qty / row.daysLeft) * 7 - row.qty));
}
