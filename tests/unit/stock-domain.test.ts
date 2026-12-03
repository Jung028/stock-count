import { describe, expect, test } from "bun:test";
import { unitsAdded } from "~/features/stock/domain/unit-maths";
import { lineProblems } from "~/features/stock/domain/line-problems";
import type { DraftLine } from "~/features/stock/domain/types";

function line(overrides: Partial<DraftLine> = {}): DraftLine {
  return {
    stockItemId: null,
    name: "Oat milk",
    quantity: 1,
    cartonSize: 1,
    packSize: 1,
    resolution: "confirmed",
    skipped: false,
    ...overrides,
  };
}

describe("unitsAdded", () => {
  test("a loose item: quantity only", () => {
    expect(unitsAdded(line({ quantity: 5, cartonSize: 1, packSize: 1 }))).toBe(5);
  });

  test("a carton item: quantity x carton size", () => {
    expect(unitsAdded(line({ quantity: 2, cartonSize: 6, packSize: 1 }))).toBe(12);
  });

  test("a pack item: quantity x pack size", () => {
    expect(unitsAdded(line({ quantity: 3, cartonSize: 1, packSize: 4 }))).toBe(12);
  });

  test("a carton of packs: quantity x carton size x pack size", () => {
    expect(unitsAdded(line({ quantity: 2, cartonSize: 6, packSize: 4 }))).toBe(48);
  });

  test("allows decimal quantities (half a bag)", () => {
    expect(unitsAdded(line({ quantity: 0.5, cartonSize: 1, packSize: 1 }))).toBe(0.5);
  });
});

describe("lineProblems", () => {
  test("a pending line is unmatched", () => {
    expect(lineProblems(line({ resolution: "pending", quantity: 1 }))).toEqual(["unmatched"]);
  });

  test("a negative quantity is invalid", () => {
    expect(lineProblems(line({ resolution: "confirmed", quantity: -1 }))).toEqual(["invalid-quantity"]);
  });

  test("a pending line with a negative quantity has both problems", () => {
    expect(lineProblems(line({ resolution: "pending", quantity: -1 }))).toEqual(["unmatched", "invalid-quantity"]);
  });

  test("a clean temporary (new item) line has no problems", () => {
    expect(lineProblems(line({ resolution: "temporary", quantity: 2 }))).toEqual([]);
  });

  test("a clean confirmed line has no problems", () => {
    expect(lineProblems(line({ resolution: "confirmed", quantity: 2 }))).toEqual([]);
  });
});
