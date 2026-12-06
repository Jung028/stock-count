# Design: Log a sale (T-021)

## Goal
Selling a drink writes one usage movement per recipe item, scaled by quantity, so stock on hand falls immediately — no draft, no review, no confirm step (unlike counts/invoices, nothing here is ambiguous enough to need review).

## Requirements
FR-10 (log a sale; it writes usage rows from the recipe). Builds on T-020's `menu_items`/`menu_item_sizes`/`recipe_lines` and T-011's `movements` ledger.

## Scope
- Migration: a `sales` table (`id` uuid pk, `menu_item_size_id` references `menu_item_sizes(id)`, `quantity` numeric not null check > 0, `created_at`) — the "sale" event itself, so usage is traceable to it (FR-10's acceptance criteria), the same role `drafts` plays for counts/invoices. `movements` gains a nullable `sale_id uuid references sales(id)` column, parallel to its existing `draft_id`.
- `MenuRepository` (C-014) gains `getRecipeForSize(menuItemSizeId): Promise<RecipeLineWithItem[]>` — a narrower, indexed lookup so logging a sale doesn't fetch every menu item to find one size's recipe.
- New feature folder `src/features/sales/`: domain types (`NewSale`, `Sale`), infrastructure (`recordSale`), application (`logSale` — the use case: fetch the recipe, compute one negative movement per recipe line (`change = -(line.amount * quantity)`), record the sale, write the movements, all via injected functions per this codebase's established DI pattern (same shape as `recordCount`) since application code may not import infrastructure directly.
- UI: a "Log a sale" screen (`src/routes/log-sale.tsx`) — pick a drink, pick its size, enter a quantity, one button, writes immediately. Reuses T-017's tokens/classes.

## Out of scope
Showing sales history (FR-14, Phase 4), any UI warning about "this will make stock go negative" (no requirement asks for it — stock on hand can legitimately go negative if a sale is logged before its ingredient was ever counted; that's existing, documented behavior of the ledger, not new to this task), idempotency/retry keys (nothing in FR-10 or the acceptance criteria asks for one, and unlike confirm there's no draft that could be replayed — a sale is one direct write, matching every other "Add" button already in this codebase).

## Database objects
| Object | Columns / definition | Rule |
|---|---|---|
| `sales` | `id` uuid primary key, `menu_item_size_id` bigint not null references `menu_item_sizes(id)`, `quantity` numeric not null check (quantity > 0), `created_at` timestamptz not null default now() | |
| `movements` (altered) | add nullable `sale_id uuid references sales(id)` | Parallel to the existing `draft_id`/`line_number` columns from T-016 |

## Contract changes
- `U-003` `logSale` (already `proposed`): signature fixed to `logSale(menuItemSizeId: number, quantity: number, getRecipeForSize, recordSale, addMovements): Promise<Movement[]>` — moves to `implemented`.
- `C-014` `MenuRepository` gains `getRecipeForSize`.

## Layers touched
- `src/features/menu/infrastructure/menu-repository.ts` (modify — add `getRecipeForSize`)
- `src/features/sales/domain/types.ts` (new)
- `src/features/sales/infrastructure/sale-repository.ts` (new)
- `src/features/sales/application/log-sale.ts` (new)
- `src/routes/log-sale.tsx` (new)
- `src/routes/index.tsx` (modify — add a link)
- `supabase/migrations/` (new migration)

## Tests
- Unit (`tests/unit/log-sale.test.ts`): a size with a two-line recipe, quantity 3, writes two movements with `change` equal to `-(recipe amount * 3)` each, `kind: "sale"`, tagged with the recorded sale's id — matching TASKS.md's own acceptance line ("a large flat white writes the right rows"). A size with an empty recipe writes zero movements (not an error — nothing to scale).
- Integration (`tests/integration/sale-repository.test.ts` and an extension of the menu-repository test, or a new one): logging a sale through the real repositories lowers `stock_on_hand` by the expected amount; `getRecipeForSize` returns only the named size's lines.
- Gate: `bun run lint && bun run typecheck && bun test` clean against local Postgres.

## Done when
`/log-sale` lets a person pick a drink, a size and a quantity and log it; stock on hand drops by the recipe amount × quantity for each ingredient, verified live in a browser against real Postgres; the tests above pass; `docs/TASKS.md` T-021 moves to `done`.
