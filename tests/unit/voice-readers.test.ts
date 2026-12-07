import { describe, expect, test } from "bun:test";
import { countPrompt, parseCountReading } from "~/features/count/infrastructure/ai-text-parser";
import { menuPrompt, parseMenuReading } from "~/features/menu/infrastructure/ai-menu-reader";

describe("count reading", () => {
  const known = [
    { name: "Kopi Powder", unit: "pack", otherNames: ["kopi"] },
    { name: "Condensed Milk", unit: "tin", otherNames: [] },
  ];

  test("the instructions carry every known name, its unit and other names, and the words said", () => {
    const prompt = countPrompt("copy powder sixteen packs", known);
    expect(prompt).toContain("Kopi Powder (pack; also called: kopi)");
    expect(prompt).toContain("Condensed Milk (tin)");
    expect(prompt).toContain("copy powder sixteen packs");
    expect(prompt).toMatch(/misheard/i);
    expect(prompt).toMatch(/correct/i);
  });

  test("keeps good lines with what was heard, and drops lines with no name or a bad quantity", () => {
    const lines = parseCountReading(
      JSON.stringify({
        lines: [
          { name: "Kopi Powder", quantity: 16, unit: "pack", heard: "copy powder sixteen packs" },
          { name: "  ", quantity: 2, unit: "tin", heard: "uh" },
          { name: "Kaya", quantity: -1, unit: "jar", heard: "kaya minus one" },
          { name: "Kaya", quantity: 3, unit: "jar", heard: "kaya three jars" },
        ],
      }),
    );
    expect(lines).toEqual([
      { name: "Kopi Powder", quantity: 16, unit: "pack", heard: "copy powder sixteen packs" },
      { name: "Kaya", quantity: 3, unit: "jar", heard: "kaya three jars" },
    ]);
  });

  test("a reply that isn't the expected shape is an error, so the rules parser takes over", () => {
    expect(() => parseCountReading("not json")).toThrow();
    expect(() => parseCountReading(JSON.stringify({ items: [] }))).toThrow();
  });
});

describe("menu reading", () => {
  test("the instructions carry stock names, menu names and the words said", () => {
    const prompt = menuPrompt("kopi c twenty grams copy powder", ["Kopi Powder", "Carnation Milk"], ["Kopi"]);
    expect(prompt).toContain("Kopi Powder");
    expect(prompt).toContain("Carnation Milk");
    expect(prompt).toContain("Existing menu items: Kopi");
    expect(prompt).toContain("kopi c twenty grams copy powder");
  });

  test("keeps dishes and ingredients, with a blank amount allowed and unknown measures dropped", () => {
    const items = parseMenuReading(
      JSON.stringify({
        items: [
          {
            name: "Kopi C",
            ingredients: [
              { name: "Kopi Powder", amount: 20, measure: "g", heard: "twenty grams copy powder" },
              { name: "Sugar", amount: null, measure: "g", heard: "some sugar" },
              { name: "Ice", amount: 2, measure: "scoops", heard: "two scoops ice" },
            ],
          },
          { name: " ", ingredients: [] },
        ],
      }),
    );
    expect(items).toEqual([
      {
        name: "Kopi C",
        ingredients: [
          { name: "Kopi Powder", amount: 20, measure: "g" },
          { name: "Sugar", amount: null, measure: "g" },
        ],
      },
    ]);
  });
});
