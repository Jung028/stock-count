# Contracts

Every interface that two parts of the system share is written here: ports, use cases, server functions, database objects and events. Agents read this before coding and update it **first** when adding or changing one.

Status: `proposed` (agreed on paper), `implemented` (code and tests exist), `deprecated`.

## How to change a contract
1. Edit the entry below, or add one, with status `proposed`.
2. Add a row to the change log.
3. Write the failing test, then the code. Set status `implemented`.
4. Mention the change in the PR.

## Ports (application -> infrastructure)
| ID | Name | Signature | Owner feature | Status |
|---|---|---|---|---|
| C-001 | `TextParser` | `parse(text: string, items: StockItem[]) => Promise<ParsedLine[]>` | count | implemented |
| C-002 | `MovementRepository` | `add(rows: NewMovement[]) => Promise<Movement[]>` (each row may now carry optional `draftId`/`lineNumber`, persisted to `movements.draft_id`/`line_number`); `onHand() => Promise<OnHand[]>`; `latestCountDates(): Promise<Map<number, Date>>` (one entry per item with a `kind = 'count'` movement, value is the latest `created_at`); `getByDraftId(draftId: string): Promise<Movement[]>` (rows for a draft, ordered by `line_number`); `latestMovementDates(itemIds: number[]): Promise<Map<number, Date>>` (latest `created_at` per item, any kind, for only the given ids; empty map for an empty input); `addMovementsAndConfirm(rows: NewMovement[], draftId: string): Promise<Movement[]>` (inserts the rows and marks the draft `confirmed` in one transaction; a repeated `(draft_id, line_number)` rejects with `DraftAlreadyConfirmedError(draftId)` (the Postgres `23505` is translated here, in infrastructure); every other error propagates unchanged); `averageDailyUse(windowDays: number): Promise<Map<number, number>>` (T-030: consumption from `sale`-kind movements in the trailing `windowDays` window, divided by `windowDays`; an item absent from the map has never had a `sale` movement at all — distinct from a present `0`, meaning it has history but none in the window); `onHand()` now populates `OnHand.daysLeft` via this lookup and the pure `daysLeft()` domain function, instead of the `null` stub since T-011; `latestDeliveryDates(): Promise<Map<number, Date>>` (T-031: same shape as `latestCountDates`, filtered to `kind = 'delivery'`, for `getLowStock`'s `onOrder` computation) | stock | implemented |
| C-003 | `DraftRepository` | `save(draft: NewDraft)`, `get(id): Promise<Draft \| null>` (now returns `status: "open" \| "confirmed"` and `createdAt`). `confirm(id)` removed: a draft is marked confirmed only inside `MovementRepository.addMovementsAndConfirm`'s transaction | count | implemented |
| C-004 | `StockItemRepository` | `list()`, `findByAlias(name)`, `upsert(item)` | stock | implemented (`list`, `findByAlias`); `upsert` still proposed |
| C-005 | `SpeechInput` | `start()`, `stop()`, `onText(cb: (text: string) => void)` | count | implemented |
| C-006 | `SupplierRepository` | `list(): Promise<Supplier[]>`, `get(id: number): Promise<Supplier \| null>` (`Supplier` adds `deliveryDay`/`leadDays`/`messageTemplate`, all nullable) | orders | implemented |
| C-007 | `CateringOrderSource` | `listUpcoming(from: string) => Promise<CateringOrder[]>` | catering | proposed |
| C-008 | `CateringPdfReader` | `read(pdf: Uint8Array) => Promise<ParsedOrder>` (a draft, never saved without review); `parseOrderText(text)` is the pure part | catering | proposed |
| C-009 | `InvoicePhotoReader` | `readInvoicePhoto(image: Uint8Array, mimeType: string) => Promise<{ date: string; lines: ParsedLine[] }>` (Anthropic claude-haiku-4-5, untested live); `parseInvoiceReading(responseText: string)` is the pure, exported part | count | implemented (Anthropic, untested live) |
| C-014 | `MenuRepository` | `listItems(): Promise<MenuItemWithSizes[]>` (each item's sizes, each size's recipe lines with stock item name/unit); `addItem(name: string): Promise<MenuItem>`; `addSize(menuItemId: number, label: string, sortOrder: number): Promise<MenuItemSize>`; `setRecipe(menuItemSizeId: number, lines: NewRecipeLine[]): Promise<RecipeLine[]>` (replaces a size's whole line set in one transaction, never a per-line merge); `getRecipeForSize(menuItemSizeId: number): Promise<RecipeLineWithItem[]>` (T-021: a narrower lookup for one size, not every menu item) | menu | implemented |

## Use cases (ui -> application)
| ID | Name | Input -> Output | Status |
|---|---|---|---|
| U-001 | `recordCount` | spoken text -> `NewDraft` | implemented |
| U-002 | `confirmDraft` | `(id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm, options: { force?: boolean } = {})` -> `Movement[]`, `LineProblem[]` or `StaleWarning`. Order: (1) replay guard: an already-`confirmed` draft returns its stored movements and writes nothing; (2) `lineProblems()` gate; (3) staleness check: if any item the draft writes moved after `draft.createdAt`, returns `{ kind: "stale", onHand }` and writes nothing. `force: true` skips step 3 only, never 1 or 2; (4) one `addMovementsAndConfirm` write, each row tagged `draftId`/`lineNumber` (the line's index in `draft.lines`). A `DraftAlreadyConfirmedError` from step 4 falls back to the stored movements; any other error propagates | implemented |
| U-003 | `logSale` | `(menuItemSizeId: number, quantity: number, getRecipeForSize, recordSale, addMovements) => Promise<Movement[]>` — one negative movement per recipe line (`change = -(line.amount * quantity)`), each tagged `kind: "sale"` and `saleId`; an empty recipe still records the sale but writes zero movements | implemented |
| U-004 | `buildOrders` | `(getLowStock, listSuppliers) => Promise<OrderMessage[]>` (both injected) — drops `onOrder` and supplierless rows, groups the rest by `supplierId`, quantity `max(0, targetQty - qty)`, one message per supplier with a formatted `text` (template header, date, one line per item) | implemented |
| U-005 | `forecastCateringLids` | today, range, stock of lids and containers, buffer -> `LidForecast` and `OrderSuggestion` (lids and containers) | implemented |
| U-006 | `recordInvoice` | invoice date, raw `ParsedLine[]`, alias lookup, `latestCountDates` map, save -> `Draft` (`source: "invoice"`; each line `skipped` iff its matched item's latest count date is on or after the invoice date, comparing Sydney calendar dates, not UTC instants) | implemented |
| U-008 | `getLowStock` | `(listStockItems, onHand, latestOrderMarks, latestDeliveryDates) => Promise<LowStockRow[]>` (all four injected) — joins on item id, keeps only `qty < thresholdQty` (strictly; at-threshold is excluded); each row's `onOrder` is `true` iff a mark exists with no later delivery (T-031) | implemented |

## Domain types
| Type | Fields | Rule |
|---|---|---|
| `StockItem` | id, name, unit, contentsMeasure, contentsSize, packSize, thresholdQty, targetQty, supplierId | |
| `Movement` | id (bigint), itemId, change, kind, createdAt, optional draftId, optional lineNumber | add-only; `draftId`/`lineNumber` are set when the movement came from a draft confirm (T-016), undefined otherwise |
| `NewDraft` | id, source (`"count"` \| `"invoice"`), optional date, lines (resolution `pending`, `temporary` or `confirmed`) | the shape produced before a draft is saved; `recordCount` (U-001) returns this |
| `Draft` | `NewDraft`'s fields, plus `status` (`"open"` \| `"confirmed"`) and `createdAt` | the shape `DraftRepository.get()` returns once a draft exists in the database; confirm only if `lineProblems()` is empty |
| `OnHand` | itemId, qty, daysLeft | derived, never stored |
| `LowStockRow` | itemId, name, unit, qty, thresholdQty, daysLeft, supplierId, targetQty, onOrder | `orders` feature; output of `getLowStock`, shown by `/low-stock`; feeds `buildOrders` |
| `Supplier` | id, name, deliveryDay, leadDays, messageTemplate | `orders` feature (T-031); `deliveryDay`/`leadDays`/`messageTemplate` nullable |
| `OrderLine` | itemId, name, unit, quantity | `orders` feature (T-031); one row of an `OrderMessage` |
| `OrderMessage` | supplierId, supplierName, date, lines, text | `orders` feature (T-031); output of `buildOrders`, shown by `/orders` |
| `StaleWarning` | kind `"stale"`, onHand (only the draft's items) | `confirmDraft` wrote nothing; the user decides whether to retry with `force` |
| `DraftAlreadyConfirmedError` | `Error` subclass, name `"DraftAlreadyConfirmedError"`, built from a draft id | domain-level signal that a concurrent confirm of the same draft already wrote its movements; raised by infrastructure, caught by `confirmDraft` |
| `ParsedLine` | name, quantity, unit | output of `TextParser`, before alias matching (T-013) |

## Server functions
| ID | Name | Input -> Output | Notes | Status |
|---|---|---|---|---|
| S-001 | `parseText` | text -> `ParsedLine[]` | Anthropic claude-haiku-4-5, regex fallback on error | implemented |

## Database objects
| Object | Kind | Rule |
|---|---|---|
| `movements` | table | implemented, `supabase/migrations/20261202093610_movements.sql`. Add-only, bigint id; `UPDATE`/`DELETE` refused by a trigger. `supabase/migrations/20261205000000_retry_safe_confirm.sql` (T-016) added nullable `draft_id` (references `drafts.id`) and `line_number` columns, plus the partial unique index `movements_draft_line_unique` on `(draft_id, line_number) where draft_id is not null` — the constraint `addMovementsAndConfirm` relies on to reject a repeated confirm's rows. |
| `stock_on_hand` | view | implemented, same migration. Sum of `movements.change` per item. |
| `drafts`, `draft_lines` | tables | implemented, `supabase/migrations/20261203000000_drafts.sql`. Resolution pending, temporary, confirmed; `draft_lines.draft_id` cascades on delete. |
| `stock_items`, `stock_item_aliases`, `suppliers` | tables | implemented, `supabase/migrations/20261202054851_stock_base.sql`. `suppliers` gained `delivery_day`/`lead_days`/`message_template` in T-031's `20261207020000_orders.sql` (all nullable). |
| `order_marks` | table | implemented, `supabase/migrations/20261207020000_orders.sql` (T-031). Add-only: `item_id`, `created_at`; no update/delete function, same philosophy as `movements`. |
| `menu_items`, `menu_item_sizes`, `recipe_lines` | tables | implemented, `supabase/migrations/20261207000000_menu.sql` (T-020). `recipe_lines.amount` has a database check `> 0`; `setRecipe` deletes a size's existing lines and inserts the new set in one transaction, never a per-line merge. |
| `sales` | table | implemented, `supabase/migrations/20261207010000_sales.sql` (T-021). `quantity` has a database check `> 0`. `movements.sale_id` (nullable, references `sales(id)`) ties each usage movement back to the sale that wrote it, the same role `draft_id` plays for counts/invoices. |

## Proposed (new agentic pipeline, not yet implemented)
From reviewing Adam's "Voice Stock Count" architecture diagram and a chat-UI prototype (2026-12-06); full detail in `docs/superpowers/specs/2026-12-06-agentic-pipeline-design.md`. Everything below is `proposed` only — high-level shape, not a finished signature, since the diagrams didn't give one. Each gets a real signature when its task (T-060 to T-069 in `docs/TASKS.md`) is actually planned. Q-08 to Q-10 in `docs/REQUIREMENTS.md` are all now answered (2026-12-06); nothing below is branched or coded yet regardless, since each task still needs its own design spec and plan first.

| ID | Name | Shape | Owner feature | Status |
|---|---|---|---|---|
| C-010 | `ChunkQueue` | Accepts a video chunk keyed by chunk id (idempotency key); hands chunks to worker lanes; signals "last chunk" to the Reconcile step via an explicit "done filming" flag on the final chunk, set by the phone (Q-10 answered: explicit end action, not a timeout; a timeout stays only as a connection-loss fallback) | count | proposed |
| C-011 | `ReconcileAgent` | AI port, same pattern as `aiTextParser`: merges same-item lines across a video's chunks, raises questions for anything unclear | count | proposed |
| C-012 | `ResearchAgent` | AI port: tries invoices, then the web (proposal + source, never acted on alone), then a ranked batch (max 3) of questions to the manager | count | proposed |
| C-013 | `PhotoDedupeCache` | Content-hash lookup so the same invoice/menu photo sent twice returns the cached read instead of re-reading | count | proposed |

| Use case | Input -> Output | Status |
|---|---|---|
| U-007 `confirmDraftV2` | Extends U-002: one transaction, a retry key, writes every ready line of any of the six line types, but only a `count` line reaches `movements` | proposed |

### New data stores
| Object | Kind | Rule |
|---|---|---|
| `facts` | table | Everything read or heard, saved before any matching or sorting (FR-35). Never edited, only superseded. |
| `relationship_drafts` | table | Dish/items/rule/channel lines (menu, packing rules); a generalisation of `draft_lines` to a non-`count` line type. Confirming one never writes `movements`. |
| `needs` | table | A needs-list entry (a `need`-type line) — something flagged as required but not yet resolved into a count or relationship. |
| `questions` | table | Ranked, batched (max 3 open at a time) questions raised by Reconcile or Research, with their answer once the manager responds. |
| `draft_lines` (extended) | table | Generalises today's implicit "it's a count line" assumption to a `line_type` of `count` \| `relationship` \| `rule_upgrade` \| `pack_size` \| `invoice_line` \| `need`, plus the named blocking/non-blocking flags from FR-39. |

## Change log (append only)
| Date | Contract | Change | Agent | Branch |
|---|---|---|---|---|
| 2026-11-29 | all | First draft from the System Analysis | Claude | chore/project-setup |
| 2026-12-02 | `stock_items`, `stock_item_aliases`, `suppliers` | Implemented: first migration, status proposed -> implemented | Claude | chore/supabase-base |
| 2026-12-02 | `C-002`, `movements`, `stock_on_hand` | Implemented: ledger migration (add-only trigger, on-hand view), `MovementRepository`, status proposed -> implemented | Claude | feature/ledger |
| 2026-12-02 | `C-007`, `C-008`, `U-005` | Added for the catering lid forecast; U-005 implemented | Claude | feature/catering-lids |
| 2026-12-02 | `C-001`, `C-005`, `S-001`, `ParsedLine` | Implemented: regex parser, AI parser (Anthropic, untested live), `parseText` fallback composition, `SpeechInput`, status proposed -> implemented | Claude | feature/voice-parse |
| 2026-12-03 | `C-004` | Implemented `list()` and `findByAlias(name)` (name/case/punctuation/plural, then saved alias). `upsert()` stays proposed, deferred to T-014's confirm flow | Claude | feature/alias-match |
| 2026-12-03 | `C-002`, `C-003`, `U-001`, `U-002`, `drafts`, `draft_lines` | Implemented: `drafts`/`draft_lines` migration, `DraftRepository`, `recordCount`, `confirmDraft` (DR-31 correcting math), `MovementRepository.add` now returns `Movement[]` (was `void`), status proposed -> implemented | Claude | feature/draft-confirm |
| 2026-12-03 | `C-008`, `U-005` | Lid types are free text; food type per dish; containers get an order amount; week range; `ParsedOrder` from `parseOrderText` | Claude | feature/catering-lids |
| 2026-12-03 | `C-002` | Added `latestCountDates(): Promise<Map<number, Date>>` (latest `kind = 'count'` movement per item, for T-015 invoice-line skip logic) | Claude | feature/invoice-lines |
| 2026-12-03 | `U-006` | Added `recordInvoice` (implemented): matches raw invoice lines via `matchLines`, marks a line skipped iff the invoice date is on or before its item's latest count date | Claude | feature/invoice-lines |
| 2026-12-03 | `C-009` | Added `InvoicePhotoReader` (implemented): `readInvoicePhoto` (Anthropic claude-haiku-4-5, untested live, no `ANTHROPIC_API_KEY` this session), `parseInvoiceReading` pure and exported for unit tests, status proposed -> implemented | Claude | feature/invoice-lines |
| 2026-12-03 | `U-006`, `C-009` | `src/routes/invoice.tsx` built (T-015 Task 7, final task): manual entry (date field + add-row grid) and photo upload both call `recordInvoice`/`readInvoicePhoto` and land on the same draft/review/confirm list `confirmDraft` already serves for counts; a `skipped` line shows an "Add anyway" control that flips the flag and re-`save`s; a failed photo read shows the error and still offers manual entry. No signature changes to any port or use case — all T-015 contract rows are now implemented, none left `proposed` | Claude | feature/invoice-lines |
| 2026-12-03 | `U-006` | Whole-branch review fix: `recordInvoice`'s skip check compared a `"YYYY-MM-DD"` invoice date (parsed as UTC midnight) against `latestCountDates()`'s raw UTC instant, so a same-day Sydney count before ~11am AEDT didn't skip the invoice. Corrected to compare Sydney calendar dates (`toSydneyDateString`, `Intl.DateTimeFormat` with `timeZone: "Australia/Sydney"`), on the on-or-after rule the approved design doc (`docs/superpowers/specs/2026-12-03-invoice-lines-design.md`) already specified — this row's earlier "strictly after"/"strictly before" wording was the one that had drifted and is now corrected to match | Claude | feature/invoice-lines |
| 2026-12-03 | `C-002` | T-016 Task 2: `add()`'s rows now carry optional `draftId`/`lineNumber` (persisted to the `draft_id`/`line_number` columns Task 1 added); added `getByDraftId(draftId)`, `latestMovementDates(itemIds)`, and `addMovementsAndConfirm(rows, draftId)` (one `sql.begin` transaction: inserts the rows, then marks the draft confirmed; a repeated `(draft_id, line_number)` rejects with the unique-violation error uncaught, for Task 3's replay guard to catch) | Claude | feature/retry-safe-confirm |
| 2026-12-04 | `U-002`, `C-002`, `C-003`, `StaleWarning`, `DraftAlreadyConfirmedError` | T-016 Task 3: `confirmDraft` takes `latestMovementDates`, `getMovementsByDraft`, `addMovementsAndConfirm` and `options.force` (replaces `addMovements`/`confirmRow`); adds a replay guard, a staleness check returning `StaleWarning` (skipped only by `force`) and a conflict fallback. New domain `DraftAlreadyConfirmedError`: `addMovementsAndConfirm` now throws it in place of the raw Postgres `23505`, so the application layer never sees a vendor error. `DraftRepository.confirm(id)` removed. `get()` returns `status`/`createdAt` | Claude | feature/retry-safe-confirm |
| 2026-12-04 | `movements`, `Movement`, `NewDraft`/`Draft`, `U-001` | T-016 final whole-branch review, docs-only: documented the `movements.draft_id`/`line_number` columns and the `movements_draft_line_unique` partial index added by `supabase/migrations/20261205000000_retry_safe_confirm.sql`; added `Movement`'s optional `draftId`/`lineNumber` fields; split the `Draft` domain-type row into `NewDraft` and `Draft` (status/createdAt) to match `src/features/stock/domain/types.ts`; corrected `U-001 recordCount`'s return type from `Draft` to `NewDraft` to match `src/features/count/application/record-count.ts`. No code changed | Claude | feature/retry-safe-confirm |
| 2026-12-06 | `C-010` to `C-013`, `U-007`, `facts`, `relationship_drafts`, `needs`, `questions`, `draft_lines` (extended) | Added as `proposed`, from reviewing Adam's architecture diagram and chat-UI prototype: the agentic capture pipeline's ports, generalised confirm, and new data stores. No code yet — all blocked on Q-08 to Q-10 in `docs/REQUIREMENTS.md`. See `docs/superpowers/specs/2026-12-06-agentic-pipeline-design.md` | Claude | chore/agentic-architecture-review |
| 2026-12-06 | `C-010` | Q-10 answered: `ChunkQueue`'s "last chunk" shape corrected from "unresolved" to an explicit "done filming" flag on the final chunk, set by the phone; timeout is a fallback only. Q-09 also answered (Gmail/Calendar/Sheets connectivity deferred to Phase 5) — no contract here described that, so no other row changes | Claude | chore/agentic-architecture-review |
| 2026-12-07 | `C-014`, `menu_items`, `menu_item_sizes`, `recipe_lines` | Implemented (T-020): `MenuRepository` (`listItems`, `addItem`, `addSize`, `setRecipe`), status proposed -> implemented. `/menu` screen calls it directly — no application-layer wrapper, since there was no orchestration logic beyond a pass-through (matches `count.tsx`'s `saveLinesServerFn` precedent) | Claude | feature/menu |
| 2026-12-07 | `U-003`, `C-014`, `sales`, `NewMovement` | Implemented (T-021): `logSale` (status proposed -> implemented) takes every repository call injected, same DI pattern as `recordCount`; `MenuRepository` gains `getRecipeForSize`; new `sales` table; `movements` gains `sale_id`, and `NewMovement`/`Movement` gain an optional `saleId` field alongside the existing `draftId`/`lineNumber` | Claude | feature/log-sale |
| 2026-12-07 | `C-002`, `U-008`, `LowStockRow` | Implemented (T-030): `MovementRepository` gains `averageDailyUse(windowDays)`; `onHand()`'s `daysLeft` is no longer always `null`. New `U-008 getLowStock` (first use case in the new `orders` feature folder) and domain type `LowStockRow`, shown by new `/low-stock` screen. No new tables | Claude | feature/days-left |
| 2026-12-07 | `C-002`, `C-006`, `U-004`, `U-008`, `LowStockRow`, `Supplier`, `OrderLine`, `OrderMessage`, `order_marks` | Implemented (T-031): `C-006 SupplierRepository` and `U-004 buildOrders` status proposed -> implemented. `MovementRepository` gains `latestDeliveryDates()`. `U-008 getLowStock` takes two more injected functions and gains `onOrder` per row. `suppliers` gains `delivery_day`/`lead_days`/`message_template`; new add-only `order_marks` table. New domain types `Supplier`, `OrderLine`, `OrderMessage`; `LowStockRow` gains `supplierId`/`targetQty`/`onOrder` | Claude | feature/orders |
| 2026-12-07 | Server functions in `src/server/*` (stock, count, invoice, sales, orders, menu, settings, catering), `catering_orders.lines`, `settings.cateringRules` | Implemented (T-070): the dialogs' and screens' server functions. Plain helpers they share (`loadStockRows`, `addStockItem`, `confirmReviewed`, `saveDraftMenu`) live in `src/server/internal/` and may only be imported by server-function handlers, so the database client never reaches the browser bundle. Catering order lines now store `{dish, qty, options}` (older `{dish, quantity}` rows still read). Catering packing rules are saved as JSON under the `cateringRules` settings key. `orderMessageText` gains `businessName` and the prototype's wording. |
| 2026-12-07 | `menu_item_extras`, `CatalogItem.extras`, `MenuItemInput.extras`, `catering_orders`, `catering_stock`, `settings.cateringRules`, `src/server/catering.ts`, `saveMenuExtrasServerFn`, `logSaleServerFn` | Implemented (T-071): new `menu_item_extras(menu_item_id, stock_item_id, qty>0, sort_order)`, unique per pair. `CatalogItem` gains `extras`; `MenuItemInput.extras` is optional (left out keeps the item's extras). `catering_orders` loses `source`/`attendees`/`reference`, gains `order_ref`; lines are `{dish, qty, menuItemId}`. `catering_stock` and the `cateringRules` key are gone. Catering server functions are now `cateringDataServerFn`, `readCateringPdfServerFn`, `saveCateringOrderServerFn`, `deleteCateringOrderServerFn`. `logSaleServerFn` takes the recipe plus extras off stock. | Claude | feature/reference-ui |
| 2026-12-07 | `ai_readings`, `anthropicApiKey`, `readCateringPdf`, `readInvoicePhoto` | Implemented (T-071): the AI key is `ANTHROPIC_API_KEY`, or else `CLAUDE_API_KEY_30_DAYS` (`src/shared/infrastructure/anthropic-key.ts`). New `ai_readings(key, kind, response, created_at)`: key = sha256 of kind, model, prompt and file bytes. A file is sent to the AI once, and later reads use the saved reply (only replies that parse are saved). "Clear all data" keeps this table so re-testing costs nothing. The e2e harness blanks both key names. | Claude | feature/reference-ui |
