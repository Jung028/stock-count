/** One dish on an uploaded catering order. menuItemId is null when the dish is not on the menu. */
export type CateringLine = { dish: string; qty: number; menuItemId: number | null };

export type CateringOrder = { id: string; orderRef: string; deliveryDate: string; lines: CateringLine[]; createdAt: string };

/** A stock item one serving of a menu item uses (packaging, cutlery…). */
export type Extra = { stockItemId: number; name: string; unit: string; qty: number };

/** How much of one extra the upcoming orders need, against what is on hand. `by` is the earliest order date that needs it. */
export type Need = { stockItemId: number; name: string; unit: string; need: number; have: number; buy: number; by: string };

export type NeedsResult = { needs: Need[]; unmatched: string[]; noExtras: { menuItemId: number; name: string }[] };

function key(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/** The menu item a dish name from an order refers to: its own name or one of its catering names, ignoring case and spacing. */
export function matchDish(dish: string, menu: { id: number; name: string; aliases?: string[] }[]): number | null {
  const wanted = key(dish);
  return menu.find((item) => key(item.name) === wanted || (item.aliases ?? []).some((alias) => key(alias) === wanted))?.id ?? null;
}

/** Order qty × extras per serving, summed over orders on or after today, compared with stock on hand. */
export function cateringNeeds(
  orders: CateringOrder[],
  menu: { id: number; name: string; extras: Extra[] }[],
  onHand: Map<number, number>,
  today: string,
): NeedsResult {
  const byId = new Map(menu.map((item) => [item.id, item]));
  const totals = new Map<number, Need>();
  const unmatched = new Set<string>();
  const noExtras = new Map<number, string>();

  for (const order of orders) {
    if (order.deliveryDate < today) continue;
    for (const line of order.lines) {
      const item = line.menuItemId === null ? undefined : byId.get(line.menuItemId);
      if (!item) {
        unmatched.add(line.dish.trim());
        continue;
      }
      if (item.extras.length === 0) noExtras.set(item.id, item.name);
      for (const extra of item.extras) {
        const row = totals.get(extra.stockItemId) ?? {
          stockItemId: extra.stockItemId, name: extra.name, unit: extra.unit, need: 0, have: onHand.get(extra.stockItemId) ?? 0, buy: 0, by: order.deliveryDate,
        };
        row.need += line.qty * extra.qty;
        if (order.deliveryDate < row.by) row.by = order.deliveryDate;
        totals.set(extra.stockItemId, row);
      }
    }
  }

  const needs = [...totals.values()]
    .map((row) => ({ ...row, buy: Math.max(0, row.need - row.have) }))
    .sort((a, b) => a.by.localeCompare(b.by) || a.name.localeCompare(b.name));
  return {
    needs,
    unmatched: [...unmatched],
    noExtras: [...noExtras].map(([menuItemId, name]) => ({ menuItemId, name })),
  };
}

/** Stock on hand counted in pieces: an item counted in packs of N pieces gives qty × N. Extras are per piece. */
export function piecesOnHand(rows: { id: number; qty: number; contentsMeasure: string; contentsSize: number }[]): Map<number, number> {
  return new Map(rows.map((row) => [row.id, row.contentsMeasure === "each" ? row.qty * (row.contentsSize || 1) : row.qty]));
}
