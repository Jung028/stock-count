import { expect, test } from "bun:test";
import { isProblems } from "~/features/count/domain/confirm-outcome";
import type { Movement } from "~/features/stock/domain/types";
import type { LineProblem } from "~/features/stock/domain/line-problems";

test("an empty confirmDraft result (an all-skipped invoice draft) is read as success, not problems", () => {
  // confirmDraft returns Movement[] (possibly empty, e.g. every line on an invoice draft was
  // skipped) on success, and only ever returns LineProblem[] when problems.length > 0. An empty
  // array must never be misread as "problems" — [].every(...) is vacuously true, which is the
  // bug this guards against.
  const outcome: Movement[] | LineProblem[] = [];

  expect(isProblems(outcome)).toBe(false);
});

test("a non-empty LineProblem[] is read as problems", () => {
  const outcome: Movement[] | LineProblem[] = ["unmatched"];

  expect(isProblems(outcome)).toBe(true);
});

test("a non-empty Movement[] is read as success", () => {
  const outcome: Movement[] | LineProblem[] = [{ id: 1, itemId: 1, change: 2, kind: "delivery", createdAt: new Date() }];

  expect(isProblems(outcome)).toBe(false);
});
