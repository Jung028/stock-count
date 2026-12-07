import type { Movement } from "~/features/stock/domain/types";
import type { LineProblem } from "~/features/stock/domain/line-problems";

export function isProblems(outcome: Movement[] | LineProblem[]): outcome is LineProblem[] {
  // An empty array is never actually a LineProblem[] here — confirmDraft only returns `problems`
  // when problems.length > 0 (an all-skipped invoice draft confirms with zero movements, which is
  // success, not a problem) — but [].every(...) is vacuously true, so guard it explicitly.
  if (outcome.length === 0) return false;
  return outcome.every((entry) => typeof entry === "string");
}
