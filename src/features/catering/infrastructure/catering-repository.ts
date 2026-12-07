import { sql } from "~/shared/infrastructure/db";
import type { Counts } from "~/features/catering/domain/types";
import type { CateringSource, PackOrder, PackRules } from "~/features/catering/domain/packing";

export type { CateringSource };

/** A saved catering order. Lines keep the options the customer picked (e.g. "Extra Mixed Veg"). */
export type SavedCateringOrder = PackOrder;

export async function listCateringOrders(): Promise<SavedCateringOrder[]> {
  const rows = await sql`select * from catering_orders order by delivery_date, created_at`;
  return rows.map((row: { id: string; source: CateringSource; delivery_date: Date; attendees: number | null; reference: string; lines: unknown }) => ({
    id: row.id,
    source: row.source,
    deliveryDate: row.delivery_date.toISOString().slice(0, 10),
    attendees: row.attendees,
    reference: row.reference,
    lines: ((typeof row.lines === "string" ? JSON.parse(row.lines) : row.lines) as { dish: string; qty?: number; quantity?: number; options?: string[] }[]).map(
      (line) => ({ dish: line.dish, qty: line.qty ?? line.quantity ?? 0, options: line.options ?? [] }),
    ),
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

/** The packing rules, once the manager has changed them. Null means the prototype's starting rules. */
export async function cateringRules(): Promise<PackRules | null> {
  const [row] = await sql`select value from settings where key = 'cateringRules'`;
  return row ? (JSON.parse(row.value as string) as PackRules) : null;
}

export async function saveCateringRules(rules: PackRules): Promise<void> {
  await sql`insert into settings (key, value) values ('cateringRules', ${JSON.stringify(rules)}) on conflict (key) do update set value = excluded.value`;
}
