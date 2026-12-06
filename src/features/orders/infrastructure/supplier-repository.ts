import { sql } from "~/shared/infrastructure/db";
import type { Supplier } from "~/features/orders/domain/types";

interface SupplierRow {
  id: string;
  name: string;
  delivery_day: string | null;
  lead_days: number | null;
  message_template: string | null;
}

function toSupplier(row: SupplierRow): Supplier {
  return {
    id: Number(row.id),
    name: row.name,
    deliveryDay: row.delivery_day,
    leadDays: row.lead_days,
    messageTemplate: row.message_template,
  };
}

export async function list(): Promise<Supplier[]> {
  const rows: SupplierRow[] = await sql`select * from suppliers`;
  return rows.map(toSupplier);
}

export async function get(id: number): Promise<Supplier | null> {
  const rows: SupplierRow[] = await sql`select * from suppliers where id = ${id}`;
  return rows[0] ? toSupplier(rows[0]) : null;
}
