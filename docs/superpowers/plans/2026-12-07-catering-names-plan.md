# Catering names linked to menu items: plan

> Executed inline, no subagents. Spec: `docs/superpowers/specs/2026-12-07-catering-pdf-design.md` § Addendum 3.

## Review Focus
1. A name linked to item A and then to item B ends up only on B (integration test).
2. "  hainanese   chicken " matches the alias "Hainanese Chicken" (unit test).
3. Deleting a menu item removes its aliases (integration test).
4. A saved order line pointing at nothing matches after a link (`relinkOrders` with aliases, unit test).
5. A blank name is rejected by the server validator.

### Task 1: Table and repository
- Migration `20261212000000_menu_item_aliases.sql`.
- In `menu-catalog-repository.ts`:
  - `CatalogItem.aliases: string[]`;
  - `linkCateringName(menuItemId, name)` (upsert on `lower(alias)`, moving the name);
  - `unlinkCateringName(menuItemId, name)`.
- Add the table to `clear-all`.
- Tests in `tests/integration/menu-aliases.test.ts`.

### Task 2: Matching
- `matchDish(dish, menu: {id; name; aliases?: string[]}[])` checks aliases too. `ReportMenuItem` gains `aliases?`.
- Unit tests in `catering-needs.test.ts` and `catering-report.test.ts`.

### Task 3: Server and UI
- `linkCateringNameServerFn` and `unlinkCateringNameServerFn` in `src/server/menu.ts`. The catering menu payload includes `aliases`.
- Catering `DishUses` not-on-menu shows a Link select and Add as new.
- The Menu popup gets a `CateringNamesEditor`.
- Extend P-15 to link a name. Gate, browser check, records, commit.
