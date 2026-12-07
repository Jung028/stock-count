import { describe, expect, test } from "bun:test";
import { formatMl, portionOf, toStockUnits } from "~/features/menu/domain/units";
import { parseMenuText } from "~/features/menu/domain/parse-menu-text";
import { deliveryDayLabel, deliversOn, describeSchedule, nextDeliveryDates, orderByDay, scheduleDays, scheduleLead, shortDay } from "~/features/orders/domain/delivery-schedule";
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
  test("the prototype's words", () => {
    expect(scheduleDays(mwf)).toBe("Mon, Wed, Fri");
    expect(scheduleDays({ ...mwf, days: [1, 2, 3, 4, 5] })).toBe("Weekdays (Mon to Fri)");
    expect(scheduleDays({ mode: "every", days: [], every: 3, leadDays: 0 })).toBe("Every 3 days");
    expect(scheduleDays({ mode: "any", days: [], every: null, leadDays: 0 })).toBe("Any day, on request");
    expect(scheduleLead(mwf)).toBe("Order by the day before");
    expect(deliveryDayLabel("2026-12-07", "2026-12-07")).toBe("Today · Mon 7 Dec");
    expect(deliveryDayLabel("2026-12-08", "2026-12-07")).toBe("Tomorrow · Tue 8 Dec");
    expect(orderByDay("2026-12-09", mwf)).toBe("Tue 8 Dec");
    expect(deliversOn(mwf, "2026-12-08")).toBe(false);
  });
});

describe("orders", () => {
  test("suggests up to the target in whole packs", () => expect(suggestOrderQty(2, 6, 12, 6)).toBe(12));
  test("nothing when not low", () => expect(suggestOrderQty(8, 6, 12, null)).toBe(0));
  test("no level set means no suggestion", () => expect(suggestOrderQty(0, 0, 0, null)).toBe(0));
  test("friendly and short messages", () => {
    const lines = [{ name: "Fresh milk", quantity: 18, unit: "carton" }];
    expect(orderMessageText("Metro Dairy", "Wed 9 Dec", lines, "Friendly", "Kopi & Co")).toBe("Hi Metro Dairy, order for Kopi & Co:\n- Fresh milk: 18 carton\nDelivery Wed 9 Dec\nThanks!");
    expect(orderMessageText("Metro Dairy", null, lines, "Short")).toBe("Order:\n- Fresh milk: 18 carton\nDelivery day to be confirmed");
  });
});

describe("invoiceTotal", () => {
  test("adds quantity times price and rounds to cents", async () => {
    const { invoiceTotal } = await import("~/features/count/domain/invoice-total");
    expect(invoiceTotal([{ quantity: 1, price: 45 }, { quantity: 2, price: 52.105 }, { quantity: 3, price: null }])).toBe(149.21);
    expect(invoiceTotal([])).toBe(0);
  });
});

describe("suggestForWeek", () => {
  test("below the level: back up to the target", async () => {
    const { suggestForWeek } = await import("~/features/orders/domain/order-suggestion");
    expect(suggestForWeek({ qty: 2, thresholdQty: 6, targetQty: 12, daysLeft: 1, counted: true })).toBe(10);
    expect(suggestForWeek({ qty: 8, thresholdQty: 6, targetQty: 12, daysLeft: 1, counted: true })).toBe(0);
    expect(suggestForWeek({ qty: 9, thresholdQty: 0, targetQty: 0, daysLeft: 2, counted: true })).toBe(23);
    expect(suggestForWeek({ qty: 0, thresholdQty: 0, targetQty: 0, daysLeft: null, counted: false })).toBeNull();
  });
});
