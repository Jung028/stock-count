import { describe, expect, test } from "bun:test";
import { cateringNeeds, matchDish, piecesOnHand, type CateringOrder } from "~/features/catering/domain/needs";

const container = { stockItemId: 1, name: "650 container", unit: "each", qty: 1 };
const lid = { stockItemId: 2, name: "650 lid", unit: "each", qty: 1 };
const menu = [
  { id: 10, name: "Nasi Lemak (Individual Box)", extras: [container, lid] },
  { id: 11, name: "Nasi Goreng (Individual Box)", extras: [container] },
  { id: 12, name: "Satay Tofu and Rice", extras: [] },
];

function order(id: string, deliveryDate: string, lines: CateringOrder["lines"]): CateringOrder {
  return { id, orderRef: id, deliveryDate, lines, createdAt: "2026-12-07T00:00:00Z" };
}

const today = "2026-12-07";

describe("cateringNeeds", () => {
  test("multiplies dish qty by per-serving extras", () => {
    const result = cateringNeeds([order("a", "2026-12-08", [{ dish: "Nasi Lemak", qty: 5, menuItemId: 10 }])], menu, new Map([[1, 20]]), today);
    expect(result.needs).toEqual([
      { stockItemId: 1, name: "650 container", unit: "each", need: 5, have: 20, buy: 0, by: "2026-12-08" },
      { stockItemId: 2, name: "650 lid", unit: "each", need: 5, have: 0, buy: 5, by: "2026-12-08" },
    ]);
  });

  test("sums the same extra across dishes and orders", () => {
    const result = cateringNeeds(
      [
        order("b", "2026-12-10", [{ dish: "Nasi Lemak", qty: 3, menuItemId: 10 }]),
        order("a", "2026-12-08", [
          { dish: "Nasi Lemak", qty: 5, menuItemId: 10 },
          { dish: "Nasi Goreng", qty: 15, menuItemId: 11 },
        ]),
      ],
      menu,
      new Map(),
      today,
    );
    const row = result.needs.find((need) => need.stockItemId === 1)!;
    expect(row.need).toBe(23);
    expect(row.buy).toBe(23);
    expect(row.by).toBe("2026-12-08");
  });

  test("ignores orders before today", () => {
    const result = cateringNeeds([order("old", "2026-12-06", [{ dish: "Nasi Lemak", qty: 5, menuItemId: 10 }])], menu, new Map(), today);
    expect(result.needs).toEqual([]);
  });

  test("lists unmatched dishes and dishes with no extras", () => {
    const result = cateringNeeds(
      [
        order("a", "2026-12-08", [
          { dish: "Bundaberg", qty: 1, menuItemId: null },
          { dish: "Satay Tofu and Rice", qty: 1, menuItemId: 12 },
        ]),
        order("b", "2026-12-09", [
          { dish: "Bundaberg", qty: 2, menuItemId: null },
          { dish: "Satay Tofu and Rice", qty: 1, menuItemId: 12 },
        ]),
      ],
      menu,
      new Map(),
      today,
    );
    expect(result.unmatched).toEqual(["Bundaberg"]);
    expect(result.noExtras).toEqual([{ menuItemId: 12, name: "Satay Tofu and Rice" }]);
  });
});

describe("matchDish", () => {
  test("matchDish ignores case and extra spaces", () => {
    expect(matchDish("  nasi  lemak (individual box) ", [{ id: 1, name: "Nasi Lemak (Individual Box)" }])).toBe(1);
    expect(matchDish("Fanta (375ML)", [{ id: 1, name: "Nasi Lemak (Individual Box)" }])).toBeNull();
  });
});

describe("piecesOnHand", () => {
  test("turns packs of pieces into pieces, leaves other items as counted", () => {
    const onHand = piecesOnHand([
      { id: 1, qty: 2, contentsMeasure: "each", contentsSize: 50 },
      { id: 2, qty: 3, contentsMeasure: "ml", contentsSize: 1000 },
      { id: 3, qty: 7, contentsMeasure: "each", contentsSize: 1 },
    ]);
    expect([...onHand]).toEqual([[1, 100], [2, 3], [3, 7]]);
  });
});

describe("matchDish with catering names", () => {
  test("matches a catering name, ignoring case and spacing", () => {
    const menu = [{ id: 3, name: "Hainanese Chicken Rice", aliases: ["Hainanese Chicken with Rice (Individual Box)"] }];
    expect(matchDish("  hainanese  chicken with rice (individual box) ", menu)).toBe(3);
    expect(matchDish("Hainanese Chicken Rice", menu)).toBe(3);
  });
});
