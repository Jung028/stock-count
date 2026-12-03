import { expect, test } from "bun:test";
import { confirmDraft } from "~/features/count/application/confirm-draft";
import type { Draft, Movement, NewMovement, OnHand } from "~/features/stock/domain/types";

const cleanDraft: Draft = {
  id: "draft-1",
  source: "count",
  lines: [
    { stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
  ],
  status: "open",
  createdAt: new Date(),
};

const problemDraft: Draft = {
  id: "draft-2",
  source: "count",
  lines: [
    { stockItemId: null, name: "durian", quantity: 1, cartonSize: 1, packSize: 1, resolution: "pending", skipped: false },
  ],
  status: "open",
  createdAt: new Date(),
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

test("an invoice draft adds each non-skipped line's units as a delivery movement", async () => {
  const invoiceDraft: Draft = {
    id: "draft-3",
    source: "invoice",
    lines: [
      { stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
      { stockItemId: 2, name: "soy milk", quantity: 3, cartonSize: 2, packSize: 1, resolution: "confirmed", skipped: false },
    ],
    status: "open",
    createdAt: new Date(),
  };
  const get = async () => invoiceDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let written: NewMovement[] = [];
  const addMovements = async (rows: NewMovement[]): Promise<Movement[]> => {
    written = rows;
    return rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));
  };
  const confirmRow = async () => {};

  await confirmDraft(invoiceDraft.id, get, getOnHand, addMovements, confirmRow);

  expect(written).toEqual([
    { itemId: 1, change: 7, kind: "delivery" },
    { itemId: 2, change: 6, kind: "delivery" },
  ]);
});

test("a skipped line in an invoice draft writes no movement for that line", async () => {
  const invoiceDraft: Draft = {
    id: "draft-4",
    source: "invoice",
    lines: [
      { stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
      { stockItemId: 2, name: "soy milk", quantity: 3, cartonSize: 2, packSize: 1, resolution: "confirmed", skipped: true },
    ],
    status: "open",
    createdAt: new Date(),
  };
  const get = async () => invoiceDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let written: NewMovement[] = [];
  const addMovements = async (rows: NewMovement[]): Promise<Movement[]> => {
    written = rows;
    return rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));
  };
  const confirmRow = async () => {};

  await confirmDraft(invoiceDraft.id, get, getOnHand, addMovements, confirmRow);

  expect(written).toEqual([{ itemId: 1, change: 7, kind: "delivery" }]);
});

test("an invoice draft where every line is skipped confirms the row and writes zero movements", async () => {
  const invoiceDraft: Draft = {
    id: "draft-5",
    source: "invoice",
    lines: [
      { stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: true },
      { stockItemId: 2, name: "soy milk", quantity: 3, cartonSize: 2, packSize: 1, resolution: "confirmed", skipped: true },
    ],
    status: "open",
    createdAt: new Date(),
  };
  const get = async () => invoiceDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let written: NewMovement[] = [];
  const addMovements = async (rows: NewMovement[]): Promise<Movement[]> => {
    written = rows;
    return rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));
  };
  const confirmedIds: string[] = [];
  const confirmRow = async (id: string) => {
    confirmedIds.push(id);
  };

  await confirmDraft(invoiceDraft.id, get, getOnHand, addMovements, confirmRow);

  expect(written).toEqual([]);
  expect(confirmedIds).toEqual([invoiceDraft.id]);
});

test("a count draft's existing reconcile behavior is unchanged", async () => {
  const get = async () => cleanDraft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 2, daysLeft: null }];
  let written: NewMovement[] = [];
  const addMovements = async (rows: NewMovement[]): Promise<Movement[]> => {
    written = rows;
    return rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));
  };
  const confirmRow = async () => {};

  await confirmDraft(cleanDraft.id, get, getOnHand, addMovements, confirmRow);

  expect(written).toEqual([{ itemId: 1, change: 5, kind: "count" }]);
});
