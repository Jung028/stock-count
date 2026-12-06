import { sql } from "~/shared/infrastructure/db";

export async function markOrdered(itemId: number): Promise<void> {
  await sql`insert into order_marks (item_id) values (${itemId})`;
}

export async function latestOrderMarks(): Promise<Map<number, Date>> {
  const rows: { item_id: string; created_at: Date }[] = await sql`
    select item_id, max(created_at) as created_at from order_marks group by item_id
  `;
  return new Map<number, Date>(rows.map((row): [number, Date] => [Number(row.item_id), row.created_at]));
}
