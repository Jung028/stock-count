-- T-014: drafts and draft_lines
-- See docs/superpowers/specs/2026-12-03-draft-confirm-design.md

create table if not exists drafts (
  id uuid primary key,
  status text not null default 'open' check (status in ('open', 'confirmed')),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create table if not exists draft_lines (
  id bigint generated always as identity primary key,
  draft_id uuid not null references drafts (id) on delete cascade,
  stock_item_id bigint references stock_items (id),
  name text not null,
  quantity numeric not null,
  carton_size numeric not null default 1,
  pack_size numeric not null default 1,
  resolution text not null check (resolution in ('pending', 'temporary', 'confirmed')),
  created_at timestamptz not null default now()
);
