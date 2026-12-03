# Progress

One line per finished step, newest first, under its phase. Format: `date: what changed (task, branch)`.

## Phase 0: Setup
- 2026-12-02: T-002 done on `chore/supabase-base`: migration for `suppliers`, `stock_items`, `stock_item_aliases`; server-only `src/shared/infrastructure/db.ts` (Bun.sql, `DATABASE_URL`); local dev via Supabase CLI; CI gets a `postgres:16` service. Phase 0 complete. Along the way: fixed a corrupted Docker VM disk caused by the machine running out of disk space (see `/clear-space`, freed ~19G total).
- 2026-12-02: T-001 done on `chore/app-scaffold-finish`: ESLint layer rule, Vite + TanStack Start + Tailwind v4 config, home route. Downgraded `typescript` to `^6.0.3` for typescript-eslint compatibility. `lint`, `typecheck`, `test`, `build` all green; home route verified in browser.
- 2026-12-02: `chore/app-scaffold` merged into `main` (PR #1). T-001 still `doing`: `bun test` fails (no eslint.config.js, no home route); no vite.config.ts or Tailwind config yet. Continuing on `chore/app-scaffold-finish`.
- 2026-12-01: Prototype v76: Review count rows rebuilt as the standard line (name, status, ✕; stepper; links; Add as new item / Skip chips; progress bar) (chore/app-scaffold)
- 2026-12-01: Prototype v75: Home rebuilt as Today (running low, next delivery, quick actions); New order lines use one row pattern with Add/Picked chip and stepper (chore/app-scaffold)
- 2026-12-01: Prototype v74 restyled to the UI v2 standard (Inter, tokens, 44 px targets, focus ring); layout and behaviour unchanged (chore/app-scaffold)
- 2026-12-01: Added docs/UI-STRUCTURE.md (US-01..30: page anatomy, tokens, parts, patterns) and canvas board 9; copied the v2 canvas to design/ui-v2/; focus ring changed to #2150B8 (7.2:1, old one was 2.1:1) (chore/app-scaffold)
- 2026-12-01: Added docs/DATA-RULES.md (DR-01..41: names, matching, units, recipes single or batch, stock, orders) (chore/app-scaffold)
- 2026-12-01: Input pattern picks recorded in docs/UI-DECISIONS.md (button A, colour Current, size Standard, seven field picks). Prototype v72 updated for Review count and Log a sale; canvas not yet updated (chore/app-scaffold)
- 2026-11-29: Added AGENTS.md, contracts, requirements, architecture, coding rules, tasks, logs and CI (T-000, chore/project-setup)
- 2026-12-01: T-001 started on chore/app-scaffold. Spec and plan written; dependencies, tsconfig, empty feature folders and two tests added. Unfinished: eslint layer rule, home route, Vite/Tailwind config, lint/typecheck/build run.
- 2026-12-01: Added docs/UI-RULES.md (rules 1 to 47) and docs/ITEM-ALIASES.md from the version 1 docs; AGENTS.md reading list updated.
- 2026-12-01: Added the version 1 reference to this repo: prototype (prototype/), design canvas (design/canvas/) and the Rules, Decisions and PRD document (docs/product/).
- 2026-12-01: Rewrote REQUIREMENTS.md (priorities, acceptance criteria, NFR-07..15, architectural decisions AD-01..17, open questions) and TASKS.md (task details, dependencies).

## Phase 1: Stock
- 2026-12-03: T-016 Task 1 of 6 done on `feature/retry-safe-confirm`: migration (`movements.draft_id`/`line_number`, partial unique index), `Draft`/`NewDraft` domain-type split (`+status`/`+createdAt`), `NewMovement.draftId`/`lineNumber`, new `StaleWarning` type, `draft-repository.ts`'s `get()`/`save()` updated to match, and every ripple fixed (`record-count.ts`, `record-invoice.ts`, `count.tsx`, `invoice.tsx`, three test files). `confirm-draft.ts` untouched (Task 3's job). `lint`, `build`, `typecheck`, `test` (99/99, run twice) all pass.
- 2026-12-03: T-016 Task 2 of 6 done on `feature/retry-safe-confirm`: `MovementRepository` gains `getByDraftId(draftId)`, `latestMovementDates(itemIds)`, and a transactional `addMovementsAndConfirm(rows, draftId)` (`sql.begin`, inserts then marks the draft confirmed, uncaught unique-violation for Task 3's replay guard); `add()` now also persists `draftId`/`lineNumber`. `bun run typecheck && bun run test`: 103/103 pass.
- 2026-12-04: T-016 Task 3 of 6 done on `feature/retry-safe-confirm`: `confirmDraft` gains a replay guard, a staleness check (`StaleWarning`, skipped only by `force`) and a `DraftAlreadyConfirmedError` fallback; writes go through `addMovementsAndConfirm`; `DraftRepository.confirm()` removed. `lint`, `typecheck`, `test` (114/114) pass.
- 2026-12-04: T-016 Task 4 of 6 done on `feature/retry-safe-confirm`: new `tests/integration/confirm-idempotency.test.ts` proves retry-safety against real Postgres (no fakes) — two sequential `confirmDraft` calls for one draft produce equal results and one set of stored movements; a direct repeated `(draft_id, line_number)` insert is rejected by the unique index; a repeated item on one invoice writes two distinct rows, not a collision. Added one extra test per Task 3's review finding: an FK violation (nonexistent `item_id`) from `addMovementsAndConfirm` propagates as a plain `SQL.PostgresError` (`errno: "23503"`), never swallowed into `DraftAlreadyConfirmedError`, and leaves the draft `open`. `bun run typecheck && bun run test` (118/118, run twice) pass.
- 2026-12-03: T-015 done on `feature/invoice-lines`: final task, `src/routes/invoice.tsx` — manual entry (date + add-row grid) and photo upload, both landing on one line list with the same Confirm/`confirmDraft` path as counts; skipped lines show "Add anyway"; linked from `/`. Driven end to end in a real browser: manual matched+unmatched+confirm, a real back-dated skip + "Add anyway" override + confirm, and the photo-upload error path with no `ANTHROPIC_API_KEY` (manual entry stayed usable alongside it). `movements`/`stock_on_hand` verified directly in Postgres after each confirm. Gate (lint, build, typecheck, test) run twice, clean; 93/93 tests. Docs updated: CONTRACTS, REQUIREMENTS (FR-07/08), DATA-RULES (DR-32), TASKS, AGENT-ACTIONS-LOG.
- 2026-12-03: T-014 done on `feature/draft-confirm`: `drafts`/`draft_lines` migration, `DraftRepository`, `recordCount`, `confirmDraft` (DR-31 correcting math, all-or-nothing on `lineProblems()`), `/count` screen (text/mic, parse, edit, remove, confirm) — driven end to end in a real browser and verified against Postgres directly. 54/54 tests, run three times. Found and fixed two tooling gotchas: TanStack Start dev-mode route splitting doesn't resolve the `"~/"` tsconfig alias (fixed with an explicit Vite `resolve.alias`); `vite dev` runs under Node by default, breaking `Bun.sql` (fixed with `bun --bun`); `bun test`'s default concurrency let integration tests race on the shared local Postgres (fixed with `--max-concurrency=1`).
- 2026-12-03: T-013 done on `feature/alias-match`: `normalizeName`/`findMatchingItem` (case, punctuation, simple plural, then saved alias), `StockItemRepository` (`list`, `findByAlias`), `matchLines` (application-layer matcher, fallback-composition pattern). 8 unit + 4 integration tests. `upsert()` and DR-08's near-miss "Check" tier deferred.
- 2026-12-02: T-012 done on `feature/voice-parse`: `parseTextRegex` (word numbers, `half`, `and`-joined clauses), `parseText` (AI with regex fallback, pure composition), `SpeechInput` (browser Web Speech wrapper). 8 unit tests. The AI adapter calls the real Anthropic API but is only tested through fakes (no key this session).
- 2026-12-02: T-011 done on `feature/ledger`: `movements` (add-only, trigger refuses UPDATE/DELETE), `stock_on_hand` view, `MovementRepository` (`add`, `onHand`). 4 integration tests. Found a real `bun test` bug along the way: `expect(promise).rejects.toThrow()` on a trigger-raised Postgres error spun one CPU core for over an hour; worked around with try/catch.
- 2026-12-02: T-010 done on `feature/stock-domain`: `StockItem`, `Draft`/`DraftLine` types, `unitsAdded()` (DR-22), `lineProblems()` (DR-12, DR-33). 10 unit tests, no dependencies in or out of the domain layer.

## Phase 2: Menu
_Not started._

## Phase 3: Orders
- 2026-12-03: T-022 extended on `feature/catering-lids` for a real order PDF (PO-119588-161): `parseOrderText`, food types (rice, noodles, other), lid and container types beyond small and big (tray, share), container order amounts, week range; prototype v78 reads a PDF in the browser (pdf.js) and shows This week, Next week, All upcoming. 22 catering unit tests.
- 2026-12-02: T-022 done on `feature/catering-lids`: catering lid forecast domain (`matchDish`, `forecastLids`, `suggestLidOrder`, default dish and container rules), use case U-005, ports C-007 and C-008 (no adapters yet); prototype v77 adds More → Catering lids (sample PDF read, review, lids per day, order amount). 12 new unit tests.
_Not started._

## Phase 4: Reports and more
_Not started._

## Phase 5: Research
_Not started._
