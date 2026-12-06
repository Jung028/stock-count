# Design: Suppliers and order messages (T-031)

## Goal
One copy-ready message per supplier, built from the low-stock list, with a way to mark items as already ordered so they don't get ordered again before the delivery arrives. This is the payoff of the whole stock-tracking chain and completes the Must-have prototype loop (count/sell → see what's low → get an order message).

## Requirements
FR-12 (suppliers get delivery day, lead days, message template), FR-13 (one order message per supplier, grouped, filled to target, with date and a copy button), and — per T-031's own "Done when" line ("items already on order are not listed again") — FR-21 (mark-ordered tracking), even though the task board's Requirements column only names FR-12/FR-13. I'm treating FR-21 as in scope for this task since the done-when line requires it; I'll add FR-21 to T-031's Requirements column when I update the task board.

## Reconciling FR-21's two readings
FR-21's acceptance text says an on-order item "shows 'on order'" (implying still visible, just labeled); T-031's done-when says on-order items "are not listed again" (implying excluded). These aren't actually the same list:
- **`/low-stock`** (T-030's screen): still shows the item, with an `onOrder: true` flag the UI renders as a badge — nothing to re-order is still something a manager might want to see at a glance.
- **`buildOrders`** (this task's new use case): excludes `onOrder` items from the per-supplier message, so marking something ordered stops it from appearing in the *next* message you'd build — that's what "not listed again" means here.

## Judgment calls
- **Marking is per supplier-message, not per line**: one "Mark ordered" button per supplier card marks every item in that message at once (a `order_marks` row per item). Simpler UX than per-line buttons; matches how someone actually places an order (one batch to one supplier).
- **An item with no supplier** is excluded from `buildOrders` (nothing to address a message to) but still appears on `/low-stock` unaffected — noted on screen as a judgment call, not silently dropped from the app.
- **Order quantity** is `targetQty - qty`, not pack/carton-converted — matches the existing `OnHand`/`StockItem` units (ml/g/each), consistent with how the rest of the app already treats quantities.
- **`lead_days`/`delivery_day`** are captured per FR-12's literal requirement and shown on each supplier's card, but this task does not add scheduling logic (deciding *when* to order based on lead time) — that's a richer feature nothing here requires yet.
- **"On order" clears on a new delivery, not on any movement**: a `sale` after marking an item ordered shouldn't un-mark it; only a `delivery` movement dated after the mark means the order arrived.

## Scope
- Migration: `suppliers` gains `delivery_day` (text, e.g. `"Tuesday"`), `lead_days` (int), `message_template` (text, a short header line); new add-only `order_marks` table (`id`, `item_id`, `created_at`) — no update/delete, same ledger-style philosophy as `movements`.
- `src/features/orders/domain/types.ts` gains `Supplier`, `OrderLine { itemId, name, unit, quantity }`, `OrderMessage { supplierId, supplierName, date, lines: OrderLine[], text }`; `LowStockRow` gains `supplierId: number | null`, `targetQty: number`, `onOrder: boolean`.
- `src/features/orders/infrastructure/supplier-repository.ts` (C-006): `list()`, `get(id)`.
- `src/features/orders/infrastructure/order-mark-repository.ts`: `markOrdered(itemId): Promise<void>`, `latestOrderMarks(): Promise<Map<number, Date>>`.
- `src/features/stock/infrastructure/movement-repository.ts` gains `latestDeliveryDates(): Promise<Map<number, Date>>` (same shape as the existing `latestCountDates`, filtered to `kind = 'delivery'`).
- `getLowStock` (T-030) takes two more injected functions (`latestOrderMarks`, `latestDeliveryDates`) and computes `onOrder` per row: true iff a mark exists and no delivery for that item is dated after it.
- `buildOrders(): Promise<OrderMessage[]>` (U-004) — new use case: gets low-stock rows, drops `onOrder` ones and ones with no supplier, groups by `supplierId`, one `OrderMessage` per supplier with `quantity = targetQty - qty` per line and a formatted `text` (template header, date, one line per item, consistent with FR-13's "includes the date").
- UI: `/orders` — one card per supplier (message text, a Copy button using the clipboard, a "Mark ordered" button that calls `markOrdered` for every line in that card).
- `/low-stock` (T-030, modified): shows an "On order" badge when a row's `onOrder` is true.

## Out of scope
Scheduling logic from `lead_days`/`delivery_day` (deciding *when*, not just *what*, to order) — AD-15's richer same-weekday forecast belongs to a later task, not this one. Editing supplier fields from the UI (Settings, T-042, already scoped there). Per-line mark-ordered granularity. Undoing a mark (the add-only philosophy: a correction is a new delivery, not an edit).

## Database objects
- `suppliers` gains `delivery_day text`, `lead_days integer`, `message_template text` (all nullable — an existing supplier without them just has a blank card, not a broken one).
- New `order_marks (id, item_id references stock_items, created_at)`, add-only.

## Contract changes
- `C-006 SupplierRepository`: status proposed → implemented.
- `U-004 buildOrders`: status proposed → implemented; signature confirmed as `(): Promise<OrderMessage[]>` with every repository call injected.
- `C-002 MovementRepository` gains `latestDeliveryDates()`.
- New `LowStockRow` fields (`supplierId`, `targetQty`, `onOrder`); new `Supplier`/`OrderLine`/`OrderMessage` domain types.

## Tests
- Unit: `buildOrders` — quantities fill to target (`targetQty - qty`); grouping by supplier (two items, same supplier, one message with two lines); an `onOrder` item is excluded; an item with no supplier is excluded.
- Unit: `getLowStock`'s `onOrder` computation — no mark ever (false); mark with no later delivery (true); mark with a later delivery (false, matching FR-21's "until the delivery is added").
- Integration: marking an item ordered, then rebuilding orders, excludes it; a real `delivery` movement after a mark flips `onOrder` back to false on `/low-stock`.
- Gate: `bun run lint && bun run typecheck && bun test` clean against local Postgres.

## Done when
`buildOrders` groups low, not-already-ordered, has-a-supplier items into one message per supplier with quantities filled to target and today's date; `/orders` shows them with a working Copy button and a Mark ordered button; after marking, `/orders` rebuilt (or `/low-stock` reloaded) no longer treats those items as needing a fresh order, verified live in a browser; `docs/TASKS.md` T-031 moves to `done`.
