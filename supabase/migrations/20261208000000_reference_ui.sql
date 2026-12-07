-- Reference UI: what the Voice Stock Prototype's screens save.
-- See docs/superpowers/specs/2026-12-07-reference-ui-design.md

-- Stock: a photo per item (small JPEG data URL).
alter table stock_items add column if not exists photo text;

-- Suppliers: when they deliver. mode 'days' uses delivery_days (0 = Sunday), 'every' uses delivery_every.
alter table suppliers add column if not exists delivery_mode text not null default 'none'
  check (delivery_mode in ('none', 'days', 'every', 'any'));
alter table suppliers add column if not exists delivery_days integer[] not null default '{}';
alter table suppliers add column if not exists delivery_every integer;

-- Menu: category, "this recipe makes" (ml), sizes with ml, and an ingredient list per item.
alter table menu_items add column if not exists category text;
alter table menu_items add column if not exists yield_ml numeric check (yield_ml is null or yield_ml > 0);
alter table menu_item_sizes add column if not exists ml numeric check (ml is null or ml > 0);

create table if not exists menu_ingredients (
  id bigint generated always as identity primary key,
  menu_item_id bigint not null references menu_items (id) on delete cascade,
  stock_item_id bigint not null references stock_items (id),
  amount numeric not null check (amount > 0),
  measure text not null default 'unit' check (measure in ('unit', 'g', 'kg', 'ml', 'L', 'each')),
  sort_order integer not null default 0
);

create table if not exists menu_categories (
  id bigint generated always as identity primary key,
  name text not null
);
create unique index if not exists menu_categories_name_idx on menu_categories (lower(name));

create table if not exists cup_sizes (
  id bigint generated always as identity primary key,
  name text not null,
  ml numeric not null check (ml > 0)
);
create unique index if not exists cup_sizes_name_idx on cup_sizes (lower(name));

-- Settings: one row per key.
create table if not exists settings (
  key text primary key,
  value text not null
);

-- Orders made with New order. Lines are a snapshot: [{"name","quantity","unit","itemId"|null}].
create table if not exists orders (
  id uuid primary key,
  supplier_name text not null,
  delivery_date date,
  lines jsonb not null,
  created_at timestamptz not null default now(),
  ordered_at timestamptz
);

-- Invoices: header fields, a price per line, the file, and deletion.
alter table drafts add column if not exists supplier_name text;
alter table drafts add column if not exists invoice_no text;
alter table drafts add column if not exists file text;
alter table drafts add column if not exists deleted_at timestamptz;
alter table draft_lines add column if not exists price numeric;
alter table draft_lines add column if not exists unit text;

-- Catering lids: saved orders and lid/container stock.
create table if not exists catering_orders (
  id uuid primary key,
  source text not null check (source in ('platters', 'boxes', 'buffet')),
  delivery_date date not null,
  attendees integer,
  reference text not null default '',
  lines jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists catering_stock (
  item text primary key,
  qty integer not null default 0 check (qty >= 0)
);
