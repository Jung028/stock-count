import { sql } from "~/shared/infrastructure/db";
import type { MovementKind } from "~/features/stock/domain/types";

export interface ActivityRow {
  kind: MovementKind;
  itemName: string;
  unit: string;
  change: number;
  at: Date;
}

export async function recentActivity(limit: number): Promise<ActivityRow[]> {
  const rows = await sql`
    select m.kind, s.name, s.unit, m.change, m.created_at
    from movements m join stock_items s on s.id = m.item_id
    order by m.created_at desc, m.id desc
    limit ${limit}
  `;
  return rows.map((row: { kind: MovementKind; name: string; unit: string; change: string; created_at: Date }) => ({
    kind: row.kind,
    itemName: row.name,
    unit: row.unit,
    change: Number(row.change),
    at: row.created_at,
  }));
}
