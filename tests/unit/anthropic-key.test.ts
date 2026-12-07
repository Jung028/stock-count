import { expect, test } from "bun:test";
import { anthropicApiKey } from "~/shared/infrastructure/anthropic-key";

test("prefers ANTHROPIC_API_KEY, then CLAUDE_API_KEY_30_DAYS", () => {
  expect(anthropicApiKey({ ANTHROPIC_API_KEY: "a", CLAUDE_API_KEY_30_DAYS: "b" })).toBe("a");
  expect(anthropicApiKey({ CLAUDE_API_KEY_30_DAYS: " b " })).toBe("b");
  expect(anthropicApiKey({ ANTHROPIC_API_KEY: "", CLAUDE_API_KEY_30_DAYS: "b" })).toBe("b");
});

test("throws the ANTHROPIC_API_KEY message when neither is set", () => {
  expect(() => anthropicApiKey({ ANTHROPIC_API_KEY: "", CLAUDE_API_KEY_30_DAYS: "" })).toThrow("ANTHROPIC_API_KEY is not set");
});
