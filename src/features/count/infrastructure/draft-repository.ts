import { sql } from "~/shared/infrastructure/db";
import type { Draft, NewDraft, DraftLine, Resolution } from "~/features/stock/domain/types";

interface DraftLineRow {
  stock_item_id: string | null;
  name: string;
  quantity: string;
  carton_size: string;
  pack_size: string;
  resolution: Resolution;
  skipped: boolean;
}

function toDraftLine(row: DraftLineRow): DraftLine {
  return {
    stockItemId: row.stock_item_id === null ? null : Number(row.stock_item_id),
    name: row.name,
    quantity: Number(row.quantity),
    cartonSize: Number(row.carton_size),
    packSize: Number(row.pack_size),
    resolution: row.resolution,
    skipped: row.skipped,
  };
}

export async function save(draft: NewDraft): Promise<void> {
  await sql`
    insert into drafts (id, source, date)
    values (${draft.id}, ${draft.source}, ${draft.date ?? null})
    on conflict (id) do nothing
  `;
  await sql`delete from draft_lines where draft_id = ${draft.id}`;
  if (draft.lines.length === 0) return;
  await sql`
    insert into draft_lines ${sql(
      draft.lines.map((line) => ({
        draft_id: draft.id,
        stock_item_id: line.stockItemId,
        name: line.name,
        quantity: line.quantity,
        carton_size: line.cartonSize,
        pack_size: line.packSize,
        resolution: line.resolution,
        skipped: line.skipped,
      })),
    )}
  `;
}

export async function get(id: string): Promise<Draft | null> {
  const [draftRow] = await sql`select id, source, date, status, created_at from drafts where id = ${id}`;
  if (!draftRow) return null;
  const lineRows = await sql`select * from draft_lines where draft_id = ${id} order by id`;
  return {
    id,
    source: draftRow.source,
    date: draftRow.date === null ? undefined : draftRow.date.toISOString().slice(0, 10),
    lines: lineRows.map(toDraftLine),
    status: draftRow.status,
    createdAt: draftRow.created_at,
  };
}

export async function confirm(id: string): Promise<void> {
  await sql`update drafts set status = 'confirmed', confirmed_at = now() where id = ${id}`;
}
