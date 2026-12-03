import { sql } from "~/shared/infrastructure/db";
import type { Movement, NewMovement, OnHand } from "~/features/stock/domain/types";

interface MovementRow {
  id: string;
  item_id: string;
  change: string;
  kind: Movement["kind"];
  created_at: Date;
}

function toMovement(row: MovementRow): Movement {
  return {
    id: Number(row.id),
    itemId: Number(row.item_id),
    change: Number(row.change),
    kind: row.kind,
    createdAt: row.created_at,
  };
}

export async function add(rows: NewMovement[]): Promise<Movement[]> {
  if (rows.length === 0) return [];
  const inserted = await sql`
    insert into movements ${sql(
      rows.map((row) => ({ item_id: row.itemId, change: row.change, kind: row.kind })),
    )}
    returning *
  `;
  return inserted.map(toMovement);
}

export async function latestCountDates(): Promise<Map<number, Date>> {
  const rows = await sql`
    select item_id, max(created_at) as created_at from movements where kind = 'count' group by item_id
  `;
  return new Map(
    rows.map((row: { item_id: string; created_at: Date }) => [Number(row.item_id), row.created_at]),
  );
}

export async function onHand(): Promise<OnHand[]> {
  const rows = await sql`select item_id, qty from stock_on_hand`;
  return rows.map((row: { item_id: string; qty: string }) => ({
    itemId: Number(row.item_id),
    qty: Number(row.qty),
    daysLeft: null,
  }));
}
