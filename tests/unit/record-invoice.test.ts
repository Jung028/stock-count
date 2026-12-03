import { expect, test } from "bun:test";
import { recordInvoice } from "~/features/count/application/record-invoice";
import type { ParsedLine } from "~/features/count/domain/types";
import type { NewDraft, StockItem } from "~/features/stock/domain/types";

const oatMilk: StockItem = {
  id: 1,
  name: "Oat milk",
  unit: "carton",
  contentsMeasure: "ml",
  contentsSize: 1000,
  packSize: null,
  thresholdQty: 0,
  targetQty: 0,
  supplierId: null,
};

const findByAlias = async (name: string) => (name === "oat milk" ? oatMilk : null);

function makeSave() {
  const saved: NewDraft[] = [];
  const save = async (draft: NewDraft) => {
    saved.push(draft);
  };
  return { saved, save };
}

test("a line whose item's latest count is before the invoice date is not skipped", async () => {
  const lines: ParsedLine[] = [{ name: "oat milk", quantity: 2, unit: "carton" }];
  const latestCountDates = new Map<number, Date>([[1, new Date("2026-12-02")]]);
  const { save } = makeSave();

  const draft = await recordInvoice("2026-12-03", lines, findByAlias, latestCountDates, save);

  expect(draft.lines[0]!.skipped).toBe(false);
});

test("a line whose item's latest count is on the invoice date (same Sydney calendar day, not UTC midnight) is skipped", async () => {
  const lines: ParsedLine[] = [{ name: "oat milk", quantity: 2, unit: "carton" }];
  // 2026-12-03T05:00:00Z is 2026-12-03 16:00 in Sydney (AEDT, UTC+11) — same Sydney calendar
  // date as the invoice, at a realistic time of day, not UTC midnight.
  const latestCountDates = new Map<number, Date>([[1, new Date("2026-12-03T05:00:00Z")]]);
  const { save } = makeSave();

  const draft = await recordInvoice("2026-12-03", lines, findByAlias, latestCountDates, save);

  expect(draft.lines[0]!.skipped).toBe(true);
});

test("a count that lands in the previous UTC calendar day, but the same Sydney calendar day as the invoice, is still skipped", async () => {
  const lines: ParsedLine[] = [{ name: "oat milk", quantity: 2, unit: "carton" }];
  // 2026-12-02T18:00:00Z is 2026-12-03 05:00 in Sydney (AEDT, UTC+11): the UTC calendar date is
  // the day before the invoice date, but the Sydney calendar date is the same day. Comparing raw
  // UTC instants (the old, buggy behaviour) reads this as "before" the invoice date's UTC
  // midnight and fails to skip; comparing Sydney calendar dates gets it right.
  const latestCountDates = new Map<number, Date>([[1, new Date("2026-12-02T18:00:00Z")]]);
  const { save } = makeSave();

  const draft = await recordInvoice("2026-12-03", lines, findByAlias, latestCountDates, save);

  expect(draft.lines[0]!.skipped).toBe(true);
});

test("a line whose item's latest count is after the invoice date is skipped", async () => {
  const lines: ParsedLine[] = [{ name: "oat milk", quantity: 2, unit: "carton" }];
  const latestCountDates = new Map<number, Date>([[1, new Date("2026-12-04")]]);
  const { save } = makeSave();

  const draft = await recordInvoice("2026-12-03", lines, findByAlias, latestCountDates, save);

  expect(draft.lines[0]!.skipped).toBe(true);
});

test("a line whose item has no entry in latestCountDates is not skipped", async () => {
  const lines: ParsedLine[] = [{ name: "oat milk", quantity: 2, unit: "carton" }];
  const latestCountDates = new Map<number, Date>();
  const { save } = makeSave();

  const draft = await recordInvoice("2026-12-03", lines, findByAlias, latestCountDates, save);

  expect(draft.lines[0]!.skipped).toBe(false);
});

test("two raw lines with the same matched item both appear as separate draft lines", async () => {
  const lines: ParsedLine[] = [
    { name: "oat milk", quantity: 2, unit: "carton" },
    { name: "oat milk", quantity: 3, unit: "carton" },
  ];
  const latestCountDates = new Map<number, Date>();
  const { save } = makeSave();

  const draft = await recordInvoice("2026-12-03", lines, findByAlias, latestCountDates, save);

  expect(draft.lines).toHaveLength(2);
  expect(draft.lines[0]!.quantity).toBe(2);
  expect(draft.lines[1]!.quantity).toBe(3);
  expect(draft.lines[0]!.stockItemId).toBe(1);
  expect(draft.lines[1]!.stockItemId).toBe(1);
});

test('every draft line has source "invoice" and the draft carries the given date', async () => {
  const lines: ParsedLine[] = [
    { name: "oat milk", quantity: 2, unit: "carton" },
    { name: "durian", quantity: 1, unit: "bag" },
  ];
  const latestCountDates = new Map<number, Date>();
  const { saved, save } = makeSave();

  const draft = await recordInvoice("2026-12-03", lines, findByAlias, latestCountDates, save);

  expect(draft.source).toBe("invoice");
  expect(draft.date).toBe("2026-12-03");
  expect(typeof draft.id).toBe("string");
  expect(saved).toEqual([draft]);
});
