import { SQL } from "bun";
import { existsSync } from "node:fs";
import { chromium, type Browser, type Page } from "playwright-core";

// The parity test drives the real app in the machine's own Google Chrome, against its own database
// (<DATABASE_URL's database>_e2e), so it never touches the app's data or the integration tests' database.

export const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const PORT = 5180;
export const BASE = `http://localhost:${PORT}`;

export function chromeInstalled(): boolean {
  return existsSync(CHROME);
}

function e2eUrl(): string {
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error("The parity test needs DATABASE_URL to find a Postgres server.");
  const url = new URL(base);
  url.pathname = `/${url.pathname.slice(1) || "postgres"}_e2e`;
  return url.toString();
}

export async function freshDatabase(): Promise<SQL> {
  const url = e2eUrl();
  const name = new URL(url).pathname.slice(1);
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const server = new SQL(admin.toString());
  const [existing] = await server`select 1 from pg_database where datname = ${name}`;
  if (!existing) await server.unsafe(`create database "${name.replaceAll('"', '""')}"`);
  await server.close();
  const db = new SQL(url);
  await db.unsafe("drop schema if exists public cascade; create schema public;");
  const files = [...new Bun.Glob("*.sql").scanSync({ cwd: "supabase/migrations" })].sort();
  for (const file of files) await db.file(`supabase/migrations/${file}`);
  return db;
}

/** The prototype's sample café, so screens have the same things to show. */
export async function seed(db: SQL): Promise<void> {
  const [metro] = await db`insert into suppliers (name) values ('Metro Dairy') returning id`;
  const [harbour] = await db`insert into suppliers (name) values ('Harbour Coffee Co.') returning id`;
  const [asia] = await db`insert into suppliers (name) values ('Asia Pantry') returning id`;
  const items: [string, string, "g" | "ml" | "each", number, number, number, number, number][] = [
    // name, unit, measure, contents, threshold, target, supplier, counted qty
    ["Kopi powder", "pack", "g", 1000, 6, 12, Number(harbour.id), 16],
    ["Condensed milk", "tin", "g", 395, 8, 24, Number(asia.id), 5],
    ["Coffee packs", "pack", "each", 1, 4, 10, Number(harbour.id), 3],
    ["Green onions", "bunch", "each", 1, 2, 6, Number(asia.id), 6],
    ["Fresh milk", "carton", "ml", 1000, 10, 20, Number(metro.id), 2],
  ];
  for (const [name, unit, measure, contents, threshold, target, supplierId, qty] of items) {
    const [item] = await db`
      insert into stock_items (name, unit, contents_measure, contents_size, threshold_qty, target_qty, supplier_id)
      values (${name}, ${unit}, ${measure}, ${contents}, ${threshold}, ${target}, ${supplierId}) returning id`;
    await db`insert into movements (item_id, change, kind, created_at) values (${item.id}, ${qty}, 'count', now() - interval '3 days')`;
  }
  const [fresh] = await db`select id from stock_items where name = 'Fresh milk'`;
  await db`insert into movements (item_id, change, kind, created_at) values (${fresh.id}, -6, 'sale', now() - interval '2 days')`;
  await db`insert into stock_item_aliases (stock_item_id, alias, source) select id, 'COND MILK 395G', 'invoice' from stock_items where name = 'Condensed milk'`;
}

export interface App {
  stop(): Promise<void>;
}

export async function startApp(): Promise<App> {
  const proc = Bun.spawn(["bun", "--bun", "node_modules/.bin/vite", "dev", "--port", String(PORT), "--strictPort"], {
    env: { ...process.env, NODE_ENV: "development", DATABASE_URL: e2eUrl(), ANTHROPIC_API_KEY: "", CLAUDE_API_KEY_30_DAYS: "", WHISPER_URL: "", VITE_CACHE_DIR: "node_modules/.vite-e2e" },
    stdout: "ignore",
    stderr: "ignore",
  });
  const started = Date.now();
  for (;;) {
    try {
      const response = await fetch(`${BASE}/`);
      if (response.ok) break;
    } catch {
      // not up yet
    }
    if (Date.now() - started > 90_000) {
      proc.kill();
      throw new Error("The parity test's dev server did not start within 90s.");
    }
    await Bun.sleep(500);
  }
  return {
    async stop() {
      proc.kill();
      await proc.exited;
    },
  };
}

/**
 * Fake speech: anything the test sets on window.__speech is "heard" soon after the mic starts.
 * Like the real recognizer in continuous mode, it keeps listening until stop().
 */
const FAKE_SPEECH = `
  class FakeRecognition {
    constructor() { this.continuous = false; this.interimResults = false; this.lang = "en-AU"; }
    start() {
      const text = window.__speech || "";
      setTimeout(() => {
        const result = [{ transcript: text }]; result.isFinal = true;
        this.onresult && this.onresult({ resultIndex: 0, results: [result] });
      }, 150);
    }
    stop() { setTimeout(() => this.onend && this.onend(), 0); }
    abort() {}
  }
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
  navigator.mediaDevices && (navigator.mediaDevices.getUserMedia = async () => new MediaStream());
`;

export async function openBrowser(): Promise<Browser> {
  return chromium.launch({ executablePath: CHROME, headless: true });
}

export async function newPage(browser: Browser, width = 1280, height = 900): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  await context.addInitScript(FAKE_SPEECH);
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  return page;
}

/** Load a screen and wait until React has taken it over, so clicks reach their handlers. */
export async function visit(page: Page, path: string): Promise<void> {
  await page.goto(`${BASE}${path}`);
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
}
