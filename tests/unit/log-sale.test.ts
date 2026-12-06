import { expect, test } from "bun:test";
import { logSale } from "~/features/sales/application/log-sale";
import type { RecipeLineWithItem } from "~/features/menu/domain/types";
import type { Movement, NewMovement } from "~/features/stock/domain/types";

const recipe: RecipeLineWithItem[] = [
  { id: 1, menuItemSizeId: 10, stockItemId: 100, amount: 200, stockItemName: "Oat milk", unit: "carton" },
  { id: 2, menuItemSizeId: 10, stockItemId: 101, amount: 18, stockItemName: "Espresso beans", unit: "bag" },
];

test("logSale writes one negative movement per recipe line, scaled by quantity", async () => {
  const getRecipeForSize = async (id: number) => (id === 10 ? recipe : []);
  const recordSale = async (sale: { menuItemSizeId: number; quantity: number }) => ({
    ...sale,
    id: "sale-1",
    createdAt: new Date(),
  });
  const addMovements = async (rows: NewMovement[]): Promise<Movement[]> =>
    rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));

  const movements = await logSale(10, 3, getRecipeForSize, recordSale, addMovements);

  expect(movements).toHaveLength(2);
  expect(movements[0]).toMatchObject({ itemId: 100, change: -600, kind: "sale", saleId: "sale-1" });
  expect(movements[1]).toMatchObject({ itemId: 101, change: -54, kind: "sale", saleId: "sale-1" });
});

test("logSale on a size with no recipe writes zero movements", async () => {
  const getRecipeForSize = async () => [];
  const recordSale = async (sale: { menuItemSizeId: number; quantity: number }) => ({
    ...sale,
    id: "sale-2",
    createdAt: new Date(),
  });
  const addMovements = async (rows: NewMovement[]): Promise<Movement[]> =>
    rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));

  const movements = await logSale(11, 1, getRecipeForSize, recordSale, addMovements);
  expect(movements).toEqual([]);
});

test("a decimal quantity scales recipe amounts correctly", async () => {
  const getRecipeForSize = async () => recipe;
  const recordSale = async (sale: { menuItemSizeId: number; quantity: number }) => ({
    ...sale,
    id: "sale-3",
    createdAt: new Date(),
  });
  const addMovements = async (rows: NewMovement[]): Promise<Movement[]> =>
    rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));

  const movements = await logSale(10, 1.5, getRecipeForSize, recordSale, addMovements);
  expect(movements[0]?.change).toBe(-300);
  expect(movements[1]?.change).toBe(-27);
});
