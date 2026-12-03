import { describe, expect, test } from "bun:test";
import { parseText } from "~/features/count/application/parse-text";
import type { TextParser } from "~/features/count/domain/types";

const aiLines = [{ name: "ai item", quantity: 1, unit: "each" }];
const regexLines = [{ name: "regex item", quantity: 2, unit: "bag" }];

const resolvingAi: TextParser = async () => aiLines;
const rejectingAi: TextParser = async () => {
  throw new Error("AI is down");
};
const fakeRegex: TextParser = async () => regexLines;

describe("parseText", () => {
  test("returns the AI's lines when the AI succeeds, without calling regex", async () => {
    let regexCalled = false;
    const trackedRegex: TextParser = async () => {
      regexCalled = true;
      return regexLines;
    };
    const result = await parseText("some text", [], resolvingAi, trackedRegex);
    expect(result).toEqual(aiLines);
    expect(regexCalled).toBe(false);
  });

  test("falls back to the regex parser's lines when the AI rejects, without throwing (NFR-02)", async () => {
    const result = await parseText("some text", [], rejectingAi, fakeRegex);
    expect(result).toEqual(regexLines);
  });
});
