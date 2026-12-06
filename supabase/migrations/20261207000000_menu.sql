-- T-020: menu_items, menu_item_sizes, recipe_lines
-- See docs/superpowers/specs/2026-12-06-menu-design.md

create table if not exists menu_items (
  id bigint generated always as identity primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists menu_item_sizes (
  id bigint generated always as identity primary key,
  menu_item_id bigint not null references menu_items (id) on delete cascade,
  label text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists recipe_lines (
  id bigint generated always as identity primary key,
  menu_item_size_id bigint not null references menu_item_sizes (id) on delete cascade,
  stock_item_id bigint not null references stock_items (id),
  amount numeric not null check (amount > 0),
  created_at timestamptz not null default now()
);
