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
  price: string | null;
  unit: string | null;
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
    ...(row.price !== null && { price: Number(row.price) }),
    ...(row.unit !== null && { unit: row.unit }),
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
        price: line.price ?? null,
        unit: line.unit ?? null,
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

export interface ConfirmedDraftSummary {
  id: string;
  date: string | null;
  confirmedAt: Date;
  lineCount: number;
}

export async function listConfirmed(source: "count" | "invoice", limit = 50): Promise<ConfirmedDraftSummary[]> {
  const rows = await sql`
    select d.id, d.date, coalesce(d.confirmed_at, d.created_at) as confirmed_at, count(l.id)::int as line_count
    from drafts d left join draft_lines l on l.draft_id = d.id and not l.skipped
    where d.status = 'confirmed' and d.source = ${source} and d.deleted_at is null
    group by d.id
    order by confirmed_at desc
    limit ${limit}
  `;
  return rows.map((row: { id: string; date: Date | null; confirmed_at: Date; line_count: number }) => ({
    id: row.id,
    date: row.date === null ? null : row.date.toISOString().slice(0, 10),
    confirmedAt: row.confirmed_at,
    lineCount: row.line_count,
  }));
}
