import { expect, test } from "bun:test";
import { ESLint } from "eslint";
import config from "../../eslint.config.js";

async function lint(filePath: string, code: string) {
  const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: config as never, cwd: process.cwd() });
  const [res] = await eslint.lintText(code, { filePath });
  return res?.messages.filter((m) => m.ruleId === "no-restricted-imports") ?? [];
}

test("domain may not import from ui", async () => {
  expect((await lint("src/features/stock/domain/x.ts", 'import "~/features/stock/ui/Screen";')).length).toBe(1);
});

test("domain may not import from infrastructure", async () => {
  expect((await lint("src/features/stock/domain/x.ts", 'import "~/features/stock/infrastructure/repo";')).length).toBe(1);
});

test("application may not import from ui or infrastructure", async () => {
  expect((await lint("src/features/stock/application/x.ts", 'import "~/features/stock/ui/S";')).length).toBe(1);
  expect((await lint("src/features/stock/application/x.ts", 'import "~/features/stock/infrastructure/r";')).length).toBe(1);
});

test("ui may import application and domain", async () => {
  expect((await lint("src/features/stock/ui/x.ts", 'import "~/features/stock/application/a"; import "~/features/stock/domain/d";')).length).toBe(0);
});

test("infrastructure may not import ui", async () => {
  expect((await lint("src/features/stock/infrastructure/x.ts", 'import "~/features/stock/ui/S";')).length).toBe(1);
});
