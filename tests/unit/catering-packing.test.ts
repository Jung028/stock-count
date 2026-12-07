import { describe, expect, test } from "bun:test";
import { calcPacking, defaultPackRules, packWeek, sampleOrder, sayLine, type PackOrder } from "~/features/catering/domain/packing";

const rules = defaultPackRules();
const order = (source: PackOrder["source"], deliveryDate: string, lines: [string, number, string[]?][]): PackOrder => ({
  id: "o1", source, deliveryDate, attendees: null, reference: "",
  lines: lines.map(([dish, qty, options]) => ({ dish, qty, options: options ?? [] })),
});
const run = (orders: PackOrder[], extra: Partial<Parameters<typeof calcPacking>[0]> = {}) =>
  calcPacking({ orders, rules, stock: {}, sparePct: 0, today: "2026-12-07", range: null, ...extra });

describe("catering packing (prototype rules)", () => {
  test("a unit rule packs n items per dish; a head rule packs one per N people", () => {
    const result = run([order("platters", "2026-12-08", [["Rice", 2]]), order("buffet", "2026-12-09", [["Steamed Rice", 25]])]);
    expect(result.days[0]!.items).toEqual({ SHARE: 2, SHAREL: 2 });
    expect(result.days[1]!.items).toEqual({ TRAY: 3, TRAYL: 3 });
  });

  test("a band rule picks the container by total pieces, and asks for a check above the last band", () => {
    expect(run([order("platters", "2026-12-08", [["Spring Roll", 4]])]).days[0]!.items).toEqual({ E7: 1 });
    expect(run([order("platters", "2026-12-08", [["Spring Roll", 15]])]).days[0]!.items).toEqual({ 650: 1 });
    expect(run([order("platters", "2026-12-08", [["Spring Roll", 30]])]).check).toContain("chilli sauce over 60 pieces");
  });

  test("an option can add items; other options are listed when no rule covers them", () => {
    const result = run([order("boxes", "2026-12-08", [["Chicken Satay and Rice", 2, ["Extra Mixed Veg"]], ["Nasi Goreng (Individual Box)", 1, ["Prawn", "1/2 Rice, 1/2 Veg"]]])]);
    expect(result.days[0]!.items).toEqual({ BOX: 3, BOXL: 3, LABEL: 3, E16: 2, E16L: 2 });
    expect(result.options).toEqual(["1/2 Rice, 1/2 Veg"]);
  });

  test("a dish with no rule is listed and counts nothing; guessed rules ask for a check", () => {
    const result = run([order("platters", "2026-12-08", [["Mystery stew", 3], ["Plain Roti", 10]])]);
    expect(result.unknown).toEqual([{ source: "platters", dish: "Mystery stew", qty: 3 }]);
    expect(result.check).toEqual(["Plain roti"]);
    expect(result.days[0]!.items).toEqual({});
  });

  test("to order = need plus spare, rounded up, less stock; past days and other weeks are not counted", () => {
    const orders = [order("platters", "2026-12-08", [["Rice", 10]]), order("platters", "2026-12-01", [["Rice", 99]]), order("platters", "2026-12-20", [["Rice", 50]])];
    const result = run(orders, { stock: { SHARE: 3 }, sparePct: 10, range: packWeek("2026-12-07", 0) });
    expect(result.suggestion.SHARE).toEqual({ need: 10, have: 3, toOrder: 8 });
    expect(result.suggestion.SHAREL).toEqual({ need: 10, have: 0, toOrder: 11 });
  });

  test("samples fall in next week and every sample dish has a rule", () => {
    for (const source of ["platters", "boxes", "buffet"] as const) {
      const sample = sampleOrder(source, "2026-12-07");
      const week = packWeek("2026-12-07", 1);
      expect(sample.deliveryDate >= week.from && sample.deliveryDate <= week.to).toBe(true);
      expect(run([{ ...sample, id: "s" }]).unknown).toEqual([]);
    }
  });

  test("rule lines read in words", () => {
    expect(sayLine({ kind: "unit", item: "BOX", n: 2 })).toBe("2 × Meal box each");
    expect(sayLine({ kind: "head", item: "TRAY", per: 10 })).toBe("1 × Share tray for every 10 people");
    expect(sayLine({ kind: "extra", match: "extra mixed veg", add: ["E16", "E16L"] })).toBe('"extra mixed veg" adds E16 container + E16 lid');
  });
});
