-- T-031: suppliers' order fields, add-only order_marks
-- See docs/superpowers/specs/2026-12-07-orders-design.md

alter table suppliers add column if not exists delivery_day text;
alter table suppliers add column if not exists lead_days integer;
alter table suppliers add column if not exists message_template text;

create table if not exists order_marks (
  id bigint generated always as identity primary key,
  item_id bigint not null references stock_items (id),
  created_at timestamptz not null default now()
);
