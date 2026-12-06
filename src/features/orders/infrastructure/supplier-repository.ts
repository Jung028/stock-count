import { sql } from "~/shared/infrastructure/db";
import type { Supplier } from "~/features/orders/domain/types";
import type { DeliveryMode, DeliverySchedule } from "~/features/orders/domain/delivery-schedule";

interface SupplierRow {
  id: string;
  name: string;
  delivery_day: string | null;
  lead_days: number | null;
  message_template: string | null;
  delivery_mode: DeliveryMode;
  delivery_days: number[];
  delivery_every: number | null;
}

function toSupplier(row: SupplierRow): Supplier {
  return {
    id: Number(row.id),
    name: row.name,
    deliveryDay: row.delivery_day,
    leadDays: row.lead_days,
    messageTemplate: row.message_template,
    schedule: {
      mode: row.delivery_mode,
      days: (row.delivery_days ?? []).map(Number),
      every: row.delivery_every,
      leadDays: row.lead_days ?? 0,
    },
  };
}

export async function list(): Promise<Supplier[]> {
  const rows: SupplierRow[] = await sql`select * from suppliers order by name`;
  return rows.map(toSupplier);
}

export async function get(id: number): Promise<Supplier | null> {
  const rows: SupplierRow[] = await sql`select * from suppliers where id = ${id}`;
  return rows[0] ? toSupplier(rows[0]) : null;
}

/** Finds a supplier by name (any case), or adds it. */
export async function findOrCreate(name: string): Promise<Supplier> {
  const rows: SupplierRow[] = await sql`select * from suppliers where lower(name) = lower(${name}) order by id limit 1`;
  if (rows[0]) return toSupplier(rows[0]);
  const [row] = await sql`insert into suppliers (name) values (${name}) returning *`;
  return toSupplier(row);
}

export async function setSchedule(id: number, schedule: DeliverySchedule): Promise<void> {
  const days = schedule.mode === "days" ? schedule.days : [];
  await sql`
    update suppliers set
      delivery_mode = ${schedule.mode},
      delivery_days = ${sql.array(days, "int4")},
      delivery_every = ${schedule.mode === "every" ? schedule.every : null},
      lead_days = ${schedule.leadDays}
    where id = ${id}
  `;
}
