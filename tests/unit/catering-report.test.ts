import { describe, expect, test } from "bun:test";
import { formatAmount, orderReport, relinkOrders, stillToBuy, toBuy, type ReportMenuItem, type ReportRow, type ReportStock } from "~/features/catering/domain/report";
import type { CateringOrder } from "~/features/catering/domain/needs";

const RICE = 1;
const EGG = 2;
const CONTAINER = 3;
const SYRUP = 4;

const stock: ReportStock = new Map([
  [RICE, { qty: 2, unit: "bag", contentsMeasure: "g", contentsSize: 5000 }],
  [EGG, { qty: 1, unit: "tray", contentsMeasure: "each", contentsSize: 30 }],
  [CONTAINER, { qty: 3, unit: "each", contentsMeasure: "each", contentsSize: 1 }],
  [SYRUP, { qty: 1, unit: "bottle", contentsMeasure: "ml", contentsSize: 1000 }],
]);

const nasiLemak: ReportMenuItem = {
  id: 10,
  name: "Nasi Lemak",
  portion: 1,
  ingredients: [
    { stockItemId: RICE, name: "Coconut rice", amount: 150, measure: "g" },
    { stockItemId: EGG, name: "Egg", amount: 1, measure: "each" },
  ],
  extras: [{ stockItemId: CONTAINER, name: "650 container", unit: "each", qty: 1 }],
};

function order(lines: CateringOrder["lines"]): CateringOrder {
  return { id: "o1", orderRef: "R1", deliveryDate: "2026-12-08", lines, createdAt: "2026-12-07T00:00:00Z" };
}

describe("orderReport", () => {
  test("5 x Nasi Lemak with 150 g rice and 1 egg gives rice 750 g, egg 5", () => {
    const report = orderReport(order([{ dish: "Nasi Lemak", qty: 5, menuItemId: 10 }]), [nasiLemak], stock);
    expect(report.dishes.map(({ dish, qty, status }) => ({ dish, qty, status }))).toEqual([{ dish: "Nasi Lemak", qty: 5, status: "ok" }]);
    expect(report.ingredients).toEqual([
      { stockItemId: RICE, name: "Coconut rice", measure: "g", unit: "bag", need: 750, have: 10000, short: 0 },
      { stockItemId: EGG, name: "Egg", measure: "each", unit: "tray", need: 5, have: 30, short: 0 },
    ]);
    expect(report.extras).toEqual([{ stockItemId: CONTAINER, name: "650 container", measure: "each", unit: "each", need: 5, have: 3, short: 2 }]);
  });

  test("the same ingredient in g and kg across dishes is one row in g", () => {
    const friedRice: ReportMenuItem = { id: 11, name: "Fried rice", portion: 1, ingredients: [{ stockItemId: RICE, name: "Coconut rice", amount: 0.2, measure: "kg" }], extras: [] };
    const report = orderReport(
      order([
        { dish: "Nasi Lemak", qty: 2, menuItemId: 10 },
        { dish: "Fried rice", qty: 3, menuItemId: 11 },
      ]),
      [nasiLemak, friedRice],
      stock,
    );
    const rice = report.ingredients.filter((row) => row.stockItemId === RICE);
    expect(rice).toHaveLength(1);
    expect(rice[0]!.need).toBeCloseTo(900);
  });

  test("a batch recipe uses its first size's share per dish", () => {
    const tea: ReportMenuItem = { id: 12, name: "Iced tea", portion: 0.25, ingredients: [{ stockItemId: SYRUP, name: "Syrup", amount: 200, measure: "ml" }], extras: [] };
    const report = orderReport(order([{ dish: "Iced tea", qty: 4, menuItemId: 12 }]), [tea], stock);
    expect(report.ingredients[0]).toMatchObject({ need: 200, have: 1000, short: 0 });
  });

  test("an ingredient in g of an item counted in each has unknown have", () => {
    const odd: ReportMenuItem = { id: 13, name: "Odd", portion: 1, ingredients: [{ stockItemId: EGG, name: "Egg", amount: 50, measure: "g" }], extras: [] };
    const report = orderReport(order([{ dish: "Odd", qty: 2, menuItemId: 13 }]), [odd], stock);
    expect(report.ingredients[0]).toMatchObject({ measure: "g", need: 100, have: null, short: null });
  });

  test("flags dishes not on the menu or with no recipe", () => {
    const bare: ReportMenuItem = { id: 14, name: "Bare", portion: 1, ingredients: [], extras: [] };
    const report = orderReport(
      order([
        { dish: "Bundaberg", qty: 1, menuItemId: null },
        { dish: "Bare", qty: 1, menuItemId: 14 },
      ]),
      [bare],
      stock,
    );
    expect(report.dishes.map((dish) => dish.status)).toEqual(["not-on-menu", "no-recipe"]);
  });
});

describe("relinkOrders", () => {
  test("a dish whose menu item was re-added is matched again by name", () => {
    const [relinked] = relinkOrders(
      [order([
        { dish: "Nasi Lemak", qty: 5, menuItemId: 1 },
        { dish: "Bundaberg", qty: 1, menuItemId: null },
      ])],
      [{ id: 7, name: "nasi lemak" }],
    );
    expect(relinked!.lines.map((line) => line.menuItemId)).toEqual([7, null]);
  });
});

describe("dish rows", () => {
  test("each dish lists what it uses times its qty", () => {
    const report = orderReport(order([{ dish: "Nasi Lemak", qty: 30, menuItemId: 10 }]), [nasiLemak], stock);
    expect(report.dishes[0]!.rows.map((row) => [row.name, row.need])).toEqual([
      ["Coconut rice", 4500],
      ["Egg", 30],
      ["650 container", 30],
    ]);
  });

  test("a dish not on the menu has no rows", () => {
    const report = orderReport(order([{ dish: "Bundaberg", qty: 1, menuItemId: null }]), [nasiLemak], stock);
    expect(report.dishes[0]!.rows).toEqual([]);
  });
});

describe("toBuy", () => {
  function dated(id: string, deliveryDate: string, lines: CateringOrder["lines"]): CateringOrder {
    return { id, orderRef: id, deliveryDate, lines, createdAt: "2026-12-07T00:00:00Z" };
  }

  test("sums every stock item across upcoming orders with the earliest date", () => {
    const rows = toBuy(
      [
        dated("b", "2026-12-10", [{ dish: "Nasi Lemak", qty: 3, menuItemId: 10 }]),
        dated("a", "2026-12-08", [{ dish: "Nasi Lemak", qty: 5, menuItemId: 10 }]),
      ],
      [nasiLemak],
      stock,
      "2026-12-07",
    );
    const container = rows.find((row) => row.stockItemId === CONTAINER)!;
    expect(container).toMatchObject({ need: 8, have: 3, short: 5, by: "2026-12-08" });
    expect(rows.find((row) => row.stockItemId === RICE)).toMatchObject({ need: 1200, by: "2026-12-08" });
  });

  test("leaves out orders before today", () => {
    const rows = toBuy([dated("old", "2026-12-06", [{ dish: "Nasi Lemak", qty: 5, menuItemId: 10 }])], [nasiLemak], stock, "2026-12-07");
    expect(rows).toEqual([]);
  });
});

describe("stillToBuy (Home's card)", () => {
  const row = (name: string, short: number | null, by: string): ReportRow & { by: string } => ({ stockItemId: name.length, name, measure: "g", unit: "kg", need: 100, have: 0, short, by });

  test("keeps what still has to be bought, or can't be checked, in date order; drops what there is enough of", () => {
    const rows = stillToBuy([row("Rice", 0, "2026-12-08"), row("Eggs", null, "2026-12-09"), row("Chicken", 300, "2026-12-08")]);
    expect(rows.map((r) => r.name)).toEqual(["Chicken", "Eggs"]);
  });

  test("amounts read the same as on the Catering page", () => {
    expect(formatAmount(3260, row("Chicken", 3260, "2026-12-08"))).toBe("3.26 kg");
    expect(formatAmount(400, row("Sprouts", 400, "2026-12-08"))).toBe("400 g");
  });
});

describe("relinkOrders with catering names", () => {
  test("a line pointing at nothing matches once its name is linked", () => {
    const [relinked] = relinkOrders(
      [order([{ dish: "Nasi Lemak (Individual Box)", qty: 5, menuItemId: null }])],
      [{ id: 10, name: "Nasi Lemak", aliases: ["Nasi Lemak (Individual Box)"] }],
    );
    expect(relinked!.lines[0]!.menuItemId).toBe(10);
  });
});
