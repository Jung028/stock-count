# Design: Days left (T-030)

## Goal
Show how long each item will last from its stock on hand and its recent rate of use, and surface items under their threshold in a low-stock list — the first screen that shows stock on hand at all (FR-06 has had no screen since T-011).

## Requirements
FR-11 (days left = stock on hand / average daily use; unknown when there's no use history). "Done when" also names a low-stock list (items under `stock_items.threshold_qty`), which is this task's UI deliverable.

## Judgment call: the averaging window
Nothing in `REQUIREMENTS.md` or `ARCHITECTURE.md` pins how "average daily use" is computed (AD-15's same-weekday forecast is a different, richer model reserved for T-031's order-building, not this task). I'm using a **fixed trailing 14-day window**: average daily use = (quantity consumed by `sale` movements in the last 14 days) / 14. This gives three distinct, testable states matching the TASKS.md acceptance line ("steady, zero and missing history"):
- **Missing**: the item has never had a `sale` movement, ever. `daysLeft` is `null` ("unknown").
- **Zero**: the item has `sale` history, but none in the last 14 days (a slow-moving or seasonal item). The average is honestly `0`, and since dividing stock by a zero rate gives no real number of days, `daysLeft` is also `null` ("unknown") — not `0` (that would misread as "none left") and not `Infinity` (not a number a manager can act on).
- **Steady**: the item has `sale` movements inside the window. `daysLeft = onHand.qty / averageDailyUse`, a real number.

Cost if the 14-day window turns out wrong: it's a single constant in one function, trivial to change later with no shape change to any type or screen.

## Scope
- `MovementRepository` (C-002) gains `averageDailyUse(windowDays: number): Promise<Map<number, number>>` — present only for items with a `sale` movement somewhere in their full history (the "missing" vs "zero" distinction above); value is the window's consumption divided by `windowDays`.
- `MovementRepository.onHand()` (already returns `OnHand` with `daysLeft`, stubbed `null` since T-011) now actually populates it, using the new lookup and a pure domain function.
- New pure domain function `src/features/stock/domain/days-left.ts`: `daysLeft(onHandQty: number, averageDailyUse: number | undefined): number | null`.
- New `src/features/orders/` feature folder (first use of the "orders" owner-feature name already reserved in `CONTRACTS.md` for `C-006`/`U-004`): a `getLowStock` use case combining `StockItemRepository.list()` and `MovementRepository.onHand()` (both injected, matching every prior use case's DI pattern) into rows for items where `qty < thresholdQty`.
- UI: `src/routes/low-stock.tsx` — a read-only list (name, qty, unit, days left or "Unknown").

## Out of scope
T-031's richer forecast (same-weekday average, catering covers, supplier grouping, order messages) — this task only computes a simple trailing average and shows a plain list, which T-031 builds on. Editing `threshold_qty`/`target_qty` (that's Settings, T-042). Any notification or alert — the list is pull, not push.

## Database objects
No new tables or columns. `averageDailyUse` reads the existing `movements` table only.

## Contract changes
- `C-002` `MovementRepository` gains `averageDailyUse(windowDays): Promise<Map<number, number>>`; `onHand()`'s signature is unchanged but `daysLeft` is no longer always `null`.
- New `U-0xx`-style use case `getLowStock` (not previously named in `CONTRACTS.md` — added fresh) in the `orders` feature.

## Layers touched
- `src/features/stock/domain/days-left.ts` (new)
- `src/features/stock/infrastructure/movement-repository.ts` (modify: add `averageDailyUse`, wire it into `onHand()`)
- `src/features/orders/domain/types.ts` (new: `LowStockRow`)
- `src/features/orders/application/get-low-stock.ts` (new)
- `src/routes/low-stock.tsx` (new)
- `src/routes/index.tsx` (modify — add a link)

## Tests
- Unit (`tests/unit/days-left.test.ts`): steady (`daysLeft(140, 10) === 14`), zero (`daysLeft(100, 0) === null`), missing (`daysLeft(100, undefined) === null`).
- Unit (`tests/unit/get-low-stock.test.ts`): fake `list`/`onHand` — only items with `qty < thresholdQty` are returned, each carrying its `daysLeft`.
- Integration (`tests/integration/movement-repository.test.ts`-style, new `tests/integration/days-left.test.ts`): a real `sale` movement inside the window makes `averageDailyUse` and `onHand().daysLeft` reflect it; an item with no `sale` movement ever is absent from `averageDailyUse`'s map and has `daysLeft: null` from `onHand()`.
- Gate: `bun run lint && bun run typecheck && bun test` clean against local Postgres.

## Done when
`averageDailyUse`/`daysLeft` are correct for steady, zero and missing history (unit-tested); `onHand()` reflects real usage against real Postgres (integration-tested); `/low-stock` lists only items under their threshold, each with a real days-left number or "Unknown", verified live in a browser; `docs/TASKS.md` T-030 moves to `done`.
