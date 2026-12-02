-- T-002: suppliers, stock_items, stock_item_aliases
-- See docs/superpowers/specs/2026-12-02-supabase-base-design.md

create table if not exists suppliers (
  id bigint generated always as identity primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists stock_items (
  id bigint generated always as identity primary key,
  name text not null,
  unit text not null,
  contents_measure text not null check (contents_measure in ('g', 'ml', 'each')),
  contents_size numeric not null check (contents_size > 0),
  pack_size numeric check (pack_size > 0),
  threshold_qty numeric not null default 0 check (threshold_qty >= 0),
  target_qty numeric not null default 0 check (target_qty >= 0),
  supplier_id bigint references suppliers (id),
  created_at timestamptz not null default now()
);

create table if not exists stock_item_aliases (
  id bigint generated always as identity primary key,
  stock_item_id bigint not null references stock_items (id) on delete cascade,
  alias text not null,
  source text not null check (source in ('count', 'invoice', 'menu')),
  created_at timestamptz not null default now()
);

-- DR-05: a name can point to only one item in a shop.
create unique index if not exists stock_item_aliases_alias_lower_idx on stock_item_aliases (lower(alias));
