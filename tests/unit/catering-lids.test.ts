import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";
import { defaultContainers, defaultDishRules } from "~/features/catering/domain/default-rules";
import { forecastLids, matchDish, suggestOrder, weekRange } from "~/features/catering/domain/lid-forecast";
import { parseOrderText } from "~/features/catering/domain/parse-order";
import type { CateringOrder } from "~/features/catering/domain/types";
import { forecastCateringLids } from "~/features/catering/application/forecast-catering-lids";

function order(date: string, lines: [string, number][], id = date): CateringOrder {
  return { id, client: "Acme", deliveryDate: date, lines: lines.map(([dish, quantity]) => ({ dish, quantity })) };
}

describe("matchDish", () => {
  test("matches in normal form", () => {
    expect(matchDish("Ipoh Hor-Fun", defaultDishRules)?.key).toBe("ipoh hor fun");
    expect(matchDish("  LAKSA ", defaultDishRules)?.key).toBe("laksa");
  });
  test("an unknown dish is not guessed", () => {
    expect(matchDish("Nasi lemak", defaultDishRules)).toBeNull();
  });
});

describe("forecastLids", () => {
  test("3 laksa and 2 chicken", () => {
    const f = forecastLids([order("2026-12-10", [["Laksa", 3], ["Hainanese chicken", 2]])], defaultDishRules, defaultContainers);
    expect(f.days).toHaveLength(1);
    expect(f.days[0]!.lids["big"]).toBe(3);
    expect(f.days[0]!.lids["small"]).toBe(4); // 2 chicken boxes + 2 soup E7
    expect(f.days[0]!.containers["E7"]).toBe(2);
    expect(f.unknown).toEqual([]);
  });
  test("food types are totalled", () => {
    const f = forecastLids([order("2026-12-10", [["Laksa", 3], ["Rice", 2], ["Nasi goreng platter", 1]])], defaultDishRules, defaultContainers);
    expect(f.totals.foods).toEqual({ noodles: 3, rice: 3 });
  });
  test("unknown dishes are listed and add no lids", () => {
    const f = forecastLids([order("2026-12-10", [["Nasi lemak", 5], ["Wonton", 1]])], defaultDishRules, defaultContainers);
    expect(f.days[0]!.lids["big"]).toBe(1);
    expect(f.unknown).toEqual([{ orderId: "2026-12-10", dish: "Nasi lemak", quantity: 5 }]);
  });
  test("same date adds up, dates sort", () => {
    const f = forecastLids(
      [order("2026-12-12", [["Laksa", 1]], "b"), order("2026-12-10", [["Laksa", 2]], "a"), order("2026-12-12", [["Har mee", 4]], "c")],
      defaultDishRules, defaultContainers);
    expect(f.days.map((d) => [d.date, d.lids["big"]])).toEqual([["2026-12-10", 2], ["2026-12-12", 5]]);
    expect(f.totals.lids["big"]).toBe(7);
  });
  test("an edited rule changes the result", () => {
    const rules = [...defaultDishRules, { key: "satay", label: "Satay", category: "other", parts: [{ container: "E16", per: 1 }] }];
    const containers = defaultContainers.map((c) => (c.code === "E16" ? { ...c, lid: "big" } : c));
    const f = forecastLids([order("2026-12-10", [["Satay", 3]])], rules, containers);
    expect(f.days[0]!.lids["big"]).toBe(3);
    expect(f.days[0]!.lids["small"] ?? 0).toBe(0);
  });
  test("a rule that names an unknown container is a problem, not a silent zero", () => {
    const rules = [{ key: "x", label: "X", category: "other", parts: [{ container: "ZZ", per: 1 }] }];
    expect(() => forecastLids([order("2026-12-10", [["X", 1]])], rules, defaultContainers)).toThrow("ZZ");
  });
  test("dishes with no container, or an unconfirmed rule, are listed to check", () => {
    const f = forecastLids([order("2026-12-10", [["Chicken satay", 6], ["Laksa", 1]])], defaultDishRules, defaultContainers);
    expect(f.needsCheck).toEqual(["Chicken satay"]);
    expect(f.totals.lids).toEqual({ big: 1 });
  });
});

describe("weekRange", () => {
  test("Monday to Sunday, offset in weeks", () => {
    expect(weekRange("2026-12-03", 0)).toEqual({ from: "2026-11-30", to: "2026-12-06" });
    expect(weekRange("2026-12-03", 1)).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(weekRange("2026-12-06", 0)).toEqual({ from: "2026-11-30", to: "2026-12-06" });
  });
});

describe("suggestOrder", () => {
  test("need 100, buffer 10%, on hand 30 -> 80", () => {
    expect(suggestOrder({ small: 100 }, { small: 30 }, 10)["small"]!.toOrder).toBe(80);
  });
  test("enough on hand -> 0", () => {
    expect(suggestOrder({ big: 10 }, { big: 50 }, 10)["big"]!.toOrder).toBe(0);
  });
  test("zero need -> 0, and a type with stock but no need is listed", () => {
    const s = suggestOrder({}, { small: 5 }, 10);
    expect(s["small"]).toEqual({ need: 0, onHand: 5, toOrder: 0 });
  });
  test("rounds up", () => {
    expect(suggestOrder({ small: 7 }, {}, 10)["small"]!.toOrder).toBe(8);
  });
});

describe("parseOrderText", () => {
  const text = readFileSync("tests/fixtures/catering-po-119588-161.txt", "utf8");
  const po = parseOrderText(text);
  test("header", () => {
    expect(po.reference).toBe("PO-119588-161");
    expect(po.client).toBe("Test Customer");
    expect(po.deliveryDate).toBe("2026-12-03");
    expect(po.attendees).toBe(65);
  });
  test("lines", () => {
    expect(po.lines.map((l) => [l.dish, l.quantity])).toEqual([
      ["Plain Roti", 25], ["Tofu & Eggplant Stir Fry", 1], ["Rice", 2], ["Beef Rendang Platter", 2], ["Szechuan Chicken", 2],
      ["Chicken Satay", 6], ["Spring Roll", 4], ["Mee Goreng Platter", 1], ["Nasi Goreng Platter", 1],
      ["Ipoh Char Kway Teow Platter", 1], ["Hainanese Chicken Whole", 3],
    ]);
  });
  test("the same order as pdf.js rows it (name and quantity on one row)", () => {
    const p2 = parseOrderText(readFileSync("tests/fixtures/catering-po-119588-161-pdfjs.txt", "utf8"));
    expect(p2.client).toBe("Test Customer");
    expect(p2.deliveryDate).toBe("2026-12-03");
    expect(p2.lines).toEqual(po.lines);
  });
  test("works when the text arrives with extra spaces", () => {
    const p = parseOrderText("Name:  A B\nDelivery date: Friday 11th December 2026\nDescription Qty Unit* Tax Total\nLaksa (+$1.00)\n 3  $ 10.00  0%  $ 30.00\nSubtotal: $ 30");
    expect(p.deliveryDate).toBe("2026-12-11");
    expect(p.lines).toEqual([{ dish: "Laksa", quantity: 3 }]);
  });
  test("no lines found gives an empty list, not a guess", () => {
    expect(parseOrderText("hello").lines).toEqual([]);
    expect(parseOrderText("hello").deliveryDate).toBeNull();
  });
  test("the real order through the default rules", () => {
    const f = forecastLids([{ id: po.reference, client: po.client, deliveryDate: po.deliveryDate!, lines: po.lines }], defaultDishRules, defaultContainers);
    expect(f.totals.lids).toEqual({ tray: 11, share: 2 });
    expect(f.totals.containers).toEqual({ TRAY: 11, SHARE: 2 });
    expect(f.totals.foods).toEqual({ other: 43, rice: 3, noodles: 2 });
    expect(f.unknown).toEqual([]);
    expect(f.needsCheck).toContain("Plain Roti");
    expect(f.needsCheck).toContain("Chicken Satay");
  });
});

describe("forecastCateringLids use case", () => {
  const source = { listUpcoming: async () => [order("2026-12-01", [["Laksa", 9]]), order("2026-12-05", [["Laksa", 2]]), order("2026-12-09", [["Laksa", 4]])] };
  test("ignores past dates and reads through the port", async () => {
    const r = await forecastCateringLids({ source, today: "2026-12-02", stock: { lids: { big: 1 }, containers: {} }, bufferPct: 0 });
    expect(r.forecast.totals.lids["big"]).toBe(6);
    expect(r.suggestion.lids["big"]!.toOrder).toBe(5);
    expect(r.suggestion.containers["1050"]!.toOrder).toBe(6);
  });
  test("a range keeps only that week", async () => {
    const r = await forecastCateringLids({ source, today: "2026-12-03", range: weekRange("2026-12-03", 1), stock: { lids: {}, containers: {} }, bufferPct: 0 });
    expect(r.forecast.totals.lids["big"]).toBe(4);
  });
});
