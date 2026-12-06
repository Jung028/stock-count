import { expect, test } from "bun:test";
import { setupSteps } from "~/features/home/domain/setup-steps";

const none = { counted: false, invoiced: false, menu: false, ordered: false };

test("a new shop has 0 of 4 done and the first step is next", () => {
  const setup = setupSteps(none);
  expect(setup.doneCount).toBe(0);
  expect(setup.steps.map((step) => step.title)).toEqual([
    "Count one shelf",
    "Upload an invoice",
    "Import or add your menu",
    "Make an order",
  ]);
  expect(setup.nextIndex).toBe(0);
});

test("the next step is the first one not done, even out of order", () => {
  const setup = setupSteps({ ...none, counted: true, menu: true });
  expect(setup.doneCount).toBe(2);
  expect(setup.nextIndex).toBe(1);
});

test("all done hides the checklist", () => {
  expect(setupSteps({ counted: true, invoiced: true, menu: true, ordered: true }).nextIndex).toBeNull();
});
