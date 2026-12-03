import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { recordInvoice, toSydneyDateString } from "~/features/count/application/record-invoice";
import { confirmDraft } from "~/features/count/application/confirm-draft";
import { save, get } from "~/features/count/infrastructure/draft-repository";
import { findByAlias } from "~/features/stock/infrastructure/stock-item-repository";
import { add, latestCountDates, onHand, addMovementsAndConfirm, getByDraftId, latestMovementDates } from "~/features/stock/infrastructure/movement-repository";

let itemId: number;

beforeAll(async () => {
  await runMigrations();
  const [supplier] = await sql`insert into suppliers (name) values ('Reuben Hills') returning id`;
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Oat milk', 'carton', 'ml', 1000, ${supplier.id})
    returning id
  `;
  itemId = Number(item.id);

  // Back-date a count for this item to "yesterday" (add() always writes created_at default now()).
  await sql`insert into movements (item_id, change, kind, created_at) values (${itemId}, 5, 'count', now() - interval '1 day')`;
});

afterAll(async () => {
  await sql`drop table if exists draft_lines, drafts cascade`;
  await sql`drop view if exists stock_on_hand`;
  await sql`drop table if exists movements, stock_item_aliases, stock_items, suppliers cascade`;
});

test("invoice -> matched line not skipped, unmatched line pending -> fix -> confirm -> stock on hand", async () => {
  // Sydney calendar date, as the app uses: a UTC date is a day behind after 13:00 UTC, which made
  // the back-dated count land on the invoice date and skip the line.
  const today = toSydneyDateString(new Date());
  const countDates = await latestCountDates();

  const draft = await recordInvoice(
    today,
    [
      { name: "Oat milk", quantity: 2, unit: "CTN" },
      { name: "unmatched item", quantity: 1, unit: "each" },
    ],
    findByAlias,
    countDates,
    save,
  );

  expect(draft.lines).toHaveLength(2);
  const oatLine = draft.lines.find((line) => line.name === "Oat milk");
  const unmatchedLine = draft.lines.find((line) => line.name === "unmatched item");

  expect(oatLine?.stockItemId).toBe(itemId);
  expect(oatLine?.resolution).toBe("confirmed");
  expect(oatLine?.skipped).toBe(false);
  expect(unmatchedLine?.resolution).toBe("pending");

  // Fix the draft: drop the unmatched line, keep only the matched one.
  await save({
    id: draft.id,
    source: draft.source,
    date: draft.date,
    lines: draft.lines.filter((line) => line.name !== "unmatched item"),
  });

  const fixed = await get(draft.id);
  expect(fixed?.lines).toHaveLength(1);

  const result = await confirmDraft(draft.id, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm);
  expect(Array.isArray(result)).toBe(true);
  const movements = result as Awaited<ReturnType<typeof add>>;
  expect(movements).toHaveLength(1);
  expect(movements[0]?.change).toBe(2); // quantity(2) * cartonSize(1) * packSize(1)

  const rows = await onHand();
  const row = rows.find((r) => r.itemId === itemId);
  expect(row?.qty).toBe(7); // back-dated count's 5 + matched invoice line's 2
});
