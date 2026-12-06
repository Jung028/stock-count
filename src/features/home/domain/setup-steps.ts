export interface SetupFacts {
  counted: boolean;
  invoiced: boolean;
  menu: boolean;
  ordered: boolean;
}

export type SetupTarget = "/count" | "/invoice" | "/menu" | "/orders";

export interface SetupStep {
  title: string;
  hint: string;
  to: SetupTarget;
  done: boolean;
}

export function setupSteps(facts: SetupFacts): { steps: SetupStep[]; doneCount: number; nextIndex: number | null } {
  const steps: SetupStep[] = [
    { title: "Count one shelf", hint: "Say what you see on one shelf.", to: "/count", done: facts.counted },
    { title: "Upload an invoice", hint: "We match its items to your stock names.", to: "/invoice", done: facts.invoiced },
    { title: "Import or add your menu", hint: "Link each recipe to your stock.", to: "/menu", done: facts.menu },
    { title: "Make an order", hint: "Use what is running low.", to: "/orders", done: facts.ordered },
  ];
  const next = steps.findIndex((step) => !step.done);
  return { steps, doneCount: steps.filter((step) => step.done).length, nextIndex: next < 0 ? null : next };
}
