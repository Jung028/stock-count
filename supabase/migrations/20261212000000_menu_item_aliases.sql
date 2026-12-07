-- Catering names: what a catering platform calls a menu item ("Hainanese Chicken with Rice (Individual Box)").
-- One menu item can have many; each name belongs to one menu item.
create table if not exists menu_item_aliases (
  id bigint generated always as identity primary key,
  menu_item_id bigint not null references menu_items (id) on delete cascade,
  alias text not null
);
create unique index if not exists menu_item_aliases_alias_idx on menu_item_aliases (lower(alias));
