-- T-015: invoice lines
-- See docs/superpowers/specs/2026-12-03-invoice-lines-design.md

alter table drafts add column if not exists source text not null default 'count' check (source in ('count', 'invoice'));
alter table drafts add column if not exists date date;
alter table draft_lines add column if not exists skipped boolean not null default false;
