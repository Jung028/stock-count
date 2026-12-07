-- Order lines were saved as a JSON string holding the array ("[...]"). Turn them into real arrays.
-- Safe to re-run: only rows still holding a string are changed.
update catering_orders set lines = (lines #>> '{}')::jsonb where jsonb_typeof(lines) = 'string';
update orders set lines = (lines #>> '{}')::jsonb where jsonb_typeof(lines) = 'string';
