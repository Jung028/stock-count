import { expect, test } from "bun:test";
import { daysLeft } from "~/features/stock/domain/days-left";

test("steady: a real average gives a real number of days", () => {
  expect(daysLeft(140, 10)).toBe(14);
});

test("zero: sale history exists but none in the window gives unknown, not 0 or Infinity", () => {
  expect(daysLeft(100, 0)).toBeNull();
});

test("missing: no sale history at all gives unknown", () => {
  expect(daysLeft(100, undefined)).toBeNull();
});
