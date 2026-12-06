import { sql, SQL } from "~/shared/infrastructure/db";
import { DraftAlreadyConfirmedError, type Movement, type NewMovement, type OnHand } from "~/features/stock/domain/types";

interface MovementRow {
  id: string;
  item_id: string;
  change: string;
  kind: Movement["kind"];
  draft_id: string | null;
  line_number: number | null;
  sale_id: string | null;
  created_at: Date;
}

function toMovement(row: MovementRow): Movement {
  return {
    id: Number(row.id),
    itemId: Number(row.item_id),
    change: Number(row.change),
    kind: row.kind,
    draftId: row.draft_id ?? undefined,
    lineNumber: row.line_number ?? undefined,
    saleId: row.sale_id ?? undefined,
    createdAt: row.created_at,
  };
}

export async function add(rows: NewMovement[]): Promise<Movement[]> {
  if (rows.length === 0) return [];
  const inserted = await sql`
    insert into movements ${sql(
      rows.map((row) => ({
        item_id: row.itemId,
        change: row.change,
        kind: row.kind,
        draft_id: row.draftId,
        line_number: row.lineNumber,
        sale_id: row.saleId,
      })),
    )}
    returning *
  `;
  return inserted.map(toMovement);
}

export async function getByDraftId(draftId: string): Promise<Movement[]> {
  const rows = await sql`select * from movements where draft_id = ${draftId} order by line_number`;
  return rows.map(toMovement);
}

export async function latestCountDates(): Promise<Map<number, Date>> {
  const rows = await sql`
    select item_id, max(created_at) as created_at from movements where kind = 'count' group by item_id
  `;
  return new Map(
    rows.map((row: { item_id: string; created_at: Date }) => [Number(row.item_id), row.created_at]),
  );
}

export async function latestMovementDates(itemIds: number[]): Promise<Map<number, Date>> {
  if (itemIds.length === 0) return new Map();
  const rows = await sql`
    select item_id, max(created_at) as created_at from movements
    where item_id = any(${sql.array(itemIds, "bigint")}) group by item_id
  `;
  return new Map(
    rows.map((row: { item_id: string; created_at: Date }) => [Number(row.item_id), row.created_at]),
  );
}

export async function addMovementsAndConfirm(rows: NewMovement[], draftId: string): Promise<Movement[]> {
  try {
    return await sql.begin(async (tx) => {
      const inserted =
        rows.length === 0
          ? []
          : await tx`insert into movements ${tx(
              rows.map((row) => ({
                item_id: row.itemId,
                change: row.change,
                kind: row.kind,
                draft_id: row.draftId,
                line_number: row.lineNumber,
              })),
            )} returning *`;
      await tx`update drafts set status = 'confirmed', confirmed_at = now() where id = ${draftId}`;
      return inserted.map(toMovement);
    });
  } catch (err) {
    // Only the (draft_id, line_number) unique index can raise 23505 here: a concurrent confirm of
    // this draft already wrote its movements. Callers see a domain error, not a driver detail.
    if (err instanceof SQL.PostgresError && err.errno === "23505") throw new DraftAlreadyConfirmedError(draftId);
    throw err;
  }
}

export async function onHand(): Promise<OnHand[]> {
  const rows = await sql`select item_id, qty from stock_on_hand`;
  return rows.map((row: { item_id: string; qty: string }) => ({
    itemId: Number(row.item_id),
    qty: Number(row.qty),
    daysLeft: null,
  }));
}
