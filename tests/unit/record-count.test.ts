import { expect, test } from "bun:test";
import { recordCount } from "~/features/count/application/record-count";
import type { StockItem } from "~/features/stock/domain/types";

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

const regex = async (text: string) =>
  text === "two cartons of oat milk and one bag of durian"
    ? [
        { name: "oat milk", quantity: 2, unit: "carton" },
        { name: "durian", quantity: 1, unit: "bag" },
      ]
    : [];

const ai = async () => {
  throw new Error("no key this session");
};

const findByAlias = async (name: string) => (name === "oat milk" ? oatMilk : null);

test("recordCount parses, matches and saves a draft", async () => {
  const saved: { id: string; lines: unknown[] }[] = [];
  const save = async (draft: { id: string; lines: unknown[] }) => {
    saved.push(draft);
  };

  const draft = await recordCount(
    "two cartons of oat milk and one bag of durian",
    [oatMilk],
    ai,
    regex,
    findByAlias,
    save,
  );

  expect(draft.lines).toEqual([
    { stockItemId: 1, name: "oat milk", quantity: 2, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
    { stockItemId: null, name: "durian", quantity: 1, cartonSize: 1, packSize: 1, resolution: "pending", skipped: false },
  ]);
  expect(typeof draft.id).toBe("string");
  expect(saved).toEqual([draft]);
});
