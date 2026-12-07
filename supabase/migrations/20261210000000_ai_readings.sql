-- Saved AI readings of uploaded files, so reading the same file again costs nothing.
-- key = sha256 of (kind, model, prompt, file bytes). Kept by "Clear all data" on purpose.
create table if not exists ai_readings (
  key text primary key,
  kind text not null,
  response text not null,
  created_at timestamptz not null default now()
);
