import { expect, test } from "bun:test";
import { confirmDraft } from "~/features/count/application/confirm-draft";
import type { Draft, Movement, NewMovement, OnHand } from "~/features/stock/domain/types";

const cleanDraft: Draft = {
  id: "draft-1",
  source: "count",
  lines: [
    { stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
  ],
};

const problemDraft: Draft = {
  id: "draft-2",
  source: "count",
  lines: [
    { stockItemId: null, name: "durian", quantity: 1, cartonSize: 1, packSize: 1, resolution: "pending", skipped: false },
  ],
};

test("confirm is refused while any line has a problem, and writes nothing", async () => {
  let addCalled = false;
  let confirmCalled = false;
  const get = async () => problemDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  const addMovements = async (): Promise<Movement[]> => {
    addCalled = true;
    return [];
  };
  const confirmRow = async () => {
    confirmCalled = true;
  };

  const result = await confirmDraft(problemDraft.id, get, getOnHand, addMovements, confirmRow);

  expect(result).toEqual(["unmatched"]);
  expect(addCalled).toBe(false);
  expect(confirmCalled).toBe(false);
});

test("confirm writes a correcting movement: counted amount minus current on hand (DR-31)", async () => {
  const get = async () => cleanDraft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 2, daysLeft: null }];
  let written: NewMovement[] = [];
  const addMovements = async (rows: NewMovement[]): Promise<Movement[]> => {
    written = rows;
    return rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));
  };
  const confirmedIds: string[] = [];
  const confirmRow = async (id: string) => {
    confirmedIds.push(id);
  };

  const result = await confirmDraft(cleanDraft.id, get, getOnHand, addMovements, confirmRow);

  expect(written).toEqual([{ itemId: 1, change: 5, kind: "count" }]);
  expect(confirmedIds).toEqual([cleanDraft.id]);
  expect(Array.isArray(result)).toBe(true);
  expect((result as Movement[])[0]?.itemId).toBe(1);
});

test("an item never counted before corrects from zero", async () => {
  const get = async () => cleanDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let written: NewMovement[] = [];
  const addMovements = async (rows: NewMovement[]): Promise<Movement[]> => {
    written = rows;
    return [];
  };
  const confirmRow = async () => {};

  await confirmDraft(cleanDraft.id, get, getOnHand, addMovements, confirmRow);

  expect(written).toEqual([{ itemId: 1, change: 7, kind: "count" }]);
});
