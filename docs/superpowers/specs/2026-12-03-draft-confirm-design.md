# T-014: Draft, review and confirm

## Goal
Nothing reaches the ledger without a person checking it. A person types or speaks a count, sees a draft, fixes any line that's wrong, and confirms — which is the first point anything is written to `movements`.

## Requirements
- FR-04: show a draft for review; every line can be edited, removed or added; nothing is written to the ledger yet.
- FR-05: confirm a draft only when `lineProblems()` is empty; confirmed lines become ledger rows in one step.
- NFR-01: works on a phone, one hand — main actions reachable in the lower half of a 390x844 screen, touch targets at least 44px, no hover-only controls.
- NFR-10: no code path writes `movements` from a draft that is not confirmed.
- Touches DR-31: "a confirmed count writes one correcting movement per line: counted amount minus what the system had" — this is the actual math for turning a count into a `movements` row (see below).
- Also corrects a stale doc: DR-30 (`stock_on_hand` is a derived sum, never stored) is marked `Planned` in `docs/DATA-RULES.md` but was fully built in T-011. That's a doc bug, not new work — fixing the status line alongside this task's own doc updates.

## The DR-31 correction, spelled out
A spoken count gives an absolute quantity ("7 cartons of oat milk"), not a delta. The ledger only accepts deltas (it's add-only, `stock_on_hand` is a sum). So confirming a count line writes `change = countedUnits - currentOnHand`, where `countedUnits` is `unitsAdded(line)` (already built in T-010: `quantity * cartonSize * packSize`) and `currentOnHand` is that item's current `stock_on_hand.qty`, or `0` if the item has never been counted (matches DR-29's "nothing to take from" logic for the same never-counted case). The written row's `kind` is `"count"`.

## Scope
**Database:** new migration for `drafts` (`id uuid primary key`, `status` `open`/`confirmed`, `created_at`, `confirmed_at`) and `draft_lines` (`id bigint identity`, `draft_id` FK, `stock_item_id` FK nullable, `name`, `quantity`, `carton_size` default 1, `pack_size` default 1, `resolution` check `pending`/`temporary`/`confirmed`, `created_at` — lines are read back `order by id` to preserve insertion order, no separate ordering column).

**Domain:** add `Movement` to `stock/domain/types.ts` (`NewMovement` plus `id: number`, `createdAt: Date`). `Draft`/`DraftLine`/`Resolution`/`lineProblems()`/`unitsAdded()` already exist (T-010) and are reused as-is.

**Infrastructure:**
- `count/infrastructure/draft-repository.ts`: `save(draft)` (upsert the draft row, replace its lines wholesale — simplest correct model for "edit a line", since every edit re-saves the full line set), `get(id)` (`Draft | null`), `confirm(id)` (marks the row `confirmed`, sets `confirmed_at`; the actual problem-checking lives in the `confirmDraft` use case, not here).
- `stock/infrastructure/movement-repository.ts`: `add()`'s return type changes from `Promise<void>` to `Promise<Movement[]>` (`insert ... returning *`), because `confirmDraft` (U-002) must return real `Movement[]`, not the `NewMovement[]` it computed. C-002's signature changes accordingly.

**Application** (both use cases take their repository calls as arguments, same pattern as `parseText`/`matchLines`, so application stays free of infrastructure imports):
- `count/application/record-count.ts`: `recordCount(text, items, ai, regex, findByAlias, save) => Promise<Draft>`. Calls the existing `parseText` then `matchLines` (both already in `count/application`, so this is a same-layer import, not a layer violation), builds a `Draft` with a fresh `crypto.randomUUID()`, saves it, returns it.
- `count/application/confirm-draft.ts`: `confirmDraft(id, get, getOnHand, addMovements, confirmRow) => Promise<Movement[] | LineProblem[]>`. Loads the draft; if `draft.lines.flatMap(lineProblems)` is non-empty, returns that array and writes nothing (FR-05, NFR-10); otherwise computes each line's correcting `change` per DR-31, inserts via `addMovements`, marks the draft row confirmed, and returns the inserted `Movement[]`. A missing draft is a programmer error (the UI never confirms an id it doesn't have) and throws rather than returning a `LineProblem`.

**Confirm is all-or-nothing per draft**, gated on `lineProblems()` across every line — this is what T-014's own "Done when" and test list ask for, and matches `CONTRACTS.md`'s existing note ("confirm only if `lineProblems()` is empty"). `docs/DATA-RULES.md`'s DR-12 describes an older, per-line partial-confirm model ("lines on Check stay on screen, the rest confirm") from the v1 prototype doc — this task does not implement that; worth flagging to Adam as a doc/behaviour mismatch to settle, not something to silently resolve either way here.

**UI** (`src/routes/count.tsx`, the outermost layer — this is where concrete adapters get composed, per this repo's layering rule): one phone-first screen.
- A text field (plus a mic button wiring `createSpeechInput` from T-012) for the count sentence.
- "Parse" calls a server function that lists stock items, then runs `recordCount` with the real `aiTextParser`/`regexTextParser`/`findByAlias`/`save`, and shows the returned draft's lines.
- Each line shows its name, quantity (an editable number input — editing calls a "save the edited lines" server function immediately, keeping the DB the source of truth that `confirmDraft` reads from) and resolution (`confirmed` shows a check, `pending` shows "not found, removed on confirm" and a ✕ to remove it now). Removing a line re-saves the remaining lines.
- "Confirm", disabled while any line is `pending`, calls a server function running `confirmDraft`. Success shows the written movements; a `LineProblem[]` result (only reachable by a race, since the button is disabled) shows those problems instead of silently failing.
- The confirm button and its state sit in the lower half of the screen, 44px minimum height, no action requires hover — satisfies NFR-01's own concrete criteria for this one screen.

## Out of scope
- Manually adding one new line without going through text/voice parsing — FR-04's "added" is satisfied here by editing the sentence and re-parsing (the regex parser already joins clauses with "and"), which replaces the draft's lines. A dedicated "add one row" form is a later nicety, not asked for by this task's build list.
- Linking a `pending` line to an existing item, or creating a brand new stock item (DR-09, DR-11) — this is the same DR-08 "Check" tier T-013 already deferred. A `pending` line's only fix here is removing it.
- A stock-on-hand screen/dashboard (FR-06) — out of this task's build list; confirm's success state shows the movements just written, not a running total.
- `DraftRepository.get`/`save` supporting more than one open draft at a time, multi-device sync, or any persistence beyond "the row survives a page reload."

## Contract changes
- C-002 `MovementRepository.add`: `Promise<void>` -> `Promise<Movement[]>`.
- C-003 `DraftRepository`: `proposed` -> `implemented`.
- U-001 `recordCount`, U-002 `confirmDraft`: `proposed` -> `implemented`.
- New domain type `Movement` added to the Domain types table.
- New database objects `drafts`, `draft_lines`: `proposed` (already listed) -> `implemented`.

## Layers touched
- `stock/domain/types.ts` (add `Movement`), reused `stock/domain/{line-problems,unit-maths}.ts`.
- `count/infrastructure/draft-repository.ts` (new), `stock/infrastructure/movement-repository.ts` (modified return type).
- `count/application/{record-count,confirm-draft}.ts` (new), reusing `count/application/{parse-text,match-lines}.ts`.
- `src/routes/count.tsx` (new) — composes `regexTextParser`, `aiTextParser`, `createSpeechInput`, `findByAlias`/`list` (stock-item-repository), `save`/`get`/`confirm` (draft-repository), `add`/`onHand` (movement-repository), `recordCount`, `confirmDraft`, behind `createServerFn` where DB/AI access is needed.

## Tests
- Unit (`tests/unit/record-count.test.ts`): fakes for `ai`/`regex`/`findByAlias`/`save`; asserts the returned `Draft` has the matched/unmatched resolutions and that `save` was called with it.
- Unit (`tests/unit/confirm-draft.test.ts`): confirm is refused (returns the `LineProblem[]`, calls neither `addMovements` nor `confirmRow`) while any line is `pending` or has a negative quantity; a clean draft computes `change` per DR-31 (counted minus current on-hand, defaulting to 0) and returns the `Movement[]` `addMovements` resolved with.
- Integration (`tests/integration/draft-repository.test.ts`): `save` then `get` round-trips a draft's lines; saving again with a line removed drops it; `confirm` marks the row confirmed.
- Integration (`tests/integration/movement-repository.test.ts` addition): `add()` returns the inserted rows with real ids and `createdAt`.
- Integration (`tests/integration/count-flow.test.ts`): the full path end to end against the real DB — seed a stock item, `recordCount` a sentence that matches it and one that doesn't (regex parser only, since there's no `ANTHROPIC_API_KEY` this session — same pattern as T-012/T-013), remove the unmatched line via `save`, `confirmDraft`, then check `onHand()` reflects the counted quantity.
