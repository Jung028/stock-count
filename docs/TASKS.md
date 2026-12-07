# Tasks and phase tracker

Update the status of a task the moment it changes. Statuses: `todo`, `doing`, `blocked`, `review`, `done`.
Each feature task has its own branch, spec, plan and tests. Work the tasks in ID order unless `Depends on` says otherwise.

## Phase summary
| Phase | Area | Outcome when the phase is done | Status |
|---|---|---|---|
| 0 | Project setup | A green, empty app with CI, layer rules and a database | done |
| 1 | Stock | A person counts stock by voice or invoice, reviews it, and sees stock on hand | doing (T-010 to T-015 done) |
| 2 | Menu | Sales write usage, so stock falls as drinks are sold | done (T-020, T-021 done) |
| 3 | Orders | The app says what is running low and writes one message per supplier | done (T-030, T-031 done) |
| 4 | Reports and more | History, reports and settings | todo |
| 5 | Research (later) | Decisions on video counting, an own AI model and a POS link | todo |
| 6 | Agentic capture pipeline (proposed, 2026-12-06) | Video/photo/voice chunks reconciled by an agent into count, relationship and need lines, confirmed in one generalised transaction | todo (Q-08 to Q-10 all answered; not yet planned — each task needs its own spec and plan first) |

## Task board
| ID | Phase | Task | Requirements | Branch | Depends on | Status |
|---|---|---|---|---|---|---|
| T-000 | 0 | Repo setup: agent files, docs, CI | none | chore/project-setup | none | review |
| T-001 | 0 | App scaffold | NFR-06 | chore/app-scaffold-finish | T-000 | done |
| T-002 | 0 | Supabase base | NFR-04 | chore/supabase-base | T-001 | done |
| T-010 | 1 | Stock domain | FR-05 | feature/stock-domain | T-001 | done |
| T-011 | 1 | Ledger | FR-06, NFR-03 | feature/ledger | T-002, T-010 | done |
| T-012 | 1 | Voice input and text parser | FR-01, FR-02, NFR-02 | feature/voice-parse | T-010 | done |
| T-013 | 1 | Alias matching | FR-03 | feature/alias-match | T-010, T-011 | done |
| T-014 | 1 | Draft, review and confirm | FR-04, FR-05 | feature/draft-confirm | T-011, T-012, T-013 | done |
| T-015 | 1 | Invoice lines | FR-07, FR-08 | feature/invoice-lines | T-014 | done |
| T-016 | 1 | Retry-safe confirm | NFR-08 | feature/retry-safe-confirm | T-015 | done |
| T-017 | 1 | Design system for count/invoice screens | NFR-05 | feature/design-system-screens | T-016 | done |
| T-020 | 2 | Menu, recipes, cup sizes | FR-09 | feature/menu | T-011 | done |
| T-021 | 2 | Log a sale | FR-10 | feature/log-sale | T-020 | done |
| T-022 | 3 | Catering lid forecast | FR-29 to FR-31 | feature/catering-lids | T-010 | review |
| T-030 | 3 | Days left | FR-11 | feature/days-left | T-021 | done |
| T-031 | 3 | Suppliers and order messages | FR-12, FR-13, FR-21 | feature/orders | T-030 | done |
| T-040 | 4 | History | FR-14 | feature/history | T-014 | todo |
| T-041 | 4 | Reports | FR-15 | feature/reports | T-040 | todo |
| T-042 | 4 | Settings | FR-16 | feature/settings | T-031 | todo |
| T-050 | 5 | Research | FR-17 | feature/research-later | T-031 | todo |
| T-060 | 6 | Phone capture & chunking | FR-32 | feature/capture-chunking | T-016 | blocked |
| T-061 | 6 | Scan lane (speech + visual readers, match, save) | FR-33 | feature/scan-lane | T-060, T-013 | blocked |
| T-062 | 6 | Reconcile agent | FR-34 | feature/reconcile-agent | T-061 | blocked |
| T-063 | 6 | Facts staging & three-way sort | FR-35 | feature/facts-staging | T-062 | blocked |
| T-064 | 6 | Research agent & question inbox | FR-36 | feature/research-agent | T-063 | blocked |
| T-065 | 6 | Confirm transaction v2 (six line types, blocking flags) | FR-38, FR-39 | feature/confirm-v2 | T-016, T-063 | blocked |
| T-066 | 6 | Teach rules by talking + menu walkthrough | FR-37 | feature/teach-rules | T-063 | blocked |
| T-067 | 6 | Read invoice/menu via agent readers, dedupe by content | FR-40 | feature/agent-readers | T-015, T-020 | blocked |
| T-068 | 6 | Conversational phone UI | FR-37, FR-39 | feature/chat-ui | T-065 | blocked |
| T-069 | 6 | Platform: cost tracker, budget guard, eval suite, PII redaction, audit log | NFR-16, NFR-17, NFR-18 | chore/agentic-platform | T-062, T-064 | blocked |
| T-070 | 3 | Match the Voice Stock Prototype (design and interaction) | NFR-05 | feature/reference-ui | T-031 | done |
| T-071 | 3 | Catering from an order PDF (per-dish extras) | FR-29 to FR-31 | feature/reference-ui | T-070 | done |
| T-072 | 3 | Voice reading: listen until Stop, show words live, Claude reads them against your own names (count and menu) | FR-01 to FR-03, FR-09 | feature/reference-ui | T-071 | done |
| T-073 | 3 | Hearing with Whisper on the Mac: record while listening, Whisper hears it with your names as hints, browser words as fallback (`bun run whisper`) | FR-01 to FR-03, FR-09 | feature/reference-ui | T-072 | done |
| T-074 | 3 | Home: "To buy for catering" card (first 4 still to buy, soonest first, "See all N" to the Catering page) | FR-09 | feature/reference-ui | T-071 | done |

Every feature task also needs: spec written, plan written, unit tests, integration test (see Definition of done). Track those in the task's own spec and plan files, not in this table.

---

## Task details

### T-000 Repo setup
- **Goal:** Give every agent the same rules and records.
- **Build:** `AGENTS.md`, `CLAUDE.md`, `docs/*` (requirements, contracts, architecture, coding rules, progress, log), PR template, CI.
- **Done when:** The PR is merged into `main`. CI finds all record files.
- **Status note:** Pushed on `chore/project-setup`, waiting for review.

### T-001 App scaffold
- **Goal:** An empty app that runs, with every quality gate already on.
- **Build:**
  - Bun project with TanStack Start, React 19, Tailwind v4, strict TypeScript.
  - One placeholder home route.
  - ESLint with a rule that stops wrong-way imports (ui -> application -> domain <- infrastructure).
  - Empty feature folders: count, stock, menu, orders, reports, each with domain, application, infrastructure, ui.
  - Scripts: `dev`, `build`, `lint`, `typecheck`, `test`. `.env.example`.
- **Contracts:** none.
- **Tests:** Unit: the layer rule rejects bad imports and allows good ones. Integration: the home route exports a component.
- **Done when:** `bun run lint`, `typecheck`, `test` and `build` all pass, and CI is green.
- **Spec and plan:** `docs/superpowers/specs/2026-12-01-app-scaffold-design.md`, `docs/superpowers/plans/2026-12-01-app-scaffold-plan.md`.
- **Status note:** Done on `chore/app-scaffold-finish`. Added `eslint.config.js` (layer rule via `no-restricted-imports`), `vite.config.ts` (TanStack Start + React + Tailwind v4 plugins), `src/router.tsx`, `src/routes/__root.tsx`, `src/routes/index.tsx` (home route, "Voice Stock Count"), `src/styles.css`, `src/vite-env.d.ts`. Downgraded `typescript` to `^6.0.3` (typescript-eslint 8.74.0 does not yet support TS 7). `bun run lint`, `typecheck`, `test` and `build` all pass; verified the home route renders in a real browser at `localhost:5173`.

### T-002 Supabase base
- **Goal:** A database the app can talk to, with no secrets in the repo.
- **Build:** Supabase project, `supabase/migrations/` folder, first migration for `stock_items`, `stock_item_aliases` and `suppliers`, a server-only client, `.env.example` kept current.
- **Contracts:** Database objects `stock_items`, `stock_item_aliases`, `suppliers`.
- **Tests:** Integration: the migration applies to an empty database; the client reads an inserted row.
- **Done when:** Migrations run from scratch, and a search finds no keys in the repo (NFR-04).
- **Status note:** Done on `chore/supabase-base`. Local dev via Supabase CLI (`bunx supabase start`; no cloud project, see spec for why), not a hosted Supabase project — one can be linked later by pointing `DATABASE_URL` at it, no code changes needed. Migration `supabase/migrations/20261202054851_stock_base.sql` creates `suppliers`, `stock_items`, `stock_item_aliases` (minimal `suppliers`; T-031 adds its order fields). Server-only client `src/shared/infrastructure/db.ts` (`Bun.sql`, keyed only by `DATABASE_URL`). CI runs the same migration against a `postgres:16` service container. Adam still needs to add `DATABASE_URL=` to `.env.example` himself (agent had no file access this session).

### T-010 Stock domain
- **Goal:** The business rules for stock, with no framework code.
- **Build:** `StockItem`, `Draft` and `DraftLine` types; unit maths (units added = quantity x carton size x pack size); `lineProblems()`, the single check for whether a draft line can be confirmed.
- **Contracts:** Domain types, section "Domain types". Update first if a field changes.
- **Tests:** Unit: unit maths for loose, carton and pack items; `lineProblems()` for each problem type; confirmed and temporary lines.
- **Done when:** All rules covered by unit tests, and the domain imports nothing from outside itself.
- **Status note:** Done on `feature/stock-domain`. `src/features/stock/domain/{types,unit-maths,line-problems}.ts`. 10 unit tests (loose/carton/pack/carton-of-packs unit maths; unmatched/invalid-quantity/both/clean `lineProblems` cases). Domain has no imports (enforced by `eslint.config.js`).

### T-011 Ledger
- **Goal:** Stock on hand is always a sum of add-only rows (NFR-03).
- **Build:** `movements` table, `stock_on_hand` view, `MovementRepository` (C-002) on Supabase.
- **Contracts:** C-002, `movements`, `stock_on_hand`.
- **Tests:** Unit: repository against a fake. Integration: add rows, then read on hand; updates and deletes are refused.
- **Done when:** A correction is a new row, and every number on hand traces to rows.
- **Status note:** Done on `feature/ledger`. Migration `supabase/migrations/20261202093610_movements.sql`: `movements` (add-only, `kind` check in count/sale/delivery/correction), a trigger that raises on `UPDATE`/`DELETE`, and the `stock_on_hand` view. `src/features/stock/infrastructure/movement-repository.ts` implements C-002 (`add`, `onHand`); `NewMovement`/`OnHand` added to `src/features/stock/domain/types.ts`. 4 integration tests (sum, running total, UPDATE refused, DELETE refused). `OnHand.daysLeft` is `null` for now (T-030 fills it in). Found and worked around a real bug along the way: `expect(promise).rejects.toThrow()` against a query that fails from a Postgres trigger-raised exception sent `bun test` into an hour-long CPU spin; a plain `try/catch` assertion does not trigger it. No UI shows stock on hand yet, so FR-06/NFR-03 stay `doing` until a screen does.

### T-012 Voice input and text parser
- **Goal:** Turn speech into item lines, even when the AI is down (NFR-02).
- **Build:** `SpeechInput` (C-005) with the Web Speech API; `TextParser` (C-001) with a regex parser; server function `parseText` (S-001) calling claude-haiku-4-5 and falling back to the regex parser on error.
- **Contracts:** C-001, C-005, S-001.
- **Tests:** Unit: regex parser on spoken quantities ("two cartons", "half a bag"). Integration: AI failure falls back to regex with no user-facing error.
- **Done when:** A spoken sentence produces item lines both with and without the AI.
- **Status note:** Done on `feature/voice-parse`. `src/features/count/domain/{types,regex-parser}.ts` (`ParsedLine`, `TextParser`, `parseTextRegex`); `src/features/count/application/parse-text.ts` (`parseText(text, items, ai, regex)`, the fallback composition, kept free of infrastructure imports by taking both parsers as arguments); `src/features/count/infrastructure/{regex-text-parser,ai-text-parser,speech-input}.ts`. 8 new unit tests. `aiTextParser` calls the real Anthropic API (`claude-haiku-4-5`) but has only been exercised through fakes — no `ANTHROPIC_API_KEY` this session; Adam still needs to add that line to `.env.example` himself. `SpeechInput` wraps the browser's `SpeechRecognition`; nothing wires it into a screen yet (T-014).

### T-013 Alias matching
- **Goal:** Match what people say ("oat", "oaty") to the right stock item.
- **Build:** `StockItemRepository` (C-004) with `findByAlias`; an alias matcher in the application layer; an unmatched name becomes a `pending` draft line.
- **Contracts:** C-004.
- **Tests:** Unit: exact, case, plural and unknown names. Integration: parsed lines resolve to stored items.
- **Done when:** Known aliases match, and unknown names are flagged, never guessed.
- **Status note:** Done on `feature/alias-match`. `src/features/stock/domain/alias-matching.ts` (`normalizeName` — lower case, punctuation stripped, simple plural folded; `findMatchingItem`, pure, checks item names then saved aliases); `src/features/stock/infrastructure/stock-item-repository.ts` (`list`, `findByAlias`, both against the real DB); `src/features/count/application/match-lines.ts` (`matchLines(lines, findByAlias)`, the application-layer matcher, kept free of infrastructure imports by taking the lookup as an argument, same pattern as `parseText`). 8 new unit tests, 4 new integration tests (44/44 total, run twice for migration idempotency), lint/typecheck/build all pass. `StockItemRepository.upsert()` stays `proposed`: creating a new item is a person's decision, not matching, and belongs to T-014. DR-08's fuzzy "Check" tier (three closest items on a near-miss) is not built — T-013 only distinguishes exact match from no match, per its own "Done when"; worth a task of its own later. No screen shows a `pending` line yet (T-014).

### T-014 Draft, review and confirm
- **Goal:** Nothing reaches the ledger without a person checking it.
- **Build:** `DraftRepository` (C-003); use cases `recordCount` (U-001) and `confirmDraft` (U-002); count screen with review and edit, one-handed on a phone (NFR-01).
- **Contracts:** C-003, U-001, U-002.
- **Tests:** Unit: confirm is refused while `lineProblems()` is not empty. Integration: voice text -> draft -> fix a line -> confirm -> ledger rows -> stock on hand.
- **Done when:** The full count flow works end to end.
- **Status note:** Done on `feature/draft-confirm`. Migration `supabase/migrations/20261203000000_drafts.sql` (`drafts`, `draft_lines`). `Movement` added to `stock/domain/types.ts`; `MovementRepository.add()` now `returning *`s and returns `Movement[]` (was `void`) so `confirmDraft` can return real movements. `count/infrastructure/draft-repository.ts` (`save`/`get`/`confirm`). `count/application/{record-count,confirm-draft}.ts`: `recordCount` composes the existing `parseText` + `matchLines`; `confirmDraft` gates on `lineProblems()` across every line (all-or-nothing, see the DR-12 note added to `docs/DATA-RULES.md`) and, on a clean draft, writes DR-31's correcting movement (`unitsAdded(line) - currentOnHand, defaulting to 0`). `src/routes/count.tsx`: one phone screen — text/mic input, Parse, per-line quantity edit and remove (each re-saves), Confirm (disabled while any line is `pending`). Driven end to end in a real browser (playwright): parsed a sentence with one matching and one unmatched item, confirmed Confirm was disabled, removed the unmatched line, edited the quantity, confirmed, and verified the written `movements`/`drafts` rows directly in Postgres. 10 new tests (7 unit, 3 integration via file content, several assertions each); full suite 54/54, run three times, lint/typecheck/build all pass.
  Two tooling issues found and fixed along the way, same spirit as T-011's `bun test` hang: (1) TanStack Start's dev-mode route code-splitting (`?tsr-split=component` / `?tss-serverfn-split`) doesn't resolve the tsconfig `"~/"` path alias, even though `vite build` does — fixed with an explicit `resolve.alias` in `vite.config.ts`. (2) `vite dev`'s bin resolves to a `node`-shebang script, so `bun run dev` was actually running the dev server under Node, where `Bun.sql`'s `import ... from "bun"` can't resolve at all; `bun --bun node_modules/.bin/vite dev` forces it onto Bun. Worth a README/AGENTS.md line so this isn't rediscovered. (3) `bun test`'s default `--max-concurrency=20` let integration test files race on the same shared local Postgres (each file's `afterAll` does `drop table ... cascade` on tables another concurrently-running file was still using) — intermittently gave wrong on-hand sums. Fixed by adding `--max-concurrency=1` to the `test` script and CI's `bun test` call; confirmed stable over several repeated runs after the fix.

### T-015 Invoice lines
- **Goal:** Add deliveries from an invoice without double counting.
- **Build:** Typed or photographed invoice lines become draft lines; lines dated before the latest count are skipped (FR-08); same review and confirm path as counts.
- **Contracts:** Likely a new parser port for photos. Add it to `CONTRACTS.md` first.
- **Tests:** Unit: the before-latest-count rule. Integration: an invoice with old and new lines adds only the new ones.
- **Done when:** Skipped lines are shown to the person with a reason.
- **Status note:** Done on `feature/invoice-lines`. Spec and plan written before code (a real sample invoice, `docs/Test Data/Invoices/IMG_2376.jpeg`, arrived during design and put photographed entry in scope rather than deferred). `Draft` gained `source`/`date`, `DraftLine` gained `skipped` (migration `supabase/migrations/20261204000000_invoice_lines.sql`); `MovementRepository.latestCountDates()`; `count/application/record-invoice.ts` (`recordInvoice`, matches lines via the existing `matchLines`, flags `skipped` per line); `confirm-draft.ts` branches on `draft.source` (`"invoice"` writes `+unitsAdded(line)` as `kind: "delivery"` per non-skipped line, `"count"`'s DR-31 math unchanged); `count/infrastructure/ai-invoice-reader.ts` (`readInvoicePhoto`/`parseInvoiceReading`, Anthropic claude-haiku-4-5, untested live — no `ANTHROPIC_API_KEY` this session). Final task (7): `src/routes/invoice.tsx` — "Enter manually" (date field, add/remove row grid, Check) and "Upload a photo" (file input, server-side `readInvoicePhoto` then straight into `recordInvoice`) both land on one line list (name, quantity, resolution; a `skipped` line shows "Already counted — skipped, not added to stock." with an "Add anyway" button that flips the flag and re-`save`s, mirroring `count.tsx`'s edit-and-re-save pattern); Confirm (disabled while any line is `pending`) calls `confirmDraft`; every control `min-h-11`/`min-w-11` (NFR-01), same as `count.tsx`. Linked from `/` alongside "Count stock". Driven end to end in a real browser (`mcp__claude-in-chrome__*`): manual entry with one matched ("Oat milk") and one unmatched line — Confirm stayed disabled, removed the unmatched line, confirmed, verified `movements`/`stock_on_hand` directly in Postgres (`kind: "delivery"`, `change: 2`); a back-dated invoice line against a real `count` movement showed the skipped note, "Add anyway" cleared it, Confirm wrote its delivery movement too; uploaded the real sample invoice photo with no `ANTHROPIC_API_KEY` set and got the UI's error path ("Could not read the photo: ANTHROPIC_API_KEY is not set. Use \"Enter manually\" above instead.") with manual entry still usable alongside it, not a dead end. No app-level console errors in any of this (the only console entries were a pre-existing unrelated browser-extension hydration warning and connection-closed messages from that same extension, not from this app's code). Gate (`lint && build && typecheck && test`) passed clean, run twice. 93/93 tests. Task review found tapping Confirm again after a successful confirm could add the same delivery twice (nothing cleared the draft from screen, and `confirmDraft` had no replay guard); fixed by clearing the draft from `invoice.tsx`'s state right after a successful confirm, re-verified live (one `movements` row, not two) — a narrow client-side mitigation; the real fix (an idempotency key so a retried request is provably safe server-side too) is T-016.

### T-016 Retry-safe confirm
- **Goal:** A lost reply or a flaky connection on one phone never double-adds stock or saves a half-written count.
- **Build:** `confirmDraft` becomes idempotent on the draft id: a retry with the same id returns the first saved result instead of writing again. The idempotency record and every movement row it produces go in one database transaction, so a crash mid-save leaves nothing partial behind for the retry to duplicate. A unique `(draft_id, line_number)` constraint on `movements` is a second guard against the same line landing twice. The Confirm button disables itself the instant it is tapped. If stock changed (a sale or another delivery) since the draft was opened, confirming it shows a warning with the new on-hand figure before applying the draft — no locking, since one phone edits one draft at a time. Duplicate-file checks already in place for invoice and catering-PO uploads are unaffected.
- **Contracts:** A unique index on `movements`; whatever `confirmDraft` needs added to detect and return a prior result for a draft id already confirmed.
- **Tests:** Unit: confirming the same draft id twice returns the first result and writes no new movements; a failure partway through the transaction leaves zero rows, never a short count. Integration: two confirms of the same draft id back to back produce exactly one set of movements; a stale on-hand figure at confirm time surfaces the warning instead of applying silently.
- **Done when:** Replaying the same Confirm request, any number of times from a flaky connection, changes stock at most once.
- **Status note:** Branched `feature/retry-safe-confirm` from `main` (T-015 merged via PR #10). Spec written and builder-checked (`docs/superpowers/specs/2026-12-03-retry-safe-confirm-design.md`): `Draft` splits into `NewDraft`/`Draft` (adds `status`/`createdAt`); `movements` gains `draft_id`/`line_number` and a partial unique index; `confirmDraft` gains a replay guard, a staleness check (skippable with `force`), and a single-transaction write (`addMovementsAndConfirm`) with a unique-violation fallback. Plan written (`docs/superpowers/plans/2026-12-03-retry-safe-confirm-plan.md`), 6 tasks. Task 1 of 6 done: migration `supabase/migrations/20261205000000_retry_safe_confirm.sql` (`movements.draft_id`/`line_number`, partial unique index on `(draft_id, line_number)`), applied twice against local Postgres to confirm idempotency (second run only `NOTICE: ... already exists, skipping`); `types.ts` splits `Draft` into `NewDraft` (`id`/`source`/`date?`/`lines`) and `Draft extends NewDraft` (`+status`, `+createdAt`), `NewMovement` gains `draftId?`/`lineNumber?`, new `StaleWarning` type added; `draft-repository.ts`'s `get()` now selects and returns `status`/`created_at` (confirmed empirically the driver returns it as a `Date`, same as `MovementRow.created_at`), `save()` narrows its parameter to `NewDraft` (body unchanged); fixed the resulting ripple into `record-count.ts`, `record-invoice.ts`, `count.tsx`, `invoice.tsx`, and three test files (`draft-repository.test.ts`, `confirm-draft.test.ts`, `record-invoice.test.ts`) whose `Draft`-typed literals/fakes needed retyping to `NewDraft` or (for `get()`'s fakes in `confirm-draft.test.ts`) an added `status`/`createdAt`. `confirm-draft.ts` itself untouched — no replay/staleness logic yet, that's Task 3. Task 2 of 6 done: `movement-repository.ts` gains `getByDraftId(draftId)` (rows for a draft via `draft_id`, ordered by `line_number`, mapped through the existing `toMovement`), `latestMovementDates(itemIds)` (latest `created_at` per item, any kind, empty map for an empty input), and `addMovementsAndConfirm(rows, draftId)` (`sql.begin`: inserts the rows with `tx`, then updates the draft to `confirmed`/`confirmed_at`, atomically; a repeated `(draft_id, line_number)` rejects with the Postgres unique-violation uncaught, for Task 3 to catch); `add()`'s insert now also writes `draft_id`/`line_number` when present. TDD'd 4 new integration tests (RED: `Export named ... not found`, then GREEN). One deviation from the brief's literal SQL: `latestMovementDates`'s `where item_id = any(${itemIds})` failed against the real `bigint` column (`malformed array literal: "1"`, empirically confirmed even with an explicit `::bigint[]` cast on the bare array) — fixed with `sql.array(itemIds, "bigint")`, which Bun's SQL client needs for an array-typed bind parameter against a typed column. `bun run typecheck && bun run test`: clean, 103/103. Task 3 of 6 done: `confirmDraft` rewritten, in this order: replay guard (an already-`confirmed` draft returns `getByDraftId`'s rows, writes nothing); `lineProblems` gate; staleness check (warns with `StaleWarning` when an item the draft writes moved after `draft.createdAt`; `force: true` skips this step only); one `addMovementsAndConfirm` write with `draftId`/`lineNumber` on every row. A new domain `DraftAlreadyConfirmedError` (thrown by `addMovementsAndConfirm` in place of the raw Postgres `23505`, so application code stays vendor-free, per the lint layer rule) makes `confirmDraft` fall back to the stored rows. `DraftRepository.confirm()` removed. Routes and the `count-flow`/`invoice-flow` integration tests rewired to the new signature; the routes ignore a stale result until Task 5 adds the panel. Fixed an existing `invoice-flow` test bug that failed after 13:00 UTC (it used the UTC date, not the Sydney date). `lint`, `typecheck`, `test` (114/114) pass. Task 4 of 6 done: new `tests/integration/confirm-idempotency.test.ts` (real Postgres, no fakes) proves Tasks 1-3 compose correctly end to end — two sequential `confirmDraft` calls for the same draft id return equal results and leave exactly one set of stored movements; a direct repeated `(draft_id, line_number)` insert rejects with `errno: "23505"`; a repeated item on one real invoice draft writes two distinct rows, not a collision. All three passed first run against the existing implementation (expected, since Tasks 1-3 were already reviewed); verified this wasn't a false pass by temporarily disabling the replay guard and re-running — the sequential-confirm test failed for the right reason, then restored and reconfirmed green. Added a fourth test carried forward from Task 3's review: an FK violation (`item_id` referencing a nonexistent stock item) from `addMovementsAndConfirm` propagates as a plain `SQL.PostgresError` (`errno: "23503"`), never translated into `DraftAlreadyConfirmedError`, and leaves the draft `open`; verified it too catches a regression by temporarily widening the `catch` in `movement-repository.ts` to swallow any `PostgresError`, confirming the test failed, then restoring. `bun run typecheck && DATABASE_URL=... bun run test`: 118/118, run twice, clean. Task 5 of 6 done: `count.tsx`/`invoice.tsx`'s `confirmServerFn` validator takes `{ id, force? }` (the 6-arg `confirmDraft` wiring itself was already done as of Task 3); `Result` gained a `"stale"` kind (`{ kind: "stale", onHand: OnHand[] }`); both `handleConfirm`s take a `force = false` parameter, guard synchronously on a `confirmingRef` (checked before any `await`, so a second tap while one call is in flight is a no-op) in addition to the existing `busy` state, and wrap the server call in `try`/`finally` so `confirmingRef.current`/`busy` reset on every exit path, a thrown error included; `count.tsx` now also clears the draft on a successful confirm (it didn't before — `invoice.tsx` already did). Both routes render an amber `bg-amber-50`/`border-amber-600`/`text-amber-800` stale panel (same classes as `invoice.tsx`'s existing skipped-line panel) in place of the plain green Confirm button whenever `result?.kind === "stale"`, listing each returned on-hand row against the matching draft line's name, with a single "Confirm anyway" button calling `handleConfirm(true)` — no cancel, per the design doc. `lint`, `typecheck`, `test` (118/118) all pass. Task 6 (final, browser verification + records + gate): seeded a real stock item ("Oat milk") and ran migrations against local Postgres (the app itself never calls `runMigrations`, only the test suite does, so this had to be done by hand before a browser could use it), then started the real dev server (`bun --bun node_modules/.bin/vite dev`) and drove `/count` end to end in a real browser (`mcp__claude-in-chrome__*`). Three scenarios, all passed: (1) normal confirm — parsed "2 cartons of oat milk", confirmed, draft cleared, one `movements` row written, verified directly in Postgres; (2) stale warning — opened a new count draft, then behind the scenes inserted a `delivery` movement for the same item directly in Postgres dated after the draft was opened; tapping Confirm in the browser showed the amber "Stock changed since this count started: oat milk: now 12 on hand" panel instead of writing (verified zero rows for that draft id), and "Confirm anyway" then wrote correctly; (3) retry-safety — confirmed a draft normally, captured the real confirm request's exact wire body by monkey-patching `window.fetch` in the browser's own JS context, then replayed that identical request for the same (now-confirmed) draft id: it returned HTTP 200 with the original stored movement (same row id, same timestamp) and Postgres still showed exactly one movement row for that draft, not two. Console checked throughout (`read_console_messages`): the only entries were `Error: Could not establish connection. Receiving end does not exist.`, the same pre-existing unrelated browser-extension messaging noise called out in T-015's note, not an app error. Final gate (`bun run lint && bun run build && bun run typecheck && bun run test`, `DATABASE_URL` set) run twice from a clean database: first run initially showed one failing integration test (`count-flow.test.ts`'s on-hand assertion), traced to leftover rows from this task's own earlier manual browser-testing seed data polluting the DB before the gate ran (the app's seed item collided with a test file's freshly-created same-named item); not a product bug — confirmed by re-running against a clean database (the previous run's own test-file `afterAll` hooks had already dropped every table by the time it finished), which passed 118/118, then run again as the required second pass, also 118/118, lint/build/typecheck clean both times. T-016 is done: all 6 tasks complete, gate green twice, retry-safety and the stale-warning panel verified live against real Postgres, not just through fakes. **Final whole-branch review fix (2026-12-04):** addressed the review's 2 Important findings only (a longer Minor list stayed parked). (1) `confirm-idempotency.test.ts`'s existing "two sequential calls" test never exercised the real race-recovery path — the first call fully completes, including the status flip, before the second's `get(id)` even runs, so it always hits the replay guard, not the unique-index conflict. Added a new test for the true-concurrency path: tried a plain `Promise.all` with the real `get` first, measured it over 20 runs (raced only ~9/20, confirmed via a `conflicts` counter wrapping `addMovementsAndConfirm`), judged not reliable enough, then switched to the review's forced-snapshot fallback — both calls fed the same pre-fetched "open" draft snapshot through a stub `get`, forcing both past the replay guard into the real write path, where the `(draft_id, line_number)` unique index guarantees a conflict; re-ran 20 times, `conflicts === 1` every time. (2) Closed 4 `CONTRACTS.md` gaps against the current code (not the original plan): `movements` row now names the migration file, `draft_id`/`line_number` columns and `movements_draft_line_unique`; `Movement` row lists optional `draftId`/`lineNumber`; `Draft` row split into `NewDraft` and `Draft` (status/createdAt); `U-001 recordCount`'s return type corrected `Draft` -> `NewDraft`. `DraftAlreadyConfirmedError`/`StaleWarning` were already accurate, left alone. Docs-only for (2), no code changes. `lint`, `typecheck`, `DATABASE_URL=... bun run test` (119/119, run three times) all clean.

### T-017 Design system for count/invoice screens
- **Goal:** `count.tsx` and `invoice.tsx` (built in T-014/T-015 with plain Tailwind utility classes) actually follow the master design system this project already defines — `docs/UI-STRUCTURE.md`'s page anatomy, tokens, parts and patterns, and `design/canvas/` as the visual reference — instead of diverging from it (NFR-05).
- **Build:** rebuild those two screens' markup onto `UI-STRUCTURE.md`'s named parts (page anatomy, the line pattern 4.1, draft/review/confirm pattern 4.3, the Alert panel for the skip/stale "needs a decision" cases already built ad hoc) and tokens (colour, type, size/space/shape), with no one-off Tailwind values left standing in for them. No business-logic change — same use cases, same server functions, same tests; this is a visual/structural rebuild of the UI layer only.
- **Contracts:** none expected — UI-layer only.
- **Tests:** existing unit/integration tests must keep passing unchanged (they don't touch markup); a manual/browser pass confirms every screen element against the Section 6 checklist in `UI-STRUCTURE.md`.
- **Done when:** both screens pass that checklist and NFR-05 can move from `todo` to `done`.
- **Status note:** Added 2026-12-03 at Adam's request, queued right after T-016 — both tasks touch the same two route files, so doing them in sequence avoids rebasing one on top of the other mid-flight.
  **2026-12-06:** a chat-prototype UI reviewed alongside the new agentic pipeline (see T-068) proposed a single conversational thread in place of `count.tsx`/`invoice.tsx` as separate per-feature screens. **Q-08 answered 2026-12-06 by Adam: no** — the chat thread supplements these screens as a new "Capture" entry point, it does not replace them. T-017 proceeds on its own schedule, unaffected by T-068.
  **Done (2026-12-06), branch `feature/design-system-screens`.** Spec and plan written first (`docs/superpowers/specs/2026-12-06-design-system-screens-design.md`, `docs/superpowers/plans/2026-12-06-design-system-screens-plan.md`), executed subagent-driven, 3 tasks: (1) added UI-STRUCTURE's colour/type/font tokens as Tailwind v4 `@theme` values in `src/styles.css`; (2) rebuilt `count.tsx`'s JSX onto those tokens and the line/Alert-panel patterns, no handler/signature changes; (3) rebuilt `invoice.tsx`'s JSX the same way, kept visually consistent with `count.tsx` (same pill/hint/Alert-panel classes), `isProblems`'s export unchanged (still used by `tests/unit/invoice-confirm-outcome.test.ts`). Styled only the two real match states the app actually has (confirmed/pending), not the richer Sure/Check/New-item tiers the reference canvas boards show — those need unbuilt matching logic (DR-08), out of scope here. Both screens' Confirm button now reads "Confirm N lines (M still to check)" from live counts, not a static label. Task reviews caught and fixed two real gaps: an `@import` ordering bug that silently dropped the Inter font, and invoice.tsx initially missing the same Confirm-label template count.tsx got. Full gate (`lint`, `build`, `typecheck`, `test`) clean at 119/119 throughout — same count as before the branch, confirming no business-logic regression. Browser-verified live (not just read): both screens driven end to end against real local Postgres, every control ≥44px, every status a word, visible focus rings, no dead "Add as new item"/candidate-chip markup anywhere. NFR-05 → `done`.

### T-020 Menu, recipes, cup sizes
- **Goal:** Know what each drink uses.
- **Build:** Menu items, recipes (item and amount per drink), cup sizes; an editor screen.
- **Contracts:** New tables for menu and recipes. Add them to `CONTRACTS.md` first.
- **Tests:** Unit: recipe amounts per size. Integration: create a drink with sizes and read it back.
- **Done when:** A drink has a recipe for each size.
- **Status note:** **2026-12-06:** T-067 (agent reader for menu/invoice photos, proposed) would read a menu photo into this same data, as a relationship line rather than typed entry. Not a scope conflict — T-067 depends on T-020 existing first — but T-020's editor screen may need a second entry path once T-067 lands; see `docs/superpowers/specs/2026-12-06-agentic-pipeline-design.md`.
  **Done (2026-12-07), branch `feature/menu`.** Spec and plan written first (`docs/superpowers/specs/2026-12-06-menu-design.md`, `docs/superpowers/plans/2026-12-06-menu-plan.md`), executed inline (native, no subagent dispatch — switched from the usual subagent-driven process to conserve budget), 2 tasks: (1) migration for `menu_items`/`menu_item_sizes`/`recipe_lines`, domain types, `MenuRepository` (`C-014`, new) with 5 integration tests (round-trip, replace-not-merge on `setRecipe`, `amount <= 0` rejected, a sizeless item still lists, a bad `menuItemId` rejected); (2) `/menu` screen — add a drink, add a size, pick stock items from a dropdown with an amount, accumulate lines client-side, save the whole recipe in one `setRecipe` call. No stock-ledger writes anywhere in this task. Dropped a planned application-layer wrapper (`manage-menu.ts`) mid-task: it was a pure pass-through with no orchestration logic, so the route calls `MenuRepository` directly instead, matching `count.tsx`'s own precedent (its `saveLinesServerFn`) rather than adding an unneeded layer. Full gate (`lint`, `typecheck`, `test`) clean at 124/124 (119 + 5 new) throughout. Browser-verified live: add item → add size → add two recipe-line fields → save → hard reload — item/size/recipe all persisted and rendered correctly against real local Postgres. FR-09 done.

### T-021 Log a sale
- **Goal:** Selling a drink lowers stock.
- **Build:** Use case `logSale` (U-003) writes usage rows to the ledger; log-sale screen.
- **Contracts:** U-003.
- **Tests:** Unit: a large flat white writes the right rows. Integration: logging a sale lowers stock on hand.
- **Done when:** Usage is traceable to the sale.
- **Status note:** **Done (2026-12-07), branch `feature/log-sale`.** Spec and plan written first (`docs/superpowers/specs/2026-12-07-log-sale-design.md`, `docs/superpowers/plans/2026-12-07-log-sale-plan.md`), executed inline, 2 tasks: (1) a `sales` table (traceability anchor, parallel to `drafts`) and `movements.sale_id`; `MenuRepository.getRecipeForSize` (narrower than `listItems`); the `sales` feature folder (domain/infra/application) with `logSale` taking every repository call as an injected function, same DI pattern as `recordCount` — application code may not import infrastructure directly (the lint layer rule caught this attempted during T-020 too); 7 tests (3 unit on the recipe×quantity math including a decimal quantity, 4 integration including a double-log-is-additive check and a quantity-0 rejection). (2) `/log-sale` screen: pick a drink, a size, a quantity, one button; disabled with an honest reason ("This size has no recipe yet.") when the picked size has no recipe. Full gate clean at 131/131 (124 + 7 new) throughout. Browser-verified live against real local Postgres: oat milk 1000 → 800 → 600 after two sales of a 200ml-recipe flat white (confirms additive, not merged), movement rows correctly tagged with the sale's id, and the no-recipe disabled state shown correctly. FR-10 done, U-003 → implemented.

### T-022 Catering lid forecast
- **Goal:** Know how many small and big lids catering orders will use, and how many to order.
- **Build:** Pure domain (`matchDish`, `forecastLids`, `suggestLidOrder`, editable dish rules); ports C-007 and C-008; use case U-005; a Catering screen in the prototype. PDF reading and WhatsApp are ports only.
- **Contracts:** C-007, C-008, U-005.
- **Also (2026-12-03):** food types, container and lid types beyond small and big, week range, `parseOrderText` for the real order PDF, container order amounts.
- **Tests:** Unit: see the spec.
- **Done when:** An order of known dishes gives lids per day and an order amount; unknown dishes are listed.

### T-030 Days left
- **Goal:** Show how long each item will last.
- **Build:** Daily use from recent usage rows; `daysLeft` on `OnHand`; low-stock list.
- **Contracts:** `OnHand.daysLeft` (derived, never stored).
- **Tests:** Unit: days left with steady, zero and missing history. Integration: usage rows change days left.
- **Done when:** Items under their threshold appear in the low list.
- **Status note:** Done on `feature/days-left`. Judgment call (no prior architecture decision pinned this): a fixed trailing 14-day window, `averageDailyUse` = `sale`-kind consumption in that window / 14. `MovementRepository.averageDailyUse(windowDays)` returns a `Map<number, number>` present only for items with a `sale` movement ever (missing = no history at all; present with `0` = history exists but none in the window — a real, distinct state from missing, both tested separately). Pure domain `src/features/stock/domain/days-left.ts`'s `daysLeft(qty, averageDailyUse)` returns `null` for `undefined` or `0` (never `0` or `Infinity` for "no usage"), a real number otherwise; wired into `MovementRepository.onHand()`, replacing the `null` stub from T-011. New `src/features/orders/` feature (first use of the name): `getLowStock(listStockItems, onHand)` (both injected, matching every prior use case) joins the two into rows for items where `qty < thresholdQty` strictly (an item exactly at threshold is excluded, tested). `src/routes/low-stock.tsx` lists them with a real days-left number or "Unknown", with an honest empty state; linked from `/`. 7 new automated tests (3 unit for `daysLeft`, 4 integration for `averageDailyUse`/`onHand` against real Postgres, including a correction-not-counted case and a near-window-boundary case) plus 1 unit test for `getLowStock`; full gate (lint, build, typecheck, test) clean, 139/139. Driven live in a real browser: seeded one item under threshold (showed "3 days left") and one above (correctly excluded), then topped the low item back up and confirmed the empty state ("Nothing is low right now.").

### T-031 Suppliers and order messages
- **Goal:** One message per supplier, ready to send.
- **Build:** `SupplierRepository` (C-006) with delivery day, lead days and message template; use case `buildOrders` (U-004); orders screen with a copy button.
- **Contracts:** C-006, U-004.
- **Tests:** Unit: quantities up to target, grouping by supplier. Integration: low items produce one message per supplier.
- **Done when:** Items already on order are not listed again.
- **Status note:** Done on `feature/orders`. Requirements column corrected to add FR-21 (its "Done when" line needs on-order tracking, which FR-12/FR-13 alone don't cover). `suppliers` gains `delivery_day`/`lead_days`/`message_template`; new add-only `order_marks` table, same ledger-style philosophy as `movements` (no update/delete function ever written for it). `MovementRepository.latestDeliveryDates()` (same shape as `latestCountDates`, filtered to `kind = 'delivery'`); `SupplierRepository` (C-006, `list`/`get`); `OrderMarkRepository` (`markOrdered`, `latestOrderMarks`). `getLowStock` (T-030) extended with two more injected lookups, computing `onOrder: true` iff a mark exists with no later delivery — a sale after marking never clears it, only a real delivery does (this reading was deliberate: FR-21's acceptance text says an on-order item "shows 'on order'", i.e. still visible with a badge, while this task's own done-when says "not listed again" for order-building — reconciled as two different lists, documented in the spec). `buildOrders` (U-004) groups not-onOrder, has-a-supplier low rows by supplier, quantity `max(0, targetQty - qty)`, one `OrderMessage` with a formatted `text` per supplier. `/orders` shows each with Copy and Mark ordered buttons; `/low-stock` (T-030) now shows an "On order" badge. 9 new automated tests (2 integration for `latestDeliveryDates`/`markOrdered`, 2 unit for `getLowStock`'s `onOrder`, 2 unit for `buildOrders` including a negative-fill-to-target guard) plus the existing suite; full gate clean, 145/145. Driven live in a real browser: two suppliers' cards with correct filled-to-target quantities and templated text; Mark ordered on one card correctly removed it from a rebuilt `/orders` and showed "On order" on `/low-stock`; a real delivery movement afterward cleared the on-order state. The Copy button's `navigator.clipboard.writeText` call could not be confirmed through the automated browser tool — a direct clipboard call in that same session hung indefinitely, which looks like a CDP-automation permission-prompt quirk rather than an app bug (standard API, real click handler, localhost origin) — flagged as unverified-by-browser rather than claimed working.

### T-040 History
- **Goal:** See what happened and when.
- **Build:** A list of counts and movements, filterable by item and date.
- **Tests:** Integration: confirmed counts appear in history.
- **Done when:** Each row links back to its draft.

### T-041 Reports
- **Goal:** Answer questions from the ledger.
- **Build:** Reports for usage, count error, stock-outs and over-orders per month, read from the ledger.
- **Tests:** Unit: each measure on a known set of rows.
- **Done when:** Before and after numbers can be shown to the manager.

### T-042 Settings
- **Goal:** Let the owner manage units, items and suppliers without a developer.
- **Build:** Settings screens for units, stock items and suppliers.
- **Tests:** Integration: edit an item and see it in the count flow.
- **Done when:** No data change needs a migration.

### T-050 Research
- **Goal:** Decide, with evidence, on the later ideas.
- **Build:** A written finding for each: video counting, an own AI model, a POS link. No production code.
- **Also (2026-12-06):** Gmail/Calendar/Sheets connectivity (the chat prototype's Connectors page) — Q-09 answered: deferred here, not built as part of T-068. A finding should say which of the three (if any) are worth building, and why.
- **Done when:** Each finding says build, wait or drop, with reasons.

## Phase 6: Agentic capture pipeline (proposed, 2026-12-06)

All ten tasks below come from reviewing Adam's "Voice Stock Count" architecture diagram and a chat-UI prototype; full transcription in `docs/superpowers/specs/2026-12-06-agentic-pipeline-design.md`, summarized in `docs/ARCHITECTURE.md`. **None of these are planned into branchable work.** Each needs its own design doc and plan (AGENTS.md's loop) before any branch. Q-08 to Q-10 are all now answered (2026-12-06, see `docs/REQUIREMENTS.md`): the chat thread supplements existing screens (Q-08); Gmail/Calendar/Sheets connectivity is deferred to Phase 5, not built now (Q-09); the phone sends an explicit "done filming" signal, not a timeout (Q-10).

### T-060 Phone capture & chunking
- **Goal:** A video (shelf scan or packing walkthrough) reaches the server as independent, resumable chunks, never as one big risky upload.
- **Build:** Phone-side local draft copy and offline queue; a chunk carries a chunk id as its idempotency key; a queue (proposed: Postgres, pg-boss) with worker lanes. The phone shows an explicit "Done filming" control (Q-10 answered: explicit end action, not a timeout) that marks the final chunk; the server also keeps a timeout as a fallback only, for a phone that lost connection before the person could tap it.
- **Contracts:** New — chunk id, queue table, a "last chunk" flag on the final chunk's upload. Add to `CONTRACTS.md` first, as `proposed`.
- **Tests:** Unit: a resumed/retried chunk is accepted once; the "done filming" flag is carried on exactly one chunk. Integration: a dropped connection mid-chunk resumes only that chunk.
- **Done when:** A long video survives a dropped connection without restarting from zero (FR-32).
- **Status note:** Q-08 to Q-10 all answered. Not started — needs its own design spec and plan first.

### T-061 Scan lane (speech + visual readers, match, save)
- **Goal:** Each chunk becomes draft lines on its own, without waiting for the rest of the video.
- **Build:** A speech reader and a visual reader run per chunk (plain code, AI-backed); match against known items (extends T-013's `matchLines`); size lookup proposal (web, not acted on alone); save a draft line keyed by chunk id + line number.
- **Contracts:** Extends C-004 (alias matching). Add to `CONTRACTS.md` first.
- **Tests:** Unit: a repeat send of the same chunk id adds no duplicate line. Integration: two readers on one chunk produce one merged candidate line.
- **Done when:** FR-33's acceptance criteria hold on a real chunk.
- **Status note:** Q-08 to Q-10 all answered. Blocked on T-060. Not started.

### T-062 Reconcile agent
- **Goal:** All of one video's chunks become one merged, de-duplicated set of lines, with unclear cases raised as questions, not guesses.
- **Build:** An AI agent (new `application`/`infrastructure` piece, same AI-port pattern as `aiTextParser`) that runs when T-060's "done filming" flag arrives on a chunk (Q-10 answered: an explicit signal, not a timeout — a stalled upload with no such flag is a stuck upload, not a finished one), merges same-item-same-shelf-spot lines across chunks, and raises questions for anything left unclear.
- **Contracts:** New — question record shape. Add to `CONTRACTS.md` first, as `proposed`.
- **Tests:** Unit: two chunks seeing the same tin merge to one line, not two. Integration: a genuinely unclear case becomes a question, never an auto-pick.
- **Done when:** FR-34's acceptance criteria hold.
- **Status note:** Q-08 to Q-10 all answered. Blocked on T-061. Not started.

### T-063 Facts staging & three-way sort
- **Goal:** Nothing read or heard is lost or forced into the wrong bucket before it's matched.
- **Build:** A plain-fact store written before any matching; a sort step placing each fact into exactly one of: a count line, a relationship line (dish/items/rule/channel), or a needs-list entry.
- **Contracts:** New tables — facts, relationship drafts, needs list. Add to `CONTRACTS.md` first, as `proposed`.
- **Tests:** Unit: an unmatched fact still saves and can be matched later without re-reading the source.
- **Done when:** FR-35's acceptance criteria hold.
- **Status note:** Q-08 to Q-10 all answered. Blocked on T-062. Not started.

### T-064 Research agent & question inbox
- **Goal:** Gaps get resolved in a cheap-to-expensive order, and the manager is never asked more than 3 things at once.
- **Build:** A research agent trying invoices, then the web (proposal + source only, never acted on alone), then a ranked, batched (max 3) question to the manager; a question inbox.
- **Contracts:** New — question/answer record, web-proposal record (with source). Add to `CONTRACTS.md` first, as `proposed`.
- **Tests:** Unit: a web-sourced answer never writes anything on its own. Integration: more than 3 open questions still surface only 3 at a time, ranked.
- **Done when:** FR-36's acceptance criteria hold.
- **Status note:** Q-08 to Q-10 all answered. Blocked on T-063. Not started.

### T-065 Confirm transaction v2 (six line types, blocking flags)
- **Goal:** One generalised Confirm, unchanged in spirit from T-016, writes every ready line of any type but only ever writes stock from a `count` line.
- **Build:** Extends T-016's `confirmDraft`/`addMovementsAndConfirm` to six line types (`count`, `relationship`, `rule_upgrade`, `pack_size`, `invoice_line`, `need`); a named blocking/non-blocking flag split (blocking: `type_unclear`, `close_match`, `estimate_unchecked`, `dish_unresolved`, `threshold_unconfirmed`; not blocking: `pack_missing`, `unit_missing`, `photo_unclear`).
- **Contracts:** Extends U-002 (`confirmDraft`). Update `CONTRACTS.md` first.
- **Tests:** Unit: a ready non-`count` line writes its own table, never `movements`. Integration: a draft with mixed line types and mixed flags confirms only what's ready, in one transaction, with T-016's retry-safety intact.
- **Done when:** FR-38 and FR-39's acceptance criteria hold, and T-016's existing retry-safety tests still pass unchanged.
- **Status note:** Q-08 to Q-10 all answered. Not started — needs its own design spec and plan first.

### T-066 Teach rules by talking + menu walkthrough
- **Goal:** A manager can teach a packing/recipe rule by talking or showing a packing-walkthrough video, without it touching stock.
- **Build:** Relationship-line capture (dish, items, rule, channel) from speech or video, separate from count lines; confirming a rule never changes stock.
- **Contracts:** Extends T-063's relationship-draft tables. Add to `CONTRACTS.md` first.
- **Tests:** Unit: confirming an unresolved rule leaves it a draft, not applied.
- **Done when:** FR-37's acceptance criteria hold.
- **Status note:** Q-08 to Q-10 all answered. Blocked on T-063. Not started.

### T-067 Read invoice/menu via agent readers, dedupe by content
- **Goal:** Invoice and menu photos are read by an agent reader instead of (or alongside) today's typed/AI-parsed entry, and a repeat photo never re-reads.
- **Build:** AI-call readers for invoice photos and menu photos (parallel to T-061's chunk readers); a content-hash cache so the same photo sent twice returns the cached result.
- **Contracts:** May extend T-015's invoice-photo port and T-020's menu tables. Add to `CONTRACTS.md` first.
- **Tests:** Unit: the same photo bytes twice short-circuit to one cached read. Integration: a menu photo produces the same shape of data T-020's editor already uses.
- **Done when:** FR-40's acceptance criteria hold.
- **Status note:** Q-08 to Q-10 all answered. Blocked on T-015, T-020. Not started.

### T-068 Conversational phone UI
- **Goal:** A chat-style "Capture" flow (video/photo/voice, inline draft cards, quick-reply chips, a live voice-call mode with captions) that supplements — not replaces — the per-feature screens this project already plans (`UI-STRUCTURE.md`, T-017). Q-08 answered 2026-12-06: supplements. **Connectors (Gmail/Calendar/Sheets) is explicitly out of scope for this task** — Q-09 answered 2026-12-06: deferred to Phase 5 research (see T-050), not built now.
- **Build:** Wire the first design pass (`design/ui-v2/Capture.dc.html`, `CaptureVoice.dc.html`, plus the new "Capture a shelf scan" button on `Main.dc.html`) into real screens: a new route backed by T-061 to T-064's facts/questions/needs data, reusing `UI-STRUCTURE.md`'s existing parts (card-as-line, alert panel, chip) rather than inventing new ones. `design/ui-v2/Connectors.dc.html` stays as a design placeholder only — not wired up, not part of this task's build. Still needs a real design spec and plan (AGENTS.md's loop) before any branch or code — the design boards are a sketch, not an approved spec.
- **Contracts:** Depends on T-063's facts/relationship-drafts/needs tables and T-064's questions table existing first.
- **Tests:** None yet — no code until the spec/plan exist.
- **Done when:** The Capture flow's design is checked against `UI-STRUCTURE.md`'s section 6 checklist, has a written spec and plan, and is wired to real data (not mocked chat bubbles).
- **Status note:** Q-08 and Q-09 answered (supplements; Connectors deferred). Blocked on T-061 to T-064 existing (no facts/questions/needs data to show yet) before a real spec can be written.

### T-069 Platform: cost tracker, budget guard, eval suite, PII redaction, audit log
- **Goal:** The agentic pipeline's AI calls stay bounded in cost, measured against real footage, and safe to run on real customer photos.
- **Build:** A cost tracker and budget guard across the Reconcile and Research agents; an evaluation suite of real shelf videos; PII redaction on captured photo/video before storage; an audit log of agent decisions.
- **Contracts:** New — budget/cost record, audit log record. Add to `CONTRACTS.md` first, as `proposed`.
- **Tests:** Unit: a budget guard stops further AI calls once its cap is hit. Integration: the eval suite runs against a fixed set of sample videos and reports pass/fail per case.
- **Done when:** NFR-16, NFR-17 and NFR-18's acceptance criteria hold.
- **Status note:** Q-08 to Q-10 all answered. Blocked on T-062, T-064 (needs the agents to exist to guard/audit). Not started.

---

## Definition of done
Spec and plan written, branch merged by PR, unit and integration tests pass, lint and typecheck pass, contracts updated, requirement and task rows updated, progress and log lines added.

### T-070 Match the Voice Stock Prototype (design and interaction)
- **Goal:** The app looks and behaves like the "Voice Stock Prototype" artifact, screen by screen and interaction by interaction.
- **Build:** Spec `docs/superpowers/specs/2026-12-07-reference-ui-design.md`, plan `docs/superpowers/plans/2026-12-07-reference-ui-plan.md`. Count, invoice, sale, order, menu import and scan open as dialogs over the current screen; Stock, Menu, Orders and every More sub-page follow the prototype; catering lids uses the prototype's packing model (`src/features/catering/domain/packing.ts`).
- **Tests:** `docs/PARITY.md` lists 18 interactions; `tests/e2e/parity.test.ts` has one step each (P-01 to P-18), driving the real app in Chrome against `<db>_e2e`. Unit tests for the new rules; integration tests for the new writes.
- **Done when:** every parity step passes and lint, typecheck, build and `bun run test` are green.
- **Status note:** Done on `feature/reference-ui` (2026-12-07). Known gaps, as the prototype also has them: reading photos/PDFs needs the AI key or a PDF reader; Scan as you go is the prototype's fake-data demo.

### T-071 Catering from an order PDF (per-dish extras)
- **Goal:** Replace "Catering lids" with one Catering page: upload an order PDF and see the packaging and extras (containers, lids, cutlery…) to buy before the delivery date.
- **Build:** Spec `docs/superpowers/specs/2026-12-07-catering-pdf-design.md`, plan `docs/superpowers/plans/2026-12-07-catering-pdf-plan.md`. New `menu_item_extras` table (per-serving stock a menu item uses); Menu item dialog gains a Packaging & extras editor; `catering/domain/needs.ts` multiplies order qty by extras and compares with stock; `ai-catering-reader.ts` reads the order summary and date (no customer data); logging a sale also takes the item's extras off stock. The old packing rules, `catering_stock` and the `cateringRules` setting are removed.
- **Tests:** unit `catering-needs`, `ai-catering-reader`; integration `menu-extras` (incl. a sale using extras), `reference-ui-writes` (catering orders); parity P-15 rewritten for the new page.
- **Done when:** lint, typecheck, build and `bun run test` are green and the page is checked in the browser at desktop and phone sizes.
- **Order report:** tapping an upcoming order opens its dishes, total recipe ingredients and extras (× qty, summed per stock item, with have/short); lines whose menu item was deleted are matched again by name (`catering/domain/report.ts`).
- **Status note:** Done on `feature/reference-ui` (2026-12-07). PDF reading verified live with the EatFirst sample (14 dishes, 62 items, date 2026-12-08). Each file is read by the AI once and the reply saved (`ai_readings`).
