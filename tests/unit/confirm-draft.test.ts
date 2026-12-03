import { expect, test } from "bun:test";
import { confirmDraft } from "~/features/count/application/confirm-draft";
import { DraftAlreadyConfirmedError, type Draft, type Movement, type NewMovement, type OnHand } from "~/features/stock/domain/types";

const cleanDraft: Draft = {
  id: "draft-1",
  source: "count",
  lines: [
    { stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
  ],
  status: "open",
  createdAt: new Date("2026-01-01"),
};

const problemDraft: Draft = {
  id: "draft-2",
  source: "count",
  lines: [
    { stockItemId: null, name: "durian", quantity: 1, cartonSize: 1, packSize: 1, resolution: "pending", skipped: false },
  ],
  status: "open",
  createdAt: new Date("2026-01-01"),
};

const noLatestDates = async () => new Map<number, Date>();
const noStoredMovements = async (): Promise<Movement[]> => [];

test("confirm is refused while any line has a problem, and writes nothing", async () => {
  let addCalled = false;
  const get = async () => problemDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  const addMovementsAndConfirm = async (): Promise<Movement[]> => {
    addCalled = true;
    return [];
  };

  const result = await confirmDraft(problemDraft.id, get, getOnHand, noLatestDates, noStoredMovements, addMovementsAndConfirm);

  expect(result).toEqual(["unmatched"]);
  expect(addCalled).toBe(false);
});

test("force: true still refuses a draft with a line problem, and writes nothing", async () => {
  let addCalled = false;
  const get = async () => problemDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  const addMovementsAndConfirm = async (): Promise<Movement[]> => {
    addCalled = true;
    return [];
  };

  const result = await confirmDraft(problemDraft.id, get, getOnHand, noLatestDates, noStoredMovements, addMovementsAndConfirm, {
    force: true,
  });

  expect(result).toEqual(["unmatched"]);
  expect(addCalled).toBe(false);
});

test("confirm writes a correcting movement: counted amount minus current on hand (DR-31)", async () => {
  const get = async () => cleanDraft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 2, daysLeft: null }];
  let written: NewMovement[] = [];
  const confirmedIds: string[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[], draftId: string): Promise<Movement[]> => {
    written = rows;
    confirmedIds.push(draftId);
    return rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));
  };

  const result = await confirmDraft(cleanDraft.id, get, getOnHand, noLatestDates, noStoredMovements, addMovementsAndConfirm);

  expect(written).toEqual([{ itemId: 1, change: 5, kind: "count", draftId: cleanDraft.id, lineNumber: 0 }]);
  expect(confirmedIds).toEqual([cleanDraft.id]);
  expect(Array.isArray(result)).toBe(true);
  expect((result as Movement[])[0]?.itemId).toBe(1);
});

test("an item never counted before corrects from zero", async () => {
  const get = async () => cleanDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => {
    written = rows;
    return [];
  };

  await confirmDraft(cleanDraft.id, get, getOnHand, noLatestDates, noStoredMovements, addMovementsAndConfirm);

  expect(written).toEqual([{ itemId: 1, change: 7, kind: "count", draftId: cleanDraft.id, lineNumber: 0 }]);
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
    createdAt: new Date("2026-01-01"),
  };
  const get = async () => invoiceDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => {
    written = rows;
    return rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));
  };

  await confirmDraft(invoiceDraft.id, get, getOnHand, noLatestDates, noStoredMovements, addMovementsAndConfirm);

  expect(written).toEqual([
    { itemId: 1, change: 7, kind: "delivery", draftId: invoiceDraft.id, lineNumber: 0 },
    { itemId: 2, change: 6, kind: "delivery", draftId: invoiceDraft.id, lineNumber: 1 },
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
    createdAt: new Date("2026-01-01"),
  };
  const get = async () => invoiceDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => {
    written = rows;
    return rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));
  };

  await confirmDraft(invoiceDraft.id, get, getOnHand, noLatestDates, noStoredMovements, addMovementsAndConfirm);

  expect(written).toEqual([{ itemId: 1, change: 7, kind: "delivery", draftId: invoiceDraft.id, lineNumber: 0 }]);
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
    createdAt: new Date("2026-01-01"),
  };
  const get = async () => invoiceDraft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let written: NewMovement[] = [];
  const confirmedIds: string[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[], draftId: string): Promise<Movement[]> => {
    written = rows;
    confirmedIds.push(draftId);
    return rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));
  };

  await confirmDraft(invoiceDraft.id, get, getOnHand, noLatestDates, noStoredMovements, addMovementsAndConfirm);

  expect(written).toEqual([]);
  expect(confirmedIds).toEqual([invoiceDraft.id]);
});

test("a count draft's existing reconcile behavior is unchanged", async () => {
  const get = async () => cleanDraft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 2, daysLeft: null }];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => {
    written = rows;
    return rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));
  };

  await confirmDraft(cleanDraft.id, get, getOnHand, noLatestDates, noStoredMovements, addMovementsAndConfirm);

  expect(written).toEqual([{ itemId: 1, change: 5, kind: "count", draftId: cleanDraft.id, lineNumber: 0 }]);
});

test("a draft already confirmed returns getMovementsByDraft's result and touches nothing else", async () => {
  const confirmedDraft: Draft = { ...cleanDraft, status: "confirmed" };
  const get = async () => confirmedDraft;
  let onHandCalled = false, addCalled = false;
  const getOnHand = async (): Promise<OnHand[]> => { onHandCalled = true; return []; };
  const latestMovementDates = async () => new Map<number, Date>();
  const stored: Movement[] = [{ id: 9, itemId: 1, change: 7, kind: "count", createdAt: new Date() }];
  const getMovementsByDraft = async () => stored;
  const addMovementsAndConfirm = async (): Promise<Movement[]> => { addCalled = true; return []; };

  const result = await confirmDraft(confirmedDraft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  expect(result).toBe(stored);
  expect(onHandCalled).toBe(false);
  expect(addCalled).toBe(false);
});

test("a draft already confirmed with force: true still replays and writes nothing", async () => {
  const confirmedDraft: Draft = { ...cleanDraft, status: "confirmed" };
  const get = async () => confirmedDraft;
  let addCalled = false;
  const getOnHand = async (): Promise<OnHand[]> => [];
  const stored: Movement[] = [{ id: 9, itemId: 1, change: 7, kind: "count", createdAt: new Date() }];
  const getMovementsByDraft = async () => stored;
  const addMovementsAndConfirm = async (): Promise<Movement[]> => { addCalled = true; return []; };

  const result = await confirmDraft(confirmedDraft.id, get, getOnHand, noLatestDates, getMovementsByDraft, addMovementsAndConfirm, {
    force: true,
  });

  expect(result).toBe(stored);
  expect(addCalled).toBe(false);
});

test("an open draft whose item moved after the draft's createdAt returns a StaleWarning and writes nothing", async () => {
  const draft: Draft = { ...cleanDraft, createdAt: new Date("2026-01-01") };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 9, daysLeft: null }];
  const latestMovementDates = async () => new Map([[1, new Date("2026-01-02")]]);
  let addCalled = false;
  const getMovementsByDraft = async () => [];
  const addMovementsAndConfirm = async (): Promise<Movement[]> => { addCalled = true; return []; };

  const result = await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  expect(result).toEqual({ kind: "stale", onHand: [{ itemId: 1, qty: 9, daysLeft: null }] });
  expect(addCalled).toBe(false);
});

test("the same stale setup with force: true proceeds to write", async () => {
  const draft: Draft = { ...cleanDraft, createdAt: new Date("2026-01-01") };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 9, daysLeft: null }];
  const latestMovementDates = async () => new Map([[1, new Date("2026-01-02")]]);
  const getMovementsByDraft = async () => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => { written = rows; return []; };

  await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm, { force: true });

  // counted 7 minus the current on hand 9 (DR-31 correcting math, unchanged under force)
  expect(written).toEqual([{ itemId: 1, change: -2, kind: "count", draftId: draft.id, lineNumber: 0 }]);
});

test("an invoice draft where only a skipped line's item moved does not warn", async () => {
  const draft: Draft = {
    id: "draft-6", source: "invoice", status: "open", createdAt: new Date("2026-01-01"),
    lines: [
      { stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: true },
      { stockItemId: 2, name: "soy milk", quantity: 3, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
    ],
  };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let queriedIds: number[] = [];
  const latestMovementDates = async (ids: number[]) => { queriedIds = ids; return new Map([[1, new Date("2026-01-02")]]); };
  const getMovementsByDraft = async () => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => { written = rows; return []; };

  await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  expect(queriedIds).toEqual([2]);
  expect(written).toEqual([{ itemId: 2, change: 3, kind: "delivery", draftId: draft.id, lineNumber: 1 }]);
});

test("an invoice draft with a skipped line ahead of a kept one keeps the kept line's original index as lineNumber", async () => {
  const draft: Draft = {
    id: "draft-6b", source: "invoice", status: "open", createdAt: new Date("2026-01-01"),
    lines: [
      { stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: true },
      { stockItemId: 1, name: "oat milk", quantity: 2, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: true },
      { stockItemId: 2, name: "soy milk", quantity: 3, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
    ],
  };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => { written = rows; return []; };

  await confirmDraft(draft.id, get, getOnHand, noLatestDates, noStoredMovements, addMovementsAndConfirm);

  expect(written.map((r) => r.lineNumber)).toEqual([2]);
});

test("a repeated item on one invoice gets two distinct lineNumbers", async () => {
  const draft: Draft = {
    id: "draft-7", source: "invoice", status: "open", createdAt: new Date("2026-01-01"),
    lines: [
      { stockItemId: 1, name: "water", quantity: 2, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
      { stockItemId: 1, name: "water", quantity: 3, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
    ],
  };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  const latestMovementDates = async () => new Map<number, Date>();
  const getMovementsByDraft = async () => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => { written = rows; return []; };

  await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  expect(written.map((r) => r.lineNumber)).toEqual([0, 1]);
});

test("a DraftAlreadyConfirmedError from addMovementsAndConfirm falls back to getMovementsByDraft's result", async () => {
  const draft: Draft = { ...cleanDraft, createdAt: new Date("2026-01-01") };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 0, daysLeft: null }];
  const latestMovementDates = async () => new Map<number, Date>();
  const stored: Movement[] = [{ id: 1, itemId: 1, change: 7, kind: "count", createdAt: new Date() }];
  const getMovementsByDraft = async () => stored;
  const addMovementsAndConfirm = async (): Promise<Movement[]> => { throw new DraftAlreadyConfirmedError(draft.id); };

  const result = await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  expect(result).toBe(stored);
});

test("an error that is not a DraftAlreadyConfirmedError still propagates, even a TypeError", async () => {
  const draft: Draft = { ...cleanDraft, createdAt: new Date("2026-01-01") };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 0, daysLeft: null }];
  const otherError = new TypeError("bad row");
  let replayCalled = false;
  const getMovementsByDraft = async (): Promise<Movement[]> => { replayCalled = true; return []; };
  const addMovementsAndConfirm = async (): Promise<Movement[]> => { throw otherError; };

  await expect(
    confirmDraft(draft.id, get, getOnHand, noLatestDates, getMovementsByDraft, addMovementsAndConfirm),
  ).rejects.toBe(otherError);
  expect(replayCalled).toBe(false);
});

test("a non-unique-violation error from addMovementsAndConfirm still propagates", async () => {
  const draft: Draft = { ...cleanDraft, createdAt: new Date("2026-01-01") };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 0, daysLeft: null }];
  const latestMovementDates = async () => new Map<number, Date>();
  const getMovementsByDraft = async () => [];
  const addMovementsAndConfirm = async (): Promise<Movement[]> => { throw new Error("connection reset"); };

  await expect(
    confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm),
  ).rejects.toThrow("connection reset");
});

test("an invoice draft with every line skipped skips the latestMovementDates call entirely and still confirms", async () => {
  const draft: Draft = {
    id: "draft-8", source: "invoice", status: "open", createdAt: new Date("2026-01-01"),
    lines: [{ stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: true }],
  };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let latestCalled = false;
  const latestMovementDates = async () => { latestCalled = true; return new Map<number, Date>(); };
  const getMovementsByDraft = async () => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => { written = rows; return []; };

  await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  // Review Focus: a draft whose resolved item set is empty (everything skipped) must not call
  // latestMovementDates at all, not call it with an empty array — the `itemIds.length > 0` guard.
  expect(latestCalled).toBe(false);
  expect(written).toEqual([]);
});
