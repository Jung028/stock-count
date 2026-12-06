# Design: Menu, recipes, cup sizes (T-020)

## Goal
A drink has one or more sizes, and each size has a recipe — a list of stock items and the amount of each used to make one. This is pure configuration: it never writes to the stock ledger. It exists so T-021 (log a sale) has something to read a recipe from.

## Requirements
FR-09 (manage the menu: items, recipes, cup sizes). Not in scope: FR-10 (log a sale, T-021 — depends on this task), FR-20 (import a menu from a photo, Could, deferred past the minimum prototype per `docs/REQUIREMENTS.md` 1.7).

## Scope
- Migration: `menu_items` (a drink: name), `menu_item_sizes` (a size of a drink: `menu_item_id`, `label` e.g. "Small"/"Regular"/"Large", `sort_order`), `recipe_lines` (`menu_item_size_id`, `stock_item_id`, `amount` — the quantity of that stock item's own unit used in one drink of that size).
- `MenuRepository` (new contract `C-014`) in `src/features/menu/infrastructure/`: `listItems(): Promise<MenuItemWithSizes[]>`, `addItem(name: string): Promise<MenuItem>`, `addSize(menuItemId, label, sortOrder): Promise<MenuItemSize>`, `setRecipe(menuItemSizeId, lines: NewRecipeLine[]): Promise<RecipeLine[]>` (replaces a size's whole recipe in one call — a size has exactly one current recipe, no recipe history to preserve, so an upsert-by-replace is simpler than per-line edits and matches how `draft-repository.save` already replaces a draft's whole line list).
- Domain types in `src/features/menu/domain/types.ts`: `MenuItem { id, name }`, `MenuItemSize { id, menuItemId, label, sortOrder }`, `RecipeLine { id, menuItemSizeId, stockItemId, amount }`, `MenuItemWithSizes` (a menu item with its sizes, each size with its recipe lines and each line's stock item name/unit for display).
- Application use case `src/features/menu/application/manage-menu.ts`: thin orchestration over the repository — no business rule beyond "amount > 0" (enforced by a database check constraint, same pattern as `stock_items.contents_size`), since there's no draft/review/confirm cycle here (nothing changes stock).
- UI: `src/routes/menu.tsx` — a list of drinks (name, sizes), an "Add menu item" flow (name, then add one or more sizes, then for each size pick stock items from a dropdown and enter an amount). Reuses `src/styles.css`'s tokens and the card/line-pattern classes `count.tsx`/`invoice.tsx` already established (T-017) — no new visual pattern, no new tokens.

## Out of scope
Editing an existing recipe after creation (only add-new in this task — FR-09's acceptance criteria only requires a drink to *have* a recipe, not to be editable after; editing is a natural but unrequested follow-up), FR-10 (T-021), FR-20 (menu-photo import), deleting a menu item.

## Database objects
| Object | Columns / definition | Rule |
|---|---|---|
| `menu_items` | `id` bigint identity pk, `name` text not null, `created_at` timestamptz not null default now() | |
| `menu_item_sizes` | `id` bigint identity pk, `menu_item_id` bigint not null references `menu_items(id)` on delete cascade, `label` text not null, `sort_order` int not null default 0, `created_at` timestamptz not null default now() | |
| `recipe_lines` | `id` bigint identity pk, `menu_item_size_id` bigint not null references `menu_item_sizes(id)` on delete cascade, `stock_item_id` bigint not null references `stock_items(id)`, `amount` numeric not null check (amount > 0), `created_at` timestamptz not null default now() | `setRecipe` deletes a size's existing lines and inserts the new set in one transaction (replace, not merge) |

## Contract changes
- `C-014` `MenuRepository` (new): `listItems()`, `addItem(name)`, `addSize(menuItemId, label, sortOrder)`, `setRecipe(menuItemSizeId, lines)` — `proposed` until this task implements it.
- `U-003` `logSale` (already `proposed`, T-021's contract) stays unchanged here; T-021 will read recipes through `MenuRepository.listItems()` (or a narrower lookup this task also exposes if T-021 needs one — that choice belongs to T-021's own design, not this one).

## Layers touched
- `src/features/menu/domain/types.ts` (new)
- `src/features/menu/infrastructure/menu-repository.ts` (new)
- `src/features/menu/application/manage-menu.ts` (new)
- `src/routes/menu.tsx` (new)
- `supabase/migrations/` (new migration)

## Tests
- Unit: none beyond type-checking — no business logic beyond what the database constraint already enforces (same reasoning as T-011's ledger migration: a thin repository over a migration has nothing to unit-test on its own).
- Integration (`tests/integration/menu-repository.test.ts`): `addItem` then `addSize` then `setRecipe` then `listItems` returns the item with its size and recipe lines, amounts and stock item names intact; calling `setRecipe` twice on the same size replaces the lines rather than appending (proves replace-not-merge); an `amount <= 0` insert is rejected by the database.
- Gate: `bun run lint && bun run typecheck && bun test` clean against local Postgres, same as every prior task.

## Done when
`/menu` lists drinks and their sizes; adding an item, a size and a recipe (stock items + amounts) round-trips through real Postgres; the integration test above passes; `docs/TASKS.md` T-020 moves to `done`.
