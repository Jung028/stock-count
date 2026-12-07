-- Catering from an order PDF: per-serving extras on menu items, and uploaded orders.
-- See docs/superpowers/specs/2026-12-07-catering-pdf-design.md
-- runMigrations re-runs every file on start, so every statement here is safe to repeat.

create table if not exists menu_item_extras (
  id bigint generated always as identity primary key,
  menu_item_id bigint not null references menu_items (id) on delete cascade,
  stock_item_id bigint not null references stock_items (id),
  qty numeric not null check (qty > 0),
  sort_order integer not null default 0
);
create unique index if not exists menu_item_extras_pair_idx on menu_item_extras (menu_item_id, stock_item_id);

-- Uploaded orders: lines are [{"dish","qty","menuItemId"|null}].
alter table catering_orders drop column if exists source;
alter table catering_orders drop column if exists attendees;
alter table catering_orders drop column if exists reference;
alter table catering_orders add column if not exists order_ref text not null default '';

-- Packing rules and lid stock are gone: extras are stock items now.
drop table if exists catering_stock;
delete from settings where key = 'cateringRules';
