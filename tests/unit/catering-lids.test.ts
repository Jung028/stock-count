import { describe, expect, test } from "bun:test";
import { defaultContainers, defaultDishRules } from "~/features/catering/domain/default-rules";
import { forecastLids, matchDish, suggestLidOrder } from "~/features/catering/domain/lid-forecast";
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
    expect(f.days[0]!.big).toBe(3);
    expect(f.days[0]!.small).toBe(4); // 2 chicken boxes + 2 soup E7
    expect(f.days[0]!.containers["E7"]).toBe(2);
    expect(f.unknown).toEqual([]);
  });
  test("unknown dishes are listed and add no lids", () => {
    const f = forecastLids([order("2026-12-10", [["Nasi lemak", 5], ["Wonton", 1]])], defaultDishRules, defaultContainers);
    expect(f.days[0]!.big).toBe(1);
    expect(f.unknown).toEqual([{ orderId: "2026-12-10", dish: "Nasi lemak", quantity: 5 }]);
  });
  test("same date adds up, dates sort", () => {
    const f = forecastLids(
      [order("2026-12-12", [["Laksa", 1]], "b"), order("2026-12-10", [["Laksa", 2]], "a"), order("2026-12-12", [["Har mee", 4]], "c")],
      defaultDishRules, defaultContainers);
    expect(f.days.map((d) => [d.date, d.big])).toEqual([["2026-12-10", 2], ["2026-12-12", 5]]);
    expect(f.totals.big).toBe(7);
  });
  test("an edited rule changes the result", () => {
    const rules = [...defaultDishRules, { key: "satay", label: "Satay", parts: [{ container: "E16", per: 1 }] }];
    const containers = defaultContainers.map((c) => (c.code === "E16" ? { ...c, lid: "big" as const } : c));
    const f = forecastLids([order("2026-12-10", [["Satay", 3]])], rules, containers);
    expect(f.days[0]!.big).toBe(3);
    expect(f.days[0]!.small).toBe(0);
  });
  test("a rule that names an unknown container is a problem, not a silent zero", () => {
    const rules = [{ key: "x", label: "X", parts: [{ container: "ZZ", per: 1 }] }];
    expect(() => forecastLids([order("2026-12-10", [["X", 1]])], rules, defaultContainers)).toThrow("ZZ");
  });
});

describe("suggestLidOrder", () => {
  test("need 100, buffer 10%, on hand 30 -> 80", () => {
    expect(suggestLidOrder({ small: 100, big: 0 }, { small: 30, big: 0 }, 10).small.toOrder).toBe(80);
  });
  test("enough on hand -> 0", () => {
    expect(suggestLidOrder({ small: 10, big: 10 }, { small: 50, big: 50 }, 10).big.toOrder).toBe(0);
  });
  test("zero need -> 0", () => {
    expect(suggestLidOrder({ small: 0, big: 0 }, { small: 0, big: 0 }, 10).small.toOrder).toBe(0);
  });
  test("rounds up", () => {
    expect(suggestLidOrder({ small: 7, big: 0 }, { small: 0, big: 0 }, 10).small.toOrder).toBe(8);
  });
});

describe("forecastCateringLids use case", () => {
  test("ignores past dates and reads through the port", async () => {
    const source = { listUpcoming: async () => [order("2026-12-01", [["Laksa", 9]]), order("2026-12-05", [["Laksa", 2]])] };
    const r = await forecastCateringLids({ source, today: "2026-12-02", stock: { small: 0, big: 1 }, bufferPct: 0 });
    expect(r.forecast.totals.big).toBe(2);
    expect(r.suggestion.big.toOrder).toBe(1);
  });
});
