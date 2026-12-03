# T-016: Retry-safe confirm

## Goal
A lost reply or a flaky connection on one phone never double-adds stock or saves a half-written count. Replaying the same Confirm request, any number of times, changes stock at most once.

## Requirements
- From `docs/TASKS.md` T-016: `confirmDraft` becomes idempotent on the draft id (a retry with the same id returns the first saved result instead of writing again); the save and the idempotency record go in one transaction, so a crash mid-save leaves nothing partial for the retry to duplicate; a unique `(draft_id, line_number)` constraint on `movements` is a second guard; the Confirm button disables itself the instant it is tapped; a stale on-hand warning (with the new figure) shows before applying a draft if stock changed since it was opened, in place of locking.
- Architecture note (`docs/ARCHITECTURE.md`, 2026-12-03): single-phone network-failure handling (lost reply, lost request, a crash mid-save, offline queueing) replaces an earlier multi-device item-lock design. One phone edits one draft, so there is no concurrent-editor case to guard against — only the phone's own unreliable network.

## Approaches considered (discussed and approved)
1. A separate idempotency-record table storing a serialized copy of the confirm result. Rejected: duplicates data that has to exist in `movements` anyway once that table carries a `draft_id`/unique constraint for the second guard the task already asks for.
2. **Chosen:** add `draft_id` and `line_number` to `movements` (needed anyway for the unique constraint). On confirm, if the draft is already `status = 'confirmed'`, read back `movements where draft_id = $1 order by line_number` and return exactly that as the "first result" — no second idempotency table, no duplicated data.
3. Detecting replay purely from `drafts.status`, without storing `draft_id` on `movements`. Rejected: there would be nothing to read back, so a retry could only return an empty or reconstructed-from-scratch result, not the actual rows written the first time.

## Scope

### Database
New migration:
- `movements` gains `draft_id uuid references drafts(id)` and `line_number int`, both nullable (every row written by `confirmDraft` from this point on gets both; nothing else writes `movements` today).
- Unique index `movements_draft_line_unique on movements (draft_id, line_number) where draft_id is not null` — a partial index so it only constrains rows that came from a draft confirm.

### Domain (`stock/domain/types.ts`)
- `NewMovement` gains `draftId?: string` and `lineNumber?: number`; `Movement` inherits them (so a fresh result and a replayed result have the same shape).
- **Builder-check caught a real gap here:** the design originally put `status`/`createdAt` straight on `Draft` as required fields, but `recordCount`/`recordInvoice` build a `Draft` before it's ever saved (no `status`/`createdAt` yet — the DB assigns those), and this task's own "Out of scope" leaves those two files untouched. Fix, matching the existing `NewMovement`/`Movement` pattern already in this file: split into `NewDraft` (`id`, `source`, `date?`, `lines` — what a draft looks like before it exists in the DB) and `Draft extends NewDraft` (`+ status: "open" | "confirmed"`, `+ createdAt: Date` — what `get()` returns, always fully populated). `recordCount`/`recordInvoice`/`SaveDraft` keep building and taking `NewDraft`, unchanged in shape and behaviour; `confirmDraft` takes the fuller `Draft` from `get()`, so reading `.status`/`.createdAt` there is always safe by construction, no runtime check needed.
- New type `StaleWarning`: `{ kind: "stale"; onHand: OnHand[] }`, `onHand` restricted to the items the draft's lines touch.

### Infrastructure
- `movement-repository.ts`:
  - `add()` passes `draftId`/`lineNumber` through on insert (signature unchanged, `NewMovement` already carries the new optional fields).
  - New `getByDraftId(draftId: string): Promise<Movement[]>` — `select * from movements where draft_id = $1 order by line_number`.
  - **Builder-check caught this was missing:** step 4's staleness check needs a repository call that doesn't exist yet. New `latestMovementDates(itemIds: number[]): Promise<Map<number, Date>>` — `select item_id, max(created_at) from movements where item_id = any($1) group by item_id` (all `kind`s, unlike `latestCountDates()` which is `kind = 'count'` only; one batched query parameterized by the draft's own item ids, not N+1).
  - New `addMovementsAndConfirm(rows: NewMovement[], draftId: string): Promise<Movement[]>` — opens one `sql.begin(...)` transaction, inserts the rows and runs `update drafts set status = 'confirmed', confirmed_at = now() where id = $1` inside it, returns the inserted rows. This is the one place atomicity is actually guaranteed (one transaction, one connection), so it replaces the two separate `addMovements`/`confirmRow` parameters `confirmDraft` takes today. It lives here (not `draft-repository.ts`) because `movements` is the table whose constraint and return value drive it, even though it also touches `drafts` — infra files already cross tables within a feature boundary (`draft-repository.ts` already touches both `drafts` and `draft_lines`).
- `draft-repository.ts`: `get()` now also returns `status` and `createdAt` from the row it already selects (no new query).

### Application (`count/application/confirm-draft.ts`)
New signature:
```ts
confirmDraft(
  id: string,
  get: GetDraft,
  getOnHand: GetOnHand,
  getMovementsByDraft: GetMovementsByDraft,
  addMovementsAndConfirm: AddMovementsAndConfirm,
  options?: { force?: boolean },
): Promise<Movement[] | LineProblem[] | StaleWarning>
```
Steps:
1. Load the draft. Missing draft still throws (the UI never confirms an id it doesn't have).
2. **Replay guard:** if `draft.status === "confirmed"`, return `getMovementsByDraft(id)` immediately — nothing else runs. This is the whole idempotency story; a retry short-circuits here before touching `lineProblems` or on-hand.
3. `lineProblems()` check as today; return the `LineProblem[]` if non-empty, write nothing.
4. **Staleness check**, skipped when `options.force` is true: take the same lines step 5 would actually write a movement for (count: all lines; invoice: lines where `!skipped` — **builder-check flagged the original "the draft's lines" wording as ambiguous here**; a skipped invoice line's item can't be affected by this confirm, so it shouldn't trigger a warning either, and `StaleWarning.onHand` should only ever list items confirming will touch). For the distinct `itemId`s in that set, call `latestMovementDates`; if any is after `draft.createdAt`, return `{ kind: "stale", onHand: <those items' current on-hand, from getOnHand filtered to the same itemIds> }`, writing nothing.
5. Compute `newMovements` as today (branching on `draft.source`), now setting `draftId: id` and `lineNumber` on every row. **Builder-check flagged this as under-specified for invoice drafts:** `lineNumber` is the line's index in the *original, unfiltered* `draft.lines` (so it stays a stable pointer back to a specific draft line even when some are skipped) — compute it by indexing before filtering (`draft.lines.map((line, lineNumber) => ({ line, lineNumber })).filter(({ line }) => !line.skipped)...`), not by numbering the already-filtered array.
6. Call `addMovementsAndConfirm(newMovements, id)`. If it rejects with the unique-violation error specifically (a concurrent request won the race between steps 2 and 6), treat that as a replay too: fall back to `getMovementsByDraft(id)` instead of surfacing the error.
7. Return the inserted movements.

`force` only ever skips step 4. A forced confirm still goes through the replay guard, `lineProblems()`, and the one transaction — it just accepts the stock may have moved and applies the draft's numbers anyway, which is what "Confirm anyway" means.

### UI (`src/routes/count.tsx`, `src/routes/invoice.tsx`)

**Behaviour:**
- Both screens add a `useRef` guard checked and set synchronously at the very top of `handleConfirm`, before any `setState` call. A state flag alone can't stop two taps inside the same event-loop turn, before React re-renders the disabled button; the ref closes that gap. The existing `busy` state stays, for the visual disabled look.
- `invoice.tsx` already clears `draft` to `null` on a real success (T-015's fix). `count.tsx` gets the same treatment now, for the same reason: once a draft can be legitimately replayed at the server level, clearing it from the screen on success is what stops an accidental UI double-tap from reaching the network a second time at all.

**Look:** neither screen uses the formal design system in `docs/UI-STRUCTURE.md` yet (T-014/T-015 built them with plain Tailwind utility classes — `rounded border`, `text-green-800`, etc. — not the named Alert panel / Status pill / token components that system defines). Bringing these two screens fully into line with that system is its own task, out of scope here. What T-016 *does* follow is `docs/UI-RULES.md` rule 3 — status colour is never the only signal, and amber means "Check" (a decision needed, not an error) — and it reuses a pattern this screen already has: the `skipped`-line panel (`bg-amber-50`/`border-amber-600`, with an "Add anyway" button) is exactly this same shape — "something needs your okay before this can go through" — so the stale warning is styled identically, just at the whole-draft level instead of per line.

Where it sits: a new `"stale"` result kind (`{ kind: "stale"; onHand: OnHand[] }` from `confirmDraft`) renders this panel **in place of the plain green Confirm button** — not alongside it — because tapping the old Confirm again would just hit the staleness check again and return the same warning; the only forward action once stale is the explicit "Confirm anyway." Item names come from the draft's own lines (`DraftLine.name`), matched to the warning's `onHand` entries by `stockItemId`, same as every other line display on these screens already does — no new data needed.

Sketch (`invoice.tsx`; `count.tsx` gets the identical panel, same position, just with no manual-entry sections above it):
```
┌ Add invoice ──────────────────────────┐
│  [ Enter manually section, unchanged ] │
│  [ Upload a photo section, unchanged ] │
│                                         │
│  Oat milk            Matched      ✕    │
│   [ 6 ]                                 │
│  Full cream          Matched      ✕    │
│   [ 2 ]                                 │
│                                         │
│ ┌─────────────────────────────────────┐│
│ │ Stock changed since you opened this ││   bg-amber-50
│ │ draft:                               ││   border-amber-600
│ │  Oat milk: 4 → 7 on hand              ││   text-amber-800
│ │  Full cream: 10 → 8 on hand           ││
│ │ Confirming will still add this        ││
│ │ invoice's amounts on top.             ││
│ │                                       ││
│ │        [ Confirm anyway ]            ││   min-h-11, amber-bordered,
│ └─────────────────────────────────────┘│   same button shape as "Add anyway"
└─────────────────────────────────────────┘
```
Tapping "Confirm anyway" re-calls the confirm server function with `{ force: true }`. A success from that call clears the draft exactly like a normal confirm (same `setDraft(null)` path) — there's no separate "stale, confirmed" state, it folds back into the ordinary success message ("N line(s) written to the ledger.").

No "dismiss" or "cancel" control is added: this screen already has no such control anywhere else (the `skipped`-line panel only offers "Add anyway", never a way to re-hide it), and nothing needs saving to back out — leaving the page or editing a line and re-saving already throws the stale snapshot away, per US-20 ("✕ or Back drops the draft").

## Out of scope
- Any multi-device locking — explicitly ruled out by the architecture note (one phone, one draft).
- Building an offline queue. T-016 makes replaying a confirm *safe*; it doesn't build anything to replay it automatically. A future queue can call the same idempotent `confirmDraft` with the same draft id.
- Any change to draft creation (`recordCount`, `recordInvoice`) — this task is confirm-side only.

## Contract changes
- C-002 `MovementRepository`: `add()` rows gain optional `draftId`/`lineNumber`; new `getByDraftId(draftId)`, `latestMovementDates(itemIds)`, and `addMovementsAndConfirm(rows, draftId)` (replacing the separate `confirmRow` call pattern).
- C-003 `DraftRepository`: `get()` now returns the fuller `Draft` (`status`, `createdAt`); `save()` keeps taking the narrower `NewDraft`, unchanged.
- New domain types: `NewDraft` (what `recordCount`/`recordInvoice` build and `save()` takes); `Draft extends NewDraft` (what `get()` returns, adds `status`/`createdAt`).
- U-002 `confirmDraft`: new `force` option; new `StaleWarning` branch in its return type.
- New columns and a unique partial index on `movements`.

## Layers touched
- `stock/domain/types.ts` (`NewDraft`/`Draft` split, `Movement`/`NewMovement` fields, `StaleWarning`)
- `stock/infrastructure/movement-repository.ts` (modified `add`, new `getByDraftId`/`latestMovementDates`/`addMovementsAndConfirm`)
- `count/infrastructure/draft-repository.ts` (`get()` surfaces `status`/`createdAt`; `save()`'s parameter type narrows to `NewDraft`, same shape it already receives)
- `count/application/confirm-draft.ts` (new signature: replay guard, staleness, force)
- `src/routes/count.tsx`, `src/routes/invoice.tsx` (ref guard, stale UI, draft-clear on success for `count.tsx`)

## Tests
- Unit (`confirm-draft.test.ts`):
  - a draft already `confirmed` returns `getMovementsByDraft`'s result and calls neither `getOnHand` nor `addMovementsAndConfirm`.
  - an open draft whose item has a later movement than the draft's `createdAt` returns a `StaleWarning` and writes nothing.
  - an invoice draft where only a *skipped* line's item has a later movement does **not** warn (confirms normally) — the staleness check only looks at lines that will actually produce a movement.
  - the same setup with `force: true` proceeds to write.
  - an invoice draft with a skipped line ahead of a kept one: the kept line's movement carries the kept line's own original index as `lineNumber`, not its position in the filtered array.
  - `addMovementsAndConfirm` rejecting with the unique-violation error falls back to `getMovementsByDraft`'s result instead of throwing.
  - existing cases (line problems refused, DR-31 correcting math, invoice delivery math) still pass with the new signature.
- Integration (new `tests/integration/confirm-idempotency.test.ts`, plus additions to `movement-repository.test.ts`):
  - two sequential `confirmDraft` calls with the same real draft id produce exactly one set of `movements` rows; both calls return equal results.
  - inserting two rows with the same `(draft_id, line_number)` directly via SQL is rejected by the unique index.
  - a transaction that fails partway through (forced error on one row) leaves zero `movements` for that draft and the draft still `status = 'open'` — never a short write.
