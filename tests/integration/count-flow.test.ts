import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { recordCount } from "~/features/count/application/record-count";
import { confirmDraft } from "~/features/count/application/confirm-draft";
import { regexTextParser } from "~/features/count/infrastructure/regex-text-parser";
import { save, get } from "~/features/count/infrastructure/draft-repository";
import { findByAlias, list } from "~/features/stock/infrastructure/stock-item-repository";
import { add, onHand, addMovementsAndConfirm, getByDraftId, latestMovementDates } from "~/features/stock/infrastructure/movement-repository";

const noKey = async () => {
  throw new Error("no ANTHROPIC_API_KEY this session");
};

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
});

afterAll(async () => {
  await sql`drop table if exists draft_lines, drafts cascade`;
  await sql`drop view if exists stock_on_hand`;
  await sql`drop table if exists movements, stock_item_aliases, stock_items, suppliers cascade`;
});

test("voice text -> draft -> fix a line -> confirm -> ledger rows -> stock on hand", async () => {
  const items = await list();

  const draft = await recordCount(
    "2 cartons of oat milk and 1 bag of durian",
    items,
    noKey,
    regexTextParser,
    findByAlias,
    save,
  );

  expect(draft.lines).toHaveLength(2);
  const oatLine = draft.lines.find((line) => line.name === "oat milk");
  const durianLine = draft.lines.find((line) => line.name === "durian");
  expect(oatLine?.resolution).toBe("confirmed");
  expect(oatLine?.stockItemId).toBe(itemId);
  expect(durianLine?.resolution).toBe("pending");

  // fix the line: remove the unmatched "durian" line, keep only the matched one.
  await save({ id: draft.id, source: draft.source, lines: draft.lines.filter((line) => line.name !== "durian") });

  const fixed = await get(draft.id);
  expect(fixed?.lines).toHaveLength(1);

  const result = await confirmDraft(draft.id, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm);
  expect(Array.isArray(result)).toBe(true);
  const movements = result as Awaited<ReturnType<typeof add>>;
  expect(movements).toHaveLength(1);
  expect(movements[0]?.change).toBe(2);

  const rows = await onHand();
  const row = rows.find((r) => r.itemId === itemId);
  expect(row?.qty).toBe(2);
});
