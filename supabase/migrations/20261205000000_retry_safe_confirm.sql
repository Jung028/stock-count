-- T-016: retry-safe confirm — movements gains draft_id/line_number, plus a partial unique index
-- See docs/superpowers/specs/2026-12-03-retry-safe-confirm-design.md

alter table movements add column if not exists draft_id uuid references drafts (id);
alter table movements add column if not exists line_number integer;

create unique index if not exists movements_draft_line_unique
  on movements (draft_id, line_number)
  where draft_id is not null;
