# T-015: Invoice lines

## Goal
Stock arriving on a delivery is added by typing the invoice's lines in, through the same draft, review and confirm path a count uses — never by editing stock directly. A line for an item already covered by a more recent count is skipped automatically, so the same units are never added twice; the person can see why and override it.

## Requirements
- FR-07: add delivery lines from an invoice, typed or photographed; same draft, review, confirm path as counts.
- FR-08: skip invoice lines dated before the latest count of that item; list skipped lines with the reason; the person can override.
- DR-32: a confirmed invoice adds the units it lists; a line dated before the latest count of that item is skipped because the count already includes it.
- UI-RULES 7-9, 28-32, 44: 3-step upload (pick file, AI reads it, check and confirm), nothing saved until Confirm, one line-row pattern shared with count/order/menu.

## Key findings (my calls, not asked)
- **Reconciliation differs by source.** `confirmDraft` today always does `change = counted - current, kind: "count"` (DR-31, a count is an absolute reading). A delivery line is additive: `change = +unitsAdded(line), kind: "delivery"` (the `'delivery'` kind already exists in the `movements` check constraint, unused until now). So `Draft` gets a `source: "count" | "invoice"` field and `confirmDraft` branches its movement math on it. Existing count drafts/rows are unaffected (`source` defaults to `"count"`).
- **One date per invoice, not per line.** The prototype's Check-invoice screen has a single invoice date field, not one per line — matches "an invoice, dated" in DR-32. So `Draft` also gets an optional `date` (the invoice's date; absent for count drafts), and the skip check compares that one date against each *line's own item's* latest count date.
- **"Latest count of that item" is per stock item, not global.** Needs a new query: the most recent `movements` row with `kind = 'count'` for that `itemId`. Added as a batch method (`latestCountDates()`, like `onHand()`) rather than one query per line.
- **Skip is a flag on the line, not a `resolution`.** `resolution` (`pending`/`temporary`/`confirmed`) is about alias matching, not this. A new `DraftLine.skipped: boolean` (default computed from the date check) is independent, editable the same way a line's quantity already is (re-`save` with the flag flipped) — that's the override.
- **No new parsing for typed entry.** UI-RULES rule 7's "Enter manually" step is a blank form, not free text — the person fills name/quantity/unit per row directly. This reuses alias matching (`matchLines`, T-013) exactly as count does; no AI/regex step needed.
- **Stays inside the `count` feature.** FR-07 asks for the *same* draft/review/confirm path, not a parallel one — `Draft`/`DraftLine`/`DraftRepository`/`confirmDraft` are already feature-agnostic (they live in `stock/domain` and `count/infrastructure`/`count/application`). Adding an `invoice` feature folder would duplicate what already exists for no reason.

## Photographed entry — built, not deferred
A real sample (`docs/Test Data/Invoices/IMG_2376.jpeg`, a Juice Box tax invoice) arrived during design, so this is in scope. It confirms the assumptions above: one date for the whole invoice, each line a name/brand/unit (`CTN` or `Each`)/quantity/price row — no per-line date, nothing price or carton math needs to touch.

`C-009 InvoicePhotoReader.read(image, mimeType) => Promise<{ date: string; lines: {name, quantity, unit}[] }>` returns exactly the `(date, rawLines)` shape `recordInvoice` already takes — so photographed and typed entry are just two ways of producing the same input to the same function. No separate confirm path, no branching beyond what's already designed.

Built as `count/infrastructure/ai-invoice-reader.ts`, same shape as the existing `ai-text-parser.ts`: a thin Anthropic call (`claude-haiku-4-5`, one image content block plus a prompt asking for `{"date": "YYYY-MM-DD", "lines": [{"name","quantity","unit"}]}`), JSON extracted from the reply. Like `ai-text-parser.ts`, it has no direct unit test and is untested live — this session has no `ANTHROPIC_API_KEY`, the same gap T-012/T-013 hit. Unlike the text parser there's no regex fallback to fall back to (a photo has no deterministic text layer to regex against); a failed read surfaces an error and the person uses manual entry instead.

## Scope
**Database:** migration adding `drafts.source text not null default 'count' check (source in ('count','invoice'))`, `drafts.date date` (null unless `source = 'invoice'`), `draft_lines.skipped boolean not null default false`.

**Domain (`stock/domain/types.ts`):** `Draft` gains `source` and `date?`; `DraftLine` gains `skipped`. `lineProblems()` is untouched — a `skipped` line with no other problem is still confirmable, it just writes no movement.

**Infrastructure:**
- `count/infrastructure/draft-repository.ts`: `save`/`get` carry the two new `Draft` fields and the line's `skipped` through.
- `stock/infrastructure/movement-repository.ts`: add `latestCountDates(): Promise<Map<number, Date>>` — one query, `kind = 'count'`, grouped by `item_id`, `max(created_at)`.

**Application (`count/application/`):**
- `record-invoice.ts`: `recordInvoice(date, rawLines, items, findByAlias, latestCountDates, save) => Promise<Draft>`. Matches each raw line via `matchLines` (reused as-is), computes `skipped` per line (`line's item has a latestCountDate >= date`), sets `source: "invoice"`, saves, returns the draft. Lines with no matched item can't be checked against a count date and default `skipped: false`.
- `confirm-draft.ts`: branch on `draft.source`. `"count"`: existing DR-31 math, unchanged. `"invoice"`: for each non-`skipped` line, `change = unitsAdded(line)`, `kind: "delivery"`; `skipped` lines are left out of the written movements entirely (confirming still marks the draft row confirmed).

**UI (`src/routes/invoice.tsx`, new):** one phone-first screen, same shape as `count.tsx`.
- Two ways in, per UI-RULES 7: a file picker ("Upload a photo") that runs the image through `ai-invoice-reader.ts` then straight into `recordInvoice`, or "Enter manually" — a date field and a blank first row, "Add row" appends more (mirrors the prototype's manual-entry grid, without price/carton/supplier — out of scope, see below). Either way lands on the same review list below.
- Each row: name, quantity, unit. "Check" (manual) or a successful photo read calls a server function running `recordInvoice` with the real `findByAlias`/`save`. A failed photo read shows the error and offers manual entry instead.
- Each returned line shows its resolution (as count does) and, if `skipped`, a note ("Already counted on &lt;date&gt;") with an "Add anyway" button that flips `skipped` and re-`save`s.
- "Confirm", disabled while any line is `pending`, calls a server function running `confirmDraft`. Same button placement/size rule as `count.tsx` (NFR-01).
- An entry point from Home/More per `UI-STRUCTURE.md`'s existing "Add invoice" nav item.

## Out of scope
- Reading a PDF invoice, or an email/API feed (Q-01) — only a photographed/uploaded image is built; a PDF would need its own text-extraction path (as T-022 built for catering orders), not asked for here.
- Price, carton-size unit math, supplier, invoice number, and linking an unmatched line to an existing item or creating a new one — all in the prototype's richer mockup, none in FR-07/FR-08's acceptance criteria, none assigned to T-015 in `TASKS.md`. `pending` lines here are removed on confirm, same carve-out T-013/T-014 already made.
- Editing or deleting a confirmed invoice (UI-RULES 29's "deleting an invoice" undo) — no invoice-as-a-record exists yet to delete, only the draft/movement trail count already has.

## Contract changes
- `C-002 MovementRepository`: add `latestCountDates()`.
- `C-003 DraftRepository`: unchanged signature, carries the two new fields.
- New port `C-009 InvoicePhotoReader`: `read(image: Uint8Array, mimeType: string) => Promise<{ date: string; lines: {name: string; quantity: number; unit: string}[] }>` — status `implemented` (untested live, no `ANTHROPIC_API_KEY` this session).
- New use case `U-006 recordInvoice`: `date, raw lines -> Draft` — status `proposed` until built.
- `Draft`/`DraftLine` domain type rows: note the new fields.

## Layers touched
- `stock/domain/types.ts` (fields added).
- `stock/infrastructure/movement-repository.ts` (`latestCountDates` added).
- `count/infrastructure/draft-repository.ts` (new fields carried through), `count/infrastructure/ai-invoice-reader.ts` (new).
- `count/application/record-invoice.ts` (new), `count/application/confirm-draft.ts` (branch added).
- `src/routes/invoice.tsx` (new).

## Tests
- Unit (`tests/unit/record-invoice.test.ts`): a line whose item's latest count date is on/after the invoice date comes back `skipped: true`; one with no prior count, or an earlier one, comes back `skipped: false`; an unmatched name defaults `skipped: false`.
- Unit (`tests/unit/confirm-draft.test.ts` addition): an `"invoice"` draft writes one `+unitsAdded` movement with `kind: "delivery"` per non-skipped line and none for skipped lines; a `"count"` draft's existing behaviour is unchanged.
- Integration (`tests/integration/movement-repository.test.ts` addition): `latestCountDates()` returns the right date per item after two count-kind movements at different times, and omits items with no count movement.
- Integration (new `tests/integration/invoice-flow.test.ts`): seed an item counted yesterday; an invoice line for it dated today and well before the count — before is skipped, today/after is added; "Add anyway" on the skipped line then confirm writes its delivery movement too; `onHand()` reflects it.
