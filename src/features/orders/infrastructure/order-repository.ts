import { sql } from "~/shared/infrastructure/db";

export interface SavedOrderLine {
  itemId: number | null;
  name: string;
  quantity: number;
  unit: string;
}

export interface SavedOrder {
  id: string;
  supplierName: string;
  deliveryDate: string | null;
  lines: SavedOrderLine[];
  createdAt: Date;
  orderedAt: Date | null;
}

interface OrderRow {
  id: string;
  supplier_name: string;
  delivery_date: Date | null;
  lines: SavedOrderLine[] | string;
  created_at: Date;
  ordered_at: Date | null;
}

function toOrder(row: OrderRow): SavedOrder {
  return {
    id: row.id,
    supplierName: row.supplier_name,
    deliveryDate: row.delivery_date === null ? null : row.delivery_date.toISOString().slice(0, 10),
    lines: typeof row.lines === "string" ? (JSON.parse(row.lines) as SavedOrderLine[]) : row.lines,
    createdAt: row.created_at,
    orderedAt: row.ordered_at,
  };
}

export async function createOrder(order: { supplierName: string; deliveryDate: string | null; lines: SavedOrderLine[] }): Promise<SavedOrder> {
  const [row] = await sql`
    insert into orders (id, supplier_name, delivery_date, lines)
    values (${crypto.randomUUID()}, ${order.supplierName}, ${order.deliveryDate}, (${JSON.stringify(order.lines)}::text)::jsonb)
    returning *
  `;
  return toOrder(row);
}

export async function listOrders(): Promise<SavedOrder[]> {
  const rows: OrderRow[] = await sql`select * from orders order by created_at desc`;
  return rows.map(toOrder);
}

/** Marks a saved order as sent. Its stock items show "On order" until a delivery comes in. */
export async function markOrderPlaced(id: string): Promise<void> {
  await sql.begin(async (tx) => {
    const [row] = await tx`update orders set ordered_at = now() where id = ${id} and ordered_at is null returning lines`;
    if (!row) return;
    const lines: SavedOrderLine[] = typeof row.lines === "string" ? JSON.parse(row.lines) : row.lines;
    for (const line of lines) {
      if (line.itemId !== null) await tx`insert into order_marks (item_id) values (${line.itemId})`;
    }
  });
}
