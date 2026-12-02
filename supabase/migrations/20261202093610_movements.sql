-- T-011: movements (add-only ledger) and stock_on_hand
-- See docs/superpowers/specs/2026-12-02-ledger-design.md

create table if not exists movements (
  id bigint generated always as identity primary key,
  item_id bigint not null references stock_items (id),
  change numeric not null,
  kind text not null check (kind in ('count', 'sale', 'delivery', 'correction')),
  created_at timestamptz not null default now()
);

-- NFR-08: add-only. Refuse at the database, not just in application code.
create or replace function movements_no_update_or_delete()
returns trigger as $$
begin
  raise exception 'movements is add-only: % is not allowed', tg_op;
end;
$$ language plpgsql;

drop trigger if exists movements_no_update on movements;
create trigger movements_no_update
  before update on movements
  for each row execute function movements_no_update_or_delete();

drop trigger if exists movements_no_delete on movements;
create trigger movements_no_delete
  before delete on movements
  for each row execute function movements_no_update_or_delete();

-- DR-30: stock on hand is derived, never stored.
create or replace view stock_on_hand as
  select item_id, sum(change) as qty
  from movements
  group by item_id;
