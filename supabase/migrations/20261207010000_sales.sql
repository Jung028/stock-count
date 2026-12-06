-- T-021: sales, and movements.sale_id for traceability
-- See docs/superpowers/specs/2026-12-07-log-sale-design.md

create table if not exists sales (
  id uuid primary key,
  menu_item_size_id bigint not null references menu_item_sizes (id),
  quantity numeric not null check (quantity > 0),
  created_at timestamptz not null default now()
);

alter table movements add column if not exists sale_id uuid references sales (id);
