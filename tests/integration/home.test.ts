import { expect, test } from "bun:test";
import { Route } from "../../src/routes/index";

test("home route has a component", () => {
  expect(typeof Route.options.component).toBe("function");
});
