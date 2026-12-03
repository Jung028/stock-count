# T-013: Alias matching

## Goal
Match what someone said (via `ParsedLine.name` from T-012) to the one stock item it means, using the item's main name or any saved "also called" name — never guessing on a near-miss.

## Requirements
- FR-03: a known alias resolves to one item; an unknown name stays `pending` and is never guessed.
- Touches DR-02 (names compared in a normal form: lower case, no punctuation, one space), DR-07 (same name or a saved other name auto-links), DR-09 (no match at all shows "New item" / stays unresolved), DR-10 (never link on a near-miss, only exact).

## Scope
- A pure normalization + matching function in `stock/domain`: given a name and the shop's items + aliases, return the matched item id or `null`. Case, punctuation and simple plural ("oats" -> "oat") are folded into one normal form before comparing. This is DR-02 plus a plural fold the rule doesn't mention yet but T-013's own test list requires; worth folding into DR-02's wording once Adam reviews it.
- `StockItemRepository` (C-004): `list()` and `findByAlias(name)` only. `upsert()` stays `proposed` — creating a new item is a person's decision (DR-10), not part of matching, and belongs to T-014's confirm flow.
- An alias matcher in `count/application`: takes `ParsedLine[]` and a `findByAlias`-shaped function (passed as an argument, same pattern as `parseText`'s `ai`/`regex` parsers, so the application layer stays free of infrastructure imports) and produces `DraftLine[]`. Matched lines get `resolution: "confirmed"`; unmatched lines get `resolution: "pending"` and `stockItemId: null`.

## Out of scope
- DR-08's "Check" state (three closest items for a near-miss) — T-013 only distinguishes exact-match from no-match, per its own "Done when". A fuzzy middle tier is a separate rule to schedule later.
- `cartonSize`/`packSize` on the produced `DraftLine`s: nothing in T-013's build step or tests asks for unit conversion, so both are set to `1` (the multiplicative identity in `unitsAdded()`) as a known simplification. Real pack-size-aware math is T-014/T-015's job once there's a screen and a confirm flow to carry it.
- Any UI. No screen calls this yet (same pattern as T-011/T-012).

## Contract changes
- C-004 `StockItemRepository`: `proposed` -> `implemented` for `list()` and `findByAlias(name)`. `upsert()` row stays `proposed`.

## Layers touched
- `stock/domain/alias-matching.ts` (new): pure, no dependencies.
- `stock/infrastructure/stock-item-repository.ts` (new): depends on `stock/domain` (types, alias-matching) and `shared/infrastructure/db`.
- `count/application/match-lines.ts` (new): depends on `count/domain` (`ParsedLine`) and `stock/domain` (`DraftLine`) only — takes the repository lookup as a function argument, same shape as `parseText`.

## Tests
- Unit (`tests/unit/alias-matching.test.ts`): exact name match; case-insensitive match; plural match ("oats" matches item "oat"); alias (other name) match; unknown name returns `null`.
- Unit (`tests/unit/match-lines.test.ts`): a matched line resolves with the item's id and `resolution: "confirmed"`; an unmatched line gets `stockItemId: null` and `resolution: "pending"`, using a fake `findByAlias`.
- Integration (`tests/integration/stock-item-repository.test.ts`): a real stock item in the database is found by its exact name, by a saved alias, and an unknown name returns `null` via the real `findByAlias`.
