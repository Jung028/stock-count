import { sql } from "~/shared/infrastructure/db";
import type { Counts } from "~/features/catering/domain/types";

export type CateringSource = "platters" | "boxes" | "buffet";

export interface SavedCateringOrder {
  id: string;
  source: CateringSource;
  deliveryDate: string;
  attendees: number | null;
  reference: string;
  lines: { dish: string; quantity: number }[];
}

export async function listCateringOrders(): Promise<SavedCateringOrder[]> {
  const rows = await sql`select * from catering_orders order by delivery_date, created_at`;
  return rows.map((row: { id: string; source: CateringSource; delivery_date: Date; attendees: number | null; reference: string; lines: unknown }) => ({
    id: row.id,
    source: row.source,
    deliveryDate: row.delivery_date.toISOString().slice(0, 10),
    attendees: row.attendees,
    reference: row.reference,
    lines: (typeof row.lines === "string" ? JSON.parse(row.lines) : row.lines) as SavedCateringOrder["lines"],
  }));
}

export async function addCateringOrder(order: Omit<SavedCateringOrder, "id">): Promise<void> {
  await sql`
    insert into catering_orders (id, source, delivery_date, attendees, reference, lines)
    values (${crypto.randomUUID()}, ${order.source}, ${order.deliveryDate}, ${order.attendees}, ${order.reference}, ${JSON.stringify(order.lines)}::jsonb)`;
}

export async function deleteCateringOrder(id: string): Promise<void> {
  await sql`delete from catering_orders where id = ${id}`;
}

export async function cateringStock(): Promise<Counts> {
  const rows = await sql`select item, qty from catering_stock`;
  return Object.fromEntries(rows.map((row: { item: string; qty: number }) => [row.item, row.qty]));
}

export async function setCateringStock(item: string, qty: number): Promise<void> {
  await sql`insert into catering_stock (item, qty) values (${item}, ${Math.max(0, Math.floor(qty))}) on conflict (item) do update set qty = excluded.qty`;
}
