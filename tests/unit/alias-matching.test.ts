import { describe, expect, test } from "bun:test";
import { findMatchingItem, normalizeName } from "~/features/stock/domain/alias-matching";
import type { StockItem } from "~/features/stock/domain/types";

function item(id: number, name: string): StockItem {
  return {
    id,
    name,
    unit: "each",
    contentsMeasure: "each",
    contentsSize: 1,
    packSize: null,
    thresholdQty: 0,
    targetQty: 0,
    supplierId: null,
  };
}

describe("normalizeName", () => {
  test("lower-cases and strips punctuation", () => {
    expect(normalizeName("Cond. Milk")).toBe("cond milk");
  });

  test("folds a simple plural", () => {
    expect(normalizeName("Oats")).toBe("oat");
  });

  test("does not fold a word ending in double s", () => {
    expect(normalizeName("Glass")).toBe("glass");
  });
});

describe("findMatchingItem", () => {
  const items = [item(1, "Oat milk"), item(2, "Condensed milk")];

  test("matches the exact item name", () => {
    expect(findMatchingItem("Oat milk", items, [])).toBe(1);
  });

  test("matches regardless of case and punctuation", () => {
    expect(findMatchingItem("OAT. MILK", items, [])).toBe(1);
  });

  test("matches a simple plural", () => {
    expect(findMatchingItem("oat milks", items, [])).toBe(1);
  });

  test("matches a saved alias", () => {
    const aliases = [{ stockItemId: 2, alias: "COND MILK 395G CTN" }];
    expect(findMatchingItem("cond milk 395g ctn", items, aliases)).toBe(2);
  });

  test("returns null for an unknown name", () => {
    expect(findMatchingItem("durian", items, [])).toBeNull();
  });
});
