# Plan: Ledger (T-011)

Branch: `feature/ledger` from `main`.

1. Write the migration `supabase/migrations/<timestamp>_movements.sql`: `movements` table, `stock_on_hand` view, and a rule/trigger that raises on `UPDATE`/`DELETE` against `movements` (per the spec's Database objects table). Idempotent (`if not exists`), matching the T-002 migration's convention.
2. Add `NewMovement` and `OnHand` types to `src/features/stock/domain/types.ts`.
3. Test first: write `tests/integration/movement-repository.test.ts` (add+onHand sums correctly; two adds sum; raw UPDATE/DELETE both throw). It fails (no `movement-repository.ts` yet).
4. Add `src/features/stock/infrastructure/movement-repository.ts`: `add(rows: NewMovement[]) => Promise<void>` (bulk insert via `Bun.sql`), `onHand() => Promise<OnHand[]>` (select from `stock_on_hand`, `daysLeft: null` for every row).
5. Start local Postgres (`bun x supabase start`), run the test. Make it pass.
6. Update `docs/CONTRACTS.md` (C-002, `movements`, `stock_on_hand` to `implemented`, change-log row), `docs/REQUIREMENTS.md` (FR-06, NFR-03), `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/AGENT-ACTIONS-LOG.md`.
7. Run `bun run lint`, `bun run typecheck`, `bun test`, `bun run build`. All green. Commit. Push. Open PR. Wait for merge before T-012/T-013.
