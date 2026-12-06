import { describe, expect, test } from "bun:test";
import { formatMl, portionOf, toStockUnits } from "~/features/menu/domain/units";
import { parseMenuText } from "~/features/menu/domain/parse-menu-text";
import { describeSchedule, nextDeliveryDates, shortDay } from "~/features/orders/domain/delivery-schedule";
import { orderMessageText, suggestOrderQty } from "~/features/orders/domain/order-suggestion";

describe("toStockUnits", () => {
  const tin = { contentsMeasure: "g" as const, contentsSize: 395 };
  test("grams of a 395 g tin", () => expect(toStockUnits(790, "g", tin)).toBe(2));
  test("kg converts to g first", () => expect(toStockUnits(0.395, "kg", tin)).toBeCloseTo(1));
  test("litres of a 1000 ml carton", () => expect(toStockUnits(0.5, "L", { contentsMeasure: "ml", contentsSize: 1000 })).toBe(0.5));
  test("the stock unit passes through", () => expect(toStockUnits(3, "unit", tin)).toBe(3));
  test("g against an ml item cannot convert", () => expect(toStockUnits(10, "g", { contentsMeasure: "ml", contentsSize: 1000 })).toBeNull());
  test("g against a counted-each item cannot convert", () => expect(toStockUnits(10, "g", { contentsMeasure: "each", contentsSize: 1 })).toBeNull());
});

describe("portions", () => {
  test("a 395 ml cup from a 5 L batch", () => expect(portionOf(395, 5000)).toBeCloseTo(0.079));
  test("no batch size means one recipe per drink", () => expect(portionOf(395, null)).toBe(1));
  test("formatMl", () => {
    expect(formatMl(5000)).toBe("5 L");
    expect(formatMl(395)).toBe("395 ml");
  });
});

describe("parseMenuText", () => {
  test("typed lines with units", () => {
    expect(parseMenuText("Teh tarik: black tea 8 g, condensed milk 30 g, fresh milk 100 ml\nMilo dinosaur: Milo 30 g, fresh milk 200 ml")).toEqual([
      { name: "Teh tarik", ingredients: [{ name: "black tea", amount: 8, measure: "g" }, { name: "condensed milk", amount: 30, measure: "g" }, { name: "fresh milk", amount: 100, measure: "ml" }] },
      { name: "Milo dinosaur", ingredients: [{ name: "Milo", amount: 30, measure: "g" }, { name: "fresh milk", amount: 200, measure: "ml" }] },
    ]);
  });
  test("spoken numbers and units", () => {
    expect(parseMenuText("Teh tarik: black tea eight grams, condensed milk thirty grams, fresh milk a hundred mil")[0]?.ingredients).toEqual([
      { name: "black tea", amount: 8, measure: "g" },
      { name: "condensed milk", amount: 30, measure: "g" },
      { name: "fresh milk", amount: 100, measure: "ml" },
    ]);
  });
  test("glued units and missing amounts", () => {
    expect(parseMenuText("Kopi: kopi powder 20g, sugar")[0]?.ingredients).toEqual([
      { name: "kopi powder", amount: 20, measure: "g" },
      { name: "sugar", amount: null, measure: "unit" },
    ]);
  });
  test("a drink with no recipe", () => expect(parseMenuText("Iced lemon tea")).toEqual([{ name: "Iced lemon tea", ingredients: [] }]));
});

describe("delivery schedule", () => {
  // 2026-12-07 is a Monday.
  const mwf = { mode: "days" as const, days: [1, 3, 5], every: null, leadDays: 1 };
  test("set weekdays after the lead time", () => expect(nextDeliveryDates(mwf, "2026-12-07", 3)).toEqual(["2026-12-09", "2026-12-11", "2026-12-14"]));
  test("same-day ordering includes today", () => expect(nextDeliveryDates({ ...mwf, leadDays: 0 }, "2026-12-07", 1)).toEqual(["2026-12-07"]));
  test("every few days", () => expect(nextDeliveryDates({ mode: "every", days: [], every: 3, leadDays: 1 }, "2026-12-07", 2)).toEqual(["2026-12-08", "2026-12-11"]));
  test("any day", () => expect(nextDeliveryDates({ mode: "any", days: [], every: null, leadDays: 2 }, "2026-12-07", 1)).toEqual(["2026-12-09"]));
  test("no schedule gives no dates", () => expect(nextDeliveryDates({ mode: "none", days: [], every: null, leadDays: 0 }, "2026-12-07")).toEqual([]));
  test("descriptions", () => {
    expect(describeSchedule(mwf)).toBe("Delivers Mon, Wed, Fri · order 1 day before");
    expect(shortDay("2026-12-09")).toBe("Wed 9 Dec");
  });
});

describe("orders", () => {
  test("suggests up to the target in whole packs", () => expect(suggestOrderQty(2, 6, 12, 6)).toBe(12));
  test("nothing when not low", () => expect(suggestOrderQty(8, 6, 12, null)).toBe(0));
  test("no level set means no suggestion", () => expect(suggestOrderQty(0, 0, 0, null)).toBe(0));
  test("friendly and short messages", () => {
    const lines = [{ name: "Fresh milk", quantity: 18, unit: "carton" }];
    expect(orderMessageText("Metro Dairy", "Wed 9 Dec", lines, "Friendly")).toBe("Hi Metro Dairy, please deliver on Wed 9 Dec:\n- Fresh milk: 18 carton\nThank you!");
    expect(orderMessageText("Metro Dairy", null, lines, "Short")).toBe("Order:\n- Fresh milk: 18 carton");
  });
});
