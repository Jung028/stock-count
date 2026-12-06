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

/** The text sent to a supplier. */
export function orderMessageText(supplierName: string, deliveryLabel: string | null, lines: MessageLine[], style: MessageStyle): string {
  const items = lines.map((line) => `- ${line.name}: ${line.quantity} ${line.unit}`);
  if (style === "Short") return [`Order${deliveryLabel ? ` for ${deliveryLabel}` : ""}:`, ...items].join("\n");
  return [
    `Hi ${supplierName}, please deliver${deliveryLabel ? ` on ${deliveryLabel}` : ""}:`,
    ...items,
    "Thank you!",
  ].join("\n");
}
