import { expect, test } from "bun:test";
import { matchLines } from "~/features/count/application/match-lines";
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

test("a name that resolves gets the item's id and resolution confirmed", async () => {
  const findByAlias = async (name: string) => (name === "oat milk" ? oatMilk : null);

  const lines = await matchLines(
    [{ name: "oat milk", quantity: 2, unit: "carton" }],
    findByAlias,
  );

  expect(lines).toEqual([
    {
      stockItemId: 1,
      name: "oat milk",
      quantity: 2,
      cartonSize: 1,
      packSize: 1,
      resolution: "confirmed",
      skipped: false,
    },
  ]);
});

test("a name that does not resolve stays pending with no item id", async () => {
  const findByAlias = async () => null;

  const lines = await matchLines([{ name: "durian", quantity: 1, unit: "each" }], findByAlias);

  expect(lines).toEqual([
    {
      stockItemId: null,
      name: "durian",
      quantity: 1,
      cartonSize: 1,
      packSize: 1,
      resolution: "pending",
      skipped: false,
    },
  ]);
});
