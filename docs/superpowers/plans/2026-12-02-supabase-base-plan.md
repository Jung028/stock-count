# Plan: Supabase base (T-002)

Branch: `chore/supabase-base` from `main`.

1. Add the `supabase` CLI as a dev dependency (`bun add -d supabase`); `bunx supabase init` to create `supabase/config.toml`.
2. Write the migration `supabase/migrations/<timestamp>_stock_base.sql` (suppliers, stock_items, stock_item_aliases, per the spec's Database objects table).
3. Test first: write `tests/integration/db.test.ts` — applies `runMigrations()`, checks the three tables exist, inserts a supplier and a stock item, reads them back. It fails (no `src/shared/infrastructure/db.ts` yet).
4. Add `src/shared/infrastructure/db.ts`: export `sql` (from `"bun"`) and `runMigrations(dir = "supabase/migrations")` that lists `*.sql` files sorted by name and runs each with `sql.file()`.
5. Start local Postgres (`bunx supabase start`), export `DATABASE_URL` to its connection string, run the test. Make it pass.
6. Add a `postgres:16` service to `.github/workflows/ci.yml`; set `DATABASE_URL` for the "Install, lint, typecheck, test" step so CI runs the same integration test.
7. Tell Adam the exact `.env.example` line to add (`DATABASE_URL=`) — do not edit the file.
8. Update `docs/CONTRACTS.md` (the three database objects to `implemented`, with a change-log row), `docs/REQUIREMENTS.md` (NFR-04), `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/AGENT-ACTIONS-LOG.md`.
9. Run `bun run lint`, `bun run typecheck`, `bun test`, `bun run build`. All green. Commit. Push. Open PR. Wait for merge before T-010.
