# T-015: Invoice lines Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a delivery's units be added to stock — typed in by hand or read from a photographed invoice — through the same draft/review/confirm path a count uses, skipping any line already covered by a more recent count.

**Architecture:** `Draft` gains a `source` ("count"/"invoice") and an optional `date`; `DraftLine` gains `skipped`. A new `recordInvoice` application function (typed rows, or rows read from a photo by a new Anthropic-vision adapter) builds the draft exactly as `recordCount` does. `confirmDraft` branches on `source`: `"count"` keeps its existing reconcile-to-absolute math, `"invoice"` adds each non-skipped line's units as a `"delivery"` movement. One new route, `invoice.tsx`, mirrors `count.tsx`.

**Tech Stack:** Bun, TanStack Start, Supabase/Postgres, Anthropic API (`claude-haiku-4-5`, vision).

**Spec:** `docs/superpowers/specs/2026-12-03-invoice-lines-design.md`

## Global Constraints

- `movements` is add-only; nothing here updates or deletes a row (AGENTS.md).
- Stock on hand is always a derived sum over `movements`, never stored (AGENTS.md, `stock_on_hand` view).
- Confirm gates on `lineProblems()` being empty across every line, same as count (FR-05, reused unchanged).
- Run tests as `bun run test`, not bare `bun test` (`--max-concurrency=1`; the shared local Postgres database races otherwise).
- Run the dev server as `bun --bun node_modules/.bin/vite dev`, not `bun run dev`.
- Lint, typecheck (after `bun run build`, which generates `routeTree.gen.ts`) and build must all pass before commit of the final task.
- NFR-01: the Confirm control sits in the lower half of a 390×844 screen, every tap target at least 44px, no hover-only control.
- UI-RULES 9: nothing is written until Confirm is pressed. UI-RULES 44: every line uses the one shared row layout (name on top, then quantity/unit/status).

## Review Focus

- An invoice line dated exactly on the item's latest count date must NOT be skipped — DR-32 says "before", not "on or before"; an off-by-one here silently drops a real delivery. (Task 3)
- An item with no prior count at all (no row in `latestCountDates()`) must default to not-skipped — a `Map` lookup returning `undefined` must not be mistaken for "counted now". (Task 3)
- Two raw lines on one invoice with the same item name (seen in the real sample, `docs/Test Data/Invoices/IMG_2376.jpeg`: "Original Spring Water 24unit 600ml" twice) must become two independent draft lines, not merged into one. (Task 4)
- A photo-reader reply that isn't valid JSON, or is missing `date`/`lines`, must throw a clear error rather than silently returning a malformed draft. (Task 6)
- Confirming an invoice draft where every line ended up `skipped` must still mark the draft confirmed and write zero movements, not throw. (Task 5)

---

## Task 1: Branch, migration, domain types, repository round-trip

**Files:**
- Create: `supabase/migrations/20261204000000_invoice_lines.sql`
- Modify: `src/features/stock/domain/types.ts`
- Modify: `src/features/count/infrastructure/draft-repository.ts`
- Modify: `src/features/count/application/record-count.ts` (its `Draft` literal needs `source: "count"` once `source` is required)
- Modify: `src/features/count/application/match-lines.ts` (its `DraftLine` construction needs `skipped: false` once `skipped` is required — every line starts not-skipped; `recordInvoice`, Task 3, overrides it afterward for invoice lines)
- Test: `tests/integration/draft-repository.test.ts`, `tests/unit/match-lines.test.ts`, `tests/unit/record-count.test.ts`, `tests/unit/stock-domain.test.ts` — all four already build `DraftLine`/`Draft` literals (full grep: every file in the repo referencing `cartonSize` or a `resolution:` literal is exactly these four plus `confirm-draft.test.ts`, handled in Task 4); each needs `skipped`/`source` added so the new required fields don't break its `toEqual`/type-check

**Interfaces:**
- Produces: `Draft.source: "count" | "invoice"`, `Draft.date?: string` (ISO date, present only when `source === "invoice"`), `DraftLine.skipped: boolean`. `save`/`get` carry all three through to/from the `drafts`/`draft_lines` tables — this repository maps columns explicitly (no generic spread), so every new field needs its own line in both `save`'s insert and `get`'s `toDraftLine`.

- [ ] **Step 1: Branch**

Run: `git switch -c feature/invoice-lines main` (main already has T-015's prerequisite, T-014, merged).

- [ ] **Step 2: Write the migration**

`supabase/migrations/20261204000000_invoice_lines.sql`:
```sql
alter table drafts add column if not exists source text not null default 'count' check (source in ('count', 'invoice'));
alter table drafts add column if not exists date date;
alter table draft_lines add column if not exists skipped boolean not null default false;
```

- [ ] **Step 3: Apply and confirm it's idempotent**

Run: `supabase db reset` (or `supabase start` if already running, then re-run the migration file twice via `psql $DATABASE_URL -f supabase/migrations/20261204000000_invoice_lines.sql`) — second run must not error, per this repo's existing idempotency habit.

- [ ] **Step 4: Add the fields to `src/features/stock/domain/types.ts`**

Extend the existing `Draft` and `DraftLine` interfaces with the fields above. No behavior yet — `lineProblems()` and `unitsAdded()` are untouched.

- [ ] **Step 5: Write the failing round-trip assertions**

Add to `tests/integration/draft-repository.test.ts` (match its existing style — read the file first):
```ts
test("save/get round-trips an invoice draft's source, date and each line's skipped flag", async () => {
  const draft: Draft = { id: crypto.randomUUID(), source: "invoice", date: "2026-09-15", lines: [{ ...someMatchedLine, skipped: true }] };
  await save(draft);
  const back = await get(draft.id);
  expect(back?.source).toBe("invoice");
  expect(back?.date).toBe("2026-09-15");
  expect(back?.lines[0]?.skipped).toBe(true);
});
test("a plain count draft still round-trips with source \"count\" and no date", async () => { /* guards the existing path */ });
```

- [ ] **Step 6: Run them, confirm they fail**

Run: `DATABASE_URL=... bun run test` — expect FAIL (columns exist from Step 3, but `save`/`get` don't read or write them yet).

- [ ] **Step 7: Update `draft-repository.ts`**

`save`: the initial insert becomes `insert into drafts (id, source, date) values (${draft.id}, ${draft.source}, ${draft.date ?? null}) on conflict (id) do nothing` (re-saves only ever touch `draft_lines`, same as today — a draft's `source`/`date` are set once, at creation); add `skipped: line.skipped` to the `draft_lines` insert's per-row object.
`get`: select `source`, `date` alongside `id` from `drafts`; add `skipped` to `DraftLineRow` and to `toDraftLine`'s return. Confirm empirically whether the driver returns `date` as a `Date` or a string and convert to the domain's ISO-string shape accordingly (`.toISOString().slice(0, 10)` if it's a `Date`) — the test from Step 5 will tell you which.

- [ ] **Step 8: Run them, confirm they pass**

Run: `DATABASE_URL=... bun run test` — expect PASS.

- [ ] **Step 9: Fix the now-broken build**

Two required fields ripple into existing code and its tests:
- `record-count.ts`'s `const draft: Draft = { id: crypto.randomUUID(), lines }` needs `source: "count"` added.
- `match-lines.ts`'s pushed `DraftLine` object needs `skipped: false` added (every line starts not-skipped; only `recordInvoice`, Task 3, ever sets it `true`).
- `tests/unit/match-lines.test.ts`'s two `toEqual([{...}])` literals each need `skipped: false` added, to match `matchLines`'s now-changed output shape.
- `tests/unit/record-count.test.ts`'s `toEqual` similarly expects `draft.lines` (built via `matchLines`) without `skipped` — add `skipped: false` to its two expected line objects.
- `tests/unit/stock-domain.test.ts`'s local `line()` helper is declared `: DraftLine` (the full type, not a `Pick`) — add `skipped: false` to the object it returns, even though neither `unitsAdded` nor `lineProblems` reads it (both take narrower `Pick<DraftLine, ...>` parameter types); this is a type-level fix only, no test semantics change.

Run: `bun run typecheck && bun run test` — expect both PASS.

- [ ] **Step 10: Commit**

```bash
git add supabase/migrations/20261204000000_invoice_lines.sql src/features/stock/domain/types.ts src/features/count/infrastructure/draft-repository.ts src/features/count/application/record-count.ts src/features/count/application/match-lines.ts tests/integration/draft-repository.test.ts tests/unit/match-lines.test.ts tests/unit/record-count.test.ts tests/unit/stock-domain.test.ts
git commit -m "feat(stock): persist source/date/skipped for invoice drafts (T-015)"
```

## Task 2: `MovementRepository.latestCountDates()`

**Files:**
- Modify: `src/features/stock/infrastructure/movement-repository.ts`
- Test: `tests/integration/movement-repository.test.ts`

**Interfaces:**
- Consumes: the `movements` table (`item_id`, `kind`, `created_at`), unchanged.
- Produces: `latestCountDates(): Promise<Map<number, Date>>` — one entry per item that has at least one `kind = 'count'` movement, value is the latest `created_at`.

- [ ] **Step 1: Write the failing test**

There is no existing multi-item seeding helper in this file — `beforeAll` seeds exactly one `stock_items` row into `itemId`, and `movements.item_id` has a `not null references stock_items (id)` foreign key, so a second item must be a real inserted row, not an arbitrary number. Add a second item the same inline way `beforeAll` does (a second `insert into stock_items (...) returning id`, e.g. "Durian"), either in `beforeAll` or at the top of this test — read the file first and match its style:
```ts
test("latestCountDates returns the most recent count date per item, omitting items never counted", async () => {
  const [durian] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Durian', 'each', 'each', 1, null) returning id
  `; // match this file's beforeAll column list/values exactly; adjust supplier_id if it's not nullable
  const durianId = Number(durian.id);
  await add([{ itemId, change: 5, kind: "count" }]);
  await add([{ itemId: durianId, change: 1, kind: "delivery" }]); // not a count — must be absent below
  const dates = await latestCountDates();
  expect(dates.get(itemId)).toBeInstanceOf(Date);
  expect(dates.has(durianId)).toBe(false);
});
```

- [ ] **Step 2: Run it, confirm it fails**

Run: `DATABASE_URL=... bun run test` — expect FAIL, `latestCountDates is not a function`.

- [ ] **Step 3: Implement `latestCountDates(): Promise<Map<number, Date>>`**

One query: `select item_id, max(created_at) as created_at from movements where kind = 'count' group by item_id`. Build the `Map` from the rows.

- [ ] **Step 4: Run it, confirm it passes**

Run: `DATABASE_URL=... bun run test` — expect PASS.

- [ ] **Step 5: Add `latestCountDates` to `C-002` in `docs/CONTRACTS.md`**

- [ ] **Step 6: Commit**

```bash
git add src/features/stock/infrastructure/movement-repository.ts tests/integration/movement-repository.test.ts docs/CONTRACTS.md
git commit -m "feat(stock): MovementRepository.latestCountDates (T-015)"
```

## Task 3: `recordInvoice` application function

**Files:**
- Create: `src/features/count/application/record-invoice.ts`
- Test: `tests/unit/record-invoice.test.ts`

**Interfaces:**
- Consumes: `matchLines(lines: ParsedLine[], findByAlias: FindByAlias): Promise<DraftLine[]>` (existing, exact signature — it does *not* take `items`; it only resolves each line via `findByAlias` and sets `cartonSize`/`packSize` to `1`). `ParsedLine` (`name`, `quantity`, `unit`) from `count/domain/types.ts`, reused as-is for the raw rows — don't invent a new inline type.
- Produces: `recordInvoice(date: string, rawLines: ParsedLine[], findByAlias: FindByAlias, latestCountDates: Map<number, Date>, save: SaveDraft) => Promise<Draft>` (reuse `FindByAlias`/`SaveDraft` exactly as `record-count.ts` defines/uses them).

- [ ] **Step 1: Write the failing tests**

`tests/unit/record-invoice.test.ts`, fakes for `findByAlias`/`save` (same fake-style as `tests/unit/record-count.test.ts` — read that file first and match its shape):
```ts
test("a line whose item's latest count is before the invoice date is not skipped", async () => { /* latestCountDates has itemId -> yesterday; invoice date today */ });
test("a line whose item's latest count is on the invoice date is not skipped", async () => { /* exact-date boundary, Review Focus #1 */ });
test("a line whose item's latest count is after the invoice date is skipped", async () => { /* Review Focus #1 */ });
test("a line whose item has no entry in latestCountDates is not skipped", async () => { /* Review Focus #2 */ });
test("two raw lines with the same matched item both appear as separate draft lines", async () => { /* Review Focus #3 */ });
test("every draft line has source \"invoice\" and the draft carries the given date", async () => {});
```

- [ ] **Step 2: Run them, confirm they fail**

Run: `bun run test` — expect FAIL, module not found.

- [ ] **Step 3: Implement `recordInvoice`**

Call `matchLines(rawLines, findByAlias)` to get resolved `DraftLine[]`; for each, set `skipped = line.stockItemId != null && latestCountDates.has(line.stockItemId) && new Date(date) < latestCountDates.get(line.stockItemId)!` (strictly less-than — Review Focus #1; absent from the map means never counted, so `has()` guards Review Focus #2). Build the `Draft` with a fresh `crypto.randomUUID()`, `source: "invoice"`, the given `date`, these lines, save it, return it.

- [ ] **Step 4: Run them, confirm they pass**

Run: `bun run test` — expect PASS.

- [ ] **Step 5: Add `U-006 recordInvoice` to `docs/CONTRACTS.md`, status `implemented`**

- [ ] **Step 6: Commit**

```bash
git add src/features/count/application/record-invoice.ts tests/unit/record-invoice.test.ts docs/CONTRACTS.md
git commit -m "feat(count): recordInvoice, skip lines already counted (T-015, FR-08)"
```

## Task 4: `confirmDraft` branches on source

**Files:**
- Modify: `src/features/count/application/confirm-draft.ts`
- Test: `tests/unit/confirm-draft.test.ts`

**Interfaces:**
- Consumes: `Draft.source`, `DraftLine.skipped` (Task 1).
- Produces: no signature change to `confirmDraft` — same inputs/outputs, new internal branch.

- [ ] **Step 1: Add `source: "count"` to the file's existing fixtures, then write the failing tests**

`source` is now required on `Draft`, so the existing `cleanDraft`/`problemDraft` module-level fixtures at the top of `tests/unit/confirm-draft.test.ts` no longer type-check — add `source: "count"` to each (they represent count drafts; this doesn't change what they test). Then add new tests (match the file's existing fake style):
```ts
test("an invoice draft adds each non-skipped line's units as a delivery movement", async () => { /* assert addMovements called with [{itemId, change: unitsAdded(line), kind: "delivery"}], one per non-skipped line */ });
test("a skipped line in an invoice draft writes no movement for that line", async () => { /* Review Focus #5, partial case */ });
test("an invoice draft where every line is skipped confirms the row and writes zero movements", async () => { /* Review Focus #5 */ });
test("a count draft's existing reconcile behavior is unchanged", async () => { /* guards against the branch breaking the old path */ });
```

- [ ] **Step 2: Run them, confirm they fail**

Run: `bun run test` — expect FAIL (current code always does the count math).

- [ ] **Step 3: Implement the branch in `confirmDraft`**

After the existing `lineProblems` gate, branch on `draft.source`: `"count"` keeps the existing `map` exactly as it is today; `"invoice"` filters out `skipped` lines, then maps each remaining line to `{ itemId: line.stockItemId, change: unitsAdded(line), kind: "delivery" }` (no `onHand` lookup needed for this branch — it's purely additive). `stockItemId` is `number | null` on the type, but `lineProblems` already refused any `pending` (`stockItemId === null`) line above, so narrow it the same way the existing count branch does (`if (line.stockItemId === null) throw new Error(...)`) rather than asserting. Pass the resulting `newMovements` (possibly empty) to `addMovements` and `confirmRow` exactly as today.

- [ ] **Step 4: Run them, confirm they pass**

Run: `bun run test` — expect PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/count/application/confirm-draft.ts tests/unit/confirm-draft.test.ts
git commit -m "feat(count): confirmDraft adds delivery movements for invoice drafts (T-015, FR-07)"
```

## Task 5: Invoice-flow integration test

**Files:**
- Create: `tests/integration/invoice-flow.test.ts`

**Interfaces:**
- Consumes: `recordInvoice` (Task 3), `confirmDraft` (Task 4), `latestCountDates`/`add`/`onHand` (Task 2 + existing `MovementRepository`), `findByAlias`/`list` (existing `StockItemRepository`), `save`/`get` (existing `DraftRepository`).

- [ ] **Step 1: Write the failing test**

Seed a stock item (same inline style as `movement-repository.test.ts`'s `beforeAll`), then back-date a count for it to "yesterday" — `add()` has no date parameter (it always writes `created_at default now()`), so insert that one row directly: `sql\`insert into movements (item_id, change, kind, created_at) values (${itemId}, 5, 'count', now() - interval '1 day')\``. Call `recordInvoice("today's ISO date", [{name: item's seeded name, quantity: 2, unit: "CTN"}, {name: "unmatched item", quantity: 1, unit: "each"}], findByAlias, await latestCountDates(), save)` against the real repositories (`findByAlias`/`save` from the existing `stock-item-repository`/`draft-repository` infrastructure, same as `count-flow.test.ts` wires them). Assert the matched line is not skipped, the unmatched one is `pending`. Remove the unmatched line via `save` (same pattern `count-flow.test.ts` uses). `confirmDraft`, then assert `onHand()` includes the added units for that item.

- [ ] **Step 2: Run it, confirm it fails**

Run: `DATABASE_URL=... bun run test` — expect FAIL until the wiring above is exactly right.

- [ ] **Step 3: Fix wiring until it passes**

No new production code expected here — this proves Tasks 1-4 compose correctly end to end.

- [ ] **Step 4: Run it, confirm it passes**

Run: `DATABASE_URL=... bun run test` (twice, for migration idempotency) — expect PASS both times.

- [ ] **Step 5: Commit**

```bash
git add tests/integration/invoice-flow.test.ts
git commit -m "test(count): invoice-flow integration test (T-015)"
```

## Task 6: `ai-invoice-reader.ts` (photo reading, C-009)

**Files:**
- Create: `src/features/count/infrastructure/ai-invoice-reader.ts`
- Test: `tests/unit/ai-invoice-reader.test.ts`

**Interfaces:**
- Consumes: `ParsedLine` (`name`, `quantity`, `unit`) from `count/domain/types.ts`, reused for `lines`.
- Produces: `parseInvoiceReading(responseText: string): { date: string; lines: ParsedLine[] }` (pure, exported, unlike `ai-text-parser.ts`'s private `extractJsonArray` — Review Focus #4 needs this testable); `readInvoicePhoto(image: Uint8Array, mimeType: string): Promise<{ date: string; lines: ParsedLine[] }>` (the Anthropic call, matches `C-009`; its result feeds `recordInvoice` (Task 3) directly).

- [ ] **Step 1: Write the failing tests for the pure part**

`tests/unit/ai-invoice-reader.test.ts`:
```ts
test("parses a valid reply into date and lines", () => {
  const reply = '{"date":"2026-09-15","lines":[{"name":"Original Spring Water 1.5 Ltr 12unit","quantity":2,"unit":"CTN"}]}';
  expect(parseInvoiceReading(reply)).toEqual({ date: "2026-09-15", lines: [{ name: "Original Spring Water 1.5 Ltr 12unit", quantity: 2, unit: "CTN" }] });
});
test("throws a clear error when the reply has no JSON object", () => {
  expect(() => parseInvoiceReading("sorry, I can't read this image")).toThrow();
});
test("throws when the JSON is missing \"lines\"", () => {
  expect(() => parseInvoiceReading('{"date":"2026-09-15"}')).toThrow();
});
```

- [ ] **Step 2: Run them, confirm they fail**

Run: `bun run test` — expect FAIL, module not found.

- [ ] **Step 3: Implement `parseInvoiceReading`**

Extract the first `{...}` object via regex (same style as `ai-text-parser.ts`'s array regex, adapted to an object), `JSON.parse` it, then throw if `date` is not a string or `lines` is not an array (Review Focus #4).

- [ ] **Step 4: Implement `readInvoicePhoto(image, mimeType)`**

Same shape as `ai-text-parser.ts`'s `aiTextParser`: read `ANTHROPIC_API_KEY` from `process.env`, throw if unset; `fetch` the Messages API with `model: "claude-haiku-4-5"`, one user message whose `content` is `[{type: "image", source: {type: "base64", media_type: mimeType, data: <base64 of image>}}, {type: "text", text: <prompt asking for the exact JSON shape parseInvoiceReading expects>}]`; pass the reply's text through `parseInvoiceReading`.

- [ ] **Step 5: Run the unit tests, confirm they pass**

Run: `bun run test` — expect PASS. (No test calls `readInvoicePhoto` itself — no `ANTHROPIC_API_KEY` this session, same as `ai-text-parser.ts`.)

- [ ] **Step 6: Set `C-009 InvoicePhotoReader` to `implemented` in `docs/CONTRACTS.md`**, noting "untested live" exactly as the spec does.

- [ ] **Step 7: Commit**

```bash
git add src/features/count/infrastructure/ai-invoice-reader.ts tests/unit/ai-invoice-reader.test.ts docs/CONTRACTS.md
git commit -m "feat(count): ai-invoice-reader, photographed invoice entry (T-015, FR-07)"
```

## Task 7: `invoice.tsx` route and records update

**Files:**
- Create: `src/routes/invoice.tsx`
- Modify: `src/routes/index.tsx` (link to it, per `UI-STRUCTURE.md`'s existing "Add invoice" nav item)
- Modify: `docs/CONTRACTS.md`, `docs/REQUIREMENTS.md` (FR-07, FR-08 -> done), `docs/TASKS.md` (T-015 -> review or done, your call based on gate results), `docs/PROGRESS.md`, `docs/AGENT-ACTIONS-LOG.md`

**Interfaces:**
- Consumes: `recordInvoice` (Task 3), `confirmDraft` (Task 4), `readInvoicePhoto` (Task 6), `findByAlias`/`list` (existing), `save`/`get`/`confirm` (existing `DraftRepository`), `add`/`onHand`/`latestCountDates` (existing + Task 2).

- [ ] **Step 1: Build the route**

Two entry points per the spec: a file input ("Upload a photo") that reads the file, calls a server function running `readInvoicePhoto` then `recordInvoice` with its result, and shows the returned draft; or "Enter manually" — a date field plus an "Add row" grid (name/quantity/unit per row), "Check" calling a server function running `recordInvoice` with the typed rows. Either path lands on the same line list: each line shows name/quantity/unit/resolution, and if `skipped`, a note with an "Add anyway" button that flips it and re-`save`s (mirrors `count.tsx`'s existing "re-save on edit" pattern). "Confirm" (disabled while any line is `pending`) calls a server function running `confirmDraft`; a failed photo read shows the error and offers manual entry. Confirm sits in the lower half, every control ≥44px (NFR-01).

- [ ] **Step 2: Link from `src/routes/index.tsx`**

Add the nav entry alongside the existing links (match how `count.tsx` is already linked there).

- [ ] **Step 3: Verify in a real browser**

Start the dev server (`bun --bun node_modules/.bin/vite dev`); using the playwright browser tool: enter a manual invoice with one line matching a real seeded stock item and one that doesn't, confirm the unmatched line blocks Confirm, remove it, confirm, verify success. Separately, upload `docs/Test Data/Invoices/IMG_2376.jpeg` and confirm the UI's error path if `ANTHROPIC_API_KEY` is unset (expected this session), or the real parsed result if it is set. Check the browser console for errors.

- [ ] **Step 4: Update the records**

`docs/CONTRACTS.md` (all T-015 rows -> `implemented`, except nothing left `proposed`), `docs/REQUIREMENTS.md` (FR-07, FR-08 status), `docs/DATA-RULES.md` (DR-32 `Planned` -> `Done`), `docs/TASKS.md` (T-015 status), `docs/PROGRESS.md` (one line), `docs/AGENT-ACTIONS-LOG.md` (one row, this task's summary).

- [ ] **Step 5: Final gate**

Run: `bun run lint && bun run build && bun run typecheck && bun run test` (twice, for idempotency) — all must pass.

- [ ] **Step 6: Commit, push, open the PR**

```bash
git add -A
git commit -m "feat(count): invoice entry screen, typed and photographed (T-015, FR-07/FR-08)"
git push -u origin feature/invoice-lines
gh pr create --title "feat(count): invoice lines (T-015)" --body "..."
```

Wait for merge before branching for the next task (AGENTS.md's one-branch-in-flight rule).
