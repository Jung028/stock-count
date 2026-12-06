import { sql, SQL } from "~/shared/infrastructure/db";
import { DraftAlreadyConfirmedError, type Movement, type NewMovement, type OnHand } from "~/features/stock/domain/types";
import { daysLeft } from "~/features/stock/domain/days-left";

const DAYS_LEFT_WINDOW_DAYS = 14;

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

export async function latestDeliveryDates(): Promise<Map<number, Date>> {
  const rows: { item_id: string; created_at: Date }[] = await sql`
    select item_id, max(created_at) as created_at from movements where kind = 'delivery' group by item_id
  `;
  return new Map<number, Date>(rows.map((row): [number, Date] => [Number(row.item_id), row.created_at]));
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

export async function averageDailyUse(windowDays: number): Promise<Map<number, number>> {
  const everRows: { item_id: string }[] = await sql`select distinct item_id from movements where kind = 'sale'`;
  const everIds = new Set<number>(everRows.map((row) => Number(row.item_id)));
  if (everIds.size === 0) return new Map();

  const windowRows: { item_id: string; consumed: string }[] = await sql`
    select item_id, sum(-change) as consumed
    from movements
    where kind = 'sale' and created_at >= now() - (${windowDays} || ' days')::interval
    group by item_id
  `;
  const consumedById = new Map<number, number>(
    windowRows.map((row): [number, number] => [Number(row.item_id), Number(row.consumed)]),
  );

  const result = new Map<number, number>();
  for (const itemId of everIds) {
    result.set(itemId, (consumedById.get(itemId) ?? 0) / windowDays);
  }
  return result;
}

export async function onHand(): Promise<OnHand[]> {
  const rows = await sql`select item_id, qty from stock_on_hand`;
  const averageUse = await averageDailyUse(DAYS_LEFT_WINDOW_DAYS);
  return rows.map((row: { item_id: string; qty: string }) => {
    const itemId = Number(row.item_id);
    const qty = Number(row.qty);
    return { itemId, qty, daysLeft: daysLeft(qty, averageUse.get(itemId)) };
  });
}
