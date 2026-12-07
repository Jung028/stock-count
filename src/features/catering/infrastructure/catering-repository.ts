import { sql } from "~/shared/infrastructure/db";
import type { CateringLine, CateringOrder } from "~/features/catering/domain/needs";

/** Uploaded catering orders, soonest first. */
export async function listCateringOrders(): Promise<CateringOrder[]> {
  const rows = await sql`
    select id, order_ref, to_char(delivery_date, 'YYYY-MM-DD') as delivery_date, lines, created_at
    from catering_orders order by delivery_date, created_at`;
  return rows.map((row: { id: string; order_ref: string; delivery_date: string; lines: unknown; created_at: Date }) => ({
    id: row.id,
    orderRef: row.order_ref,
    deliveryDate: row.delivery_date,
    lines: ((typeof row.lines === "string" ? JSON.parse(row.lines) : row.lines) as Partial<CateringLine>[]).map((line) => ({
      dish: line.dish ?? "",
      qty: Number(line.qty ?? 0),
      menuItemId: line.menuItemId ?? null,
    })),
    createdAt: row.created_at.toISOString(),
  }));
}

export async function addCateringOrder(order: Omit<CateringOrder, "id" | "createdAt">): Promise<string> {
  const id = crypto.randomUUID();
  await sql`
    insert into catering_orders (id, order_ref, delivery_date, lines)
    values (${id}, ${order.orderRef}, ${order.deliveryDate}, (${JSON.stringify(order.lines)}::text)::jsonb)`;
  return id;
}

export async function deleteCateringOrder(id: string): Promise<void> {
  await sql`delete from catering_orders where id = ${id}`;
}
