import type { DraftLine } from "~/features/stock/domain/types";

export type LineProblem = "unmatched" | "invalid-quantity";

export function lineProblems(line: Pick<DraftLine, "resolution" | "quantity">): LineProblem[] {
  const problems: LineProblem[] = [];
  if (line.resolution === "pending") problems.push("unmatched");
  if (line.quantity < 0) problems.push("invalid-quantity");
  return problems;
}
