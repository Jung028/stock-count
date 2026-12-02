# Design: Ledger (T-011)

## Goal
Stock on hand is always a sum of add-only rows (NFR-03, NFR-08). No code path can update or delete a ledger row, including by mistake — the database itself refuses it.

## Requirements
FR-06 (show stock on hand as the sum of the ledger), NFR-03 (every stock number traces to ledger rows). Touches NFR-08 (add-only ledger enforced by the database) since it is the same table.

## Scope
- Migration: `movements` table (add-only) and `stock_on_hand` view (sum of `movements.change` per item), per `docs/CONTRACTS.md`'s Database objects and `docs/DATA-RULES.md` DR-30/DR-31.
- Database-level enforcement: a rule or trigger on `movements` that raises on `UPDATE` or `DELETE`, so NFR-08's "refused by the database" holds even if application code has a bug.
- `MovementRepository` (C-002) in `src/features/stock/infrastructure/`: `add(rows: NewMovement[]) => Promise<void>`, `onHand() => Promise<OnHand[]>`, backed by `Bun.sql` (the shared client from T-002).
- `NewMovement` and `OnHand` domain types added to `src/features/stock/domain/types.ts`, matching `docs/CONTRACTS.md`'s `Movement` and `OnHand` rows (`OnHand.daysLeft` stays out of scope here — it needs usage history from T-021/T-030; this task returns `daysLeft: null`).

## Out of scope
`daysLeft` calculation (T-030), `confirmDraft` writing movements from a draft (T-014 — this task only builds the repository other tasks will call), any UI.

## Database objects
| Object | Columns / definition | Rule |
|---|---|---|
| `movements` | `id` bigint identity pk, `item_id` bigint not null references `stock_items(id)`, `change` numeric not null, `kind` text not null check in ('count', 'sale', 'delivery', 'correction'), `created_at` timestamptz not null default now() | Add-only: a rule/trigger rejects `UPDATE` and `DELETE` |
| `stock_on_hand` | view: `select item_id, sum(change) as qty from movements group by item_id` | Derived, never stored (DR-30) |

`kind` values: `count` (a confirmed stock count line), `sale` (menu usage, T-021), `delivery` (invoice line, T-015), `correction` (a standalone fix, DR-31/FR-19). T-011 only needs the column and constraint to exist; callers choosing `kind` arrive in later tasks.

## Contract changes
`C-002` (`MovementRepository`) moves from `proposed` to `implemented`. `movements` and `stock_on_hand` move from `proposed`(not yet listed with a status — added fresh) to `implemented`.

## Layers touched
- `src/features/stock/domain/types.ts`: add `NewMovement`, `OnHand` (modify, same file as T-010 — no new domain logic, so no new file).
- `src/features/stock/infrastructure/movement-repository.ts` (new): implements C-002, imports the domain types and the shared `sql` client. Infrastructure may import domain (per the layer rule), so this is allowed.
- `supabase/migrations/`: new migration file.

## Tests
- Unit: none new — no domain logic is added, only types (types have nothing to unit test on their own).
- Integration (`tests/integration/movement-repository.test.ts`):
  - `add()` then `onHand()` returns the summed quantity per item.
  - Two `add()` calls (e.g. +10 then -3) sum correctly — proves on-hand is a running sum, not a last-write-wins value.
  - A raw `UPDATE movements ...` and a raw `DELETE FROM movements ...` both throw (proves NFR-08 at the database level, not just through the repository).
- Gate: `bun run lint && bun run typecheck && bun test` all pass against local Postgres; CI's `postgres:16` service runs the same.
