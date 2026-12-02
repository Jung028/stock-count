import { sql } from "~/shared/infrastructure/db";
import type { NewMovement, OnHand } from "~/features/stock/domain/types";

export async function add(rows: NewMovement[]): Promise<void> {
  if (rows.length === 0) return;
  await sql`
    insert into movements ${sql(
      rows.map((row) => ({ item_id: row.itemId, change: row.change, kind: row.kind })),
    )}
  `;
}

export async function onHand(): Promise<OnHand[]> {
  const rows = await sql`select item_id, qty from stock_on_hand`;
  return rows.map((row: { item_id: string; qty: string }) => ({
    itemId: Number(row.item_id),
    qty: Number(row.qty),
    daysLeft: null,
  }));
}
