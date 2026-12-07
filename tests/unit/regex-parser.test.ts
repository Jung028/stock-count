import { describe, expect, test } from "bun:test";
import { parseTextRegex } from "~/features/count/domain/regex-parser";

describe("parseTextRegex", () => {
  test("the FR-02 example: two clauses joined by 'and'", () => {
    expect(parseTextRegex("two cartons of oat milk and half a bag of beans")).toEqual([
      { name: "oat milk", quantity: 2, unit: "carton" },
      { name: "beans", quantity: 0.5, unit: "bag" },
    ]);
  });

  test("a bare digit quantity", () => {
    expect(parseTextRegex("3 bottles of milk")).toEqual([{ name: "milk", quantity: 3, unit: "bottle" }]);
  });

  test("'half' is 0.5 (DR-33)", () => {
    expect(parseTextRegex("half a bag of flour")).toEqual([{ name: "flour", quantity: 0.5, unit: "bag" }]);
  });

  test("'a' and 'an' are both 1", () => {
    expect(parseTextRegex("a bottle of milk")).toEqual([{ name: "milk", quantity: 1, unit: "bottle" }]);
    expect(parseTextRegex("an orange of juice")).toEqual([{ name: "juice", quantity: 1, unit: "orange" }]);
  });

  test("a clause with no 'of' is dropped, not thrown", () => {
    expect(parseTextRegex("two cartons of oat milk and gibberish")).toEqual([
      { name: "oat milk", quantity: 2, unit: "carton" },
    ]);
  });

  test("an empty string returns no lines", () => {
    expect(parseTextRegex("")).toEqual([]);
  });

  test("the prototype's way: name first, then how many and the unit", () => {
    expect(parseTextRegex("kopi powder, sixteen packs")).toEqual([{ name: "kopi powder", quantity: 16, unit: "pack" }]);
    expect(parseTextRegex("condensed milk 5 tins. fresh milk twenty four cartons")).toEqual([
      { name: "condensed milk", quantity: 5, unit: "tin" },
      { name: "fresh milk", quantity: 24, unit: "carton" },
    ]);
  });
});
