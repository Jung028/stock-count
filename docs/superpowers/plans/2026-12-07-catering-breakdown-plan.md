# Catering per-dish breakdown and To buy: plan

> Executed inline, no subagents. Spec: `docs/superpowers/specs/2026-12-07-catering-pdf-design.md` § Addendum 2.

## Global Constraints
- The pure functions stay in `src/features/catering/domain/report.ts`; the page calls them in the browser.
- To buy and the totals use the same `ReportRow` maths as the order report (measure families, have conversion).

## Review Focus
1. The same stock item used by dishes in two orders → one To buy row with the summed need and the earliest date (`toBuy` test).
2. Orders before today are left out of To buy (`toBuy` test).
3. A dish's rows scale with its qty: 30 × (1 lid) gives 30 (`dishRows` test).
4. Lines saved, then read back by SQL, have `jsonb_typeof` = 'array' (integration test).
5. The existing string-encoded rows are converted by the migration, and running it again is safe (integration test).

### Task 1: Domain
In `report.ts`:
- `OrderReport.dishes[i]` gains `rows: ReportRow[]` (that dish's ingredients and extras × qty);
- add `toBuy(orders, menu, stock, today): (ReportRow & {by: string})[]`.

Tests go in `tests/unit/catering-report.test.ts`. Commit `feat(catering): per-dish rows and a To buy list`.

### Task 2: Storage fix
- Bind lines as an array (`sql.json` or an object parameter) in `catering-repository.ts` and `order-repository.ts`.
- Migration `20261211000000_json_lines.sql`: `update … set lines = (lines #>> '{}')::jsonb where jsonb_typeof(lines) = 'string'` for both tables.
- Integration tests for both. Apply the migration to the dev database. Commit `fix(db): store order lines as JSON arrays`.

### Task 3: Server and page
- `cateringDataServerFn` returns `{orders, menu: ReportMenuItem[], stock: [id, {...}][], today}`.
- `readCateringPdfServerFn` returns the lines without matching.
- New `addCateringDishServerFn(name)` returns the new menu item id.
- On the page:
  - the review rows become dish, qty and ▾ (`aria-expanded`);
  - the popup shows dishes with ▾ and a "Total for this order" list;
  - the To buy section sits at the top;
  - Needs setting up keeps its Add to menu and Set up buttons, but Add to menu now creates the item.
- Update P-15. Gate, browser at desktop and 390 px, records. Commit `feat(catering): dish dropdowns, To buy list, one-tap Add to menu`.
