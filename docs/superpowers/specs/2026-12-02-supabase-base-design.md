# Design: Supabase base (T-002)

## Goal
A Postgres 16 database the app can talk to, with the first schema (suppliers, stock items, aliases) and a server-only client, and no secrets in the repo.

## Requirements
NFR-04 (no secrets in the repo; keys only in environment variables).

## Scope
- Supabase CLI for **local dev only** for now (no cloud project): `supabase/config.toml`, `supabase/migrations/`. A real Supabase project can be linked later by setting `DATABASE_URL`; nothing in the app code changes.
- One migration creating `suppliers`, `stock_items`, `stock_item_aliases` (see Database objects).
- A server-only Postgres client, `src/shared/infrastructure/db.ts`, using `Bun.sql` (project rule: never `pg` or `postgres.js`). Configured entirely from the `DATABASE_URL` environment variable; the module holds no connection string itself.
- `runMigrations()` in the same file: applies every `supabase/migrations/*.sql` file in filename order with `sql.file()`.
- CI: a `postgres:16` service container; the test step points `DATABASE_URL` at it.
- `.env.example` documents the new `DATABASE_URL` variable (Adam adds the line himself; the agent does not have file access this session).

## Out of scope
A linked Supabase cloud project, auth, storage, realtime, row-level security. Full `suppliers` fields (delivery day, lead days, message template — T-031). Alias normalization and matching logic (T-013) — this task only stores an alias string and its source.

## Database objects
| Table | Columns | Rule |
|---|---|---|
| `suppliers` | `id` bigint identity pk, `name` text not null, `created_at` timestamptz default now() | Minimal; T-031 adds delivery fields |
| `stock_items` | `id` bigint identity pk, `name` text not null, `unit` text not null, `contents_measure` text not null check in ('g','ml','each'), `contents_size` numeric not null check > 0, `pack_size` numeric check > 0 (nullable), `threshold_qty` numeric not null default 0, `target_qty` numeric not null default 0, `supplier_id` bigint references `suppliers(id)` (nullable), `created_at` timestamptz default now() | Matches the `StockItem` domain type in CONTRACTS.md |
| `stock_item_aliases` | `id` bigint identity pk, `stock_item_id` bigint not null references `stock_items(id)` on delete cascade, `alias` text not null, `source` text not null check in ('count','invoice','menu'), `created_at` timestamptz default now() | Unique index on `lower(alias)` (DR-05: a name points to only one item) |

## Contract changes
`stock_items`, `stock_item_aliases`, `suppliers` move from `proposed` to `implemented` in `docs/CONTRACTS.md`.

## Layers touched
`src/shared/infrastructure/db.ts` only (shared: both the stock and orders features will use it). No domain or application code yet.

## Tests
- Integration: `runMigrations()` against an empty database creates all three tables (checked via `information_schema`), and does not error if run a second time against the same database.
- Integration: insert a supplier, then a stock item referencing it, with the shared `sql` client; read both back through the same client.
- Gate: `bun run lint && bun run typecheck && bun test` all pass against a running local Postgres (`bunx supabase start`); CI runs the same against its `postgres:16` service.
