# Design: Stock domain (T-010)

## Goal
The business rules for stock — types, unit maths, and the one check that decides whether a draft line can be confirmed — with no framework code and no I/O.

## Requirements
FR-05 (Confirm a draft only when `lineProblems()` is empty). This task builds the pure logic; T-014 wires it into the draft/confirm use case and UI, where FR-05 is fully met.

## Scope
- `StockItem` domain type, matching `docs/CONTRACTS.md` and the `stock_items` migration (T-002): `id`, `name`, `unit`, `contentsMeasure` (`'g' | 'ml' | 'each'`), `contentsSize`, `packSize` (nullable), `thresholdQty`, `targetQty`, `supplierId` (nullable).
- `DraftLine` and `Draft` domain types. A `DraftLine` carries `resolution: 'pending' | 'temporary' | 'confirmed'` (DR-07–DR-09: pending = Check/unresolved, temporary = New item, confirmed = Sure/Matched), plus the fields needed for unit maths: `quantity`, `cartonSize`, `packSize`.
- `unitsAdded(line)`: pure function, `quantity x cartonSize x pack size` (DR-22). A loose line uses `cartonSize: 1, packSize: 1`; a carton line sets `cartonSize` to the carton's tin count; a pack line sets `packSize` to the pack's unit count.
- `lineProblems(line)`: pure function, the single source of truth for whether a line can be confirmed. Returns an empty array when the line is clean.
  - `'unmatched'`: `resolution === 'pending'` (DR-12: confirm applies only to lines that are Sure or New; a line still on Check stays until fixed).
  - `'invalid-quantity'`: `quantity < 0` (DR-33: quantities are zero or more; decimals allowed).

## Out of scope
Supabase, persistence, the count/confirm use case and UI (T-011–T-014), alias matching (T-013), invoice-specific skip rules (T-015).

## Contract changes
None (the `StockItem`, `Draft`/`DraftLine` rows in `docs/CONTRACTS.md` already describe this shape; no new contract).

## Layers touched
`src/features/stock/domain/` only. Imports nothing from any other layer or library (enforced by `eslint.config.js`, already in place from T-001).

## Tests
- Unit: `unitsAdded` for a loose item (`cartonSize: 1, packSize: 1`), a carton item (`cartonSize: 6, packSize: 1`), and a pack item (`cartonSize: 1, packSize: 4`), plus a combined carton-of-packs case.
- Unit: `lineProblems` returns `['unmatched']` for a `pending` line, `['invalid-quantity']` for a negative quantity, both for a line that is both, and `[]` for a valid `temporary` line and a valid `confirmed` line.
- Gate: `bun run lint && bun run typecheck && bun test` all pass.
