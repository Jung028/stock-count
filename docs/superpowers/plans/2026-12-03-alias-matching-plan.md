# T-013: Alias matching — plan

Spec: `docs/superpowers/specs/2026-12-03-alias-matching-design.md`

1. Branch `feature/alias-match` from `main`.
2. Write failing unit tests for `normalizeName`/`findMatchingItem` in `tests/unit/alias-matching.test.ts` (exact, case, plural, alias, unknown).
3. Add `src/features/stock/domain/alias-matching.ts` (`normalizeName`, `StockItemAlias`, `findMatchingItem`) to pass step 2.
4. Write failing integration test in `tests/integration/stock-item-repository.test.ts` (exact name, alias, unknown name, against a real seeded item).
5. Add `src/features/stock/infrastructure/stock-item-repository.ts` (`list`, `findByAlias`) to pass step 4.
6. Write failing unit tests for the matcher in `tests/unit/match-lines.test.ts` (matched -> confirmed, unmatched -> pending) using a fake `findByAlias`.
7. Add `src/features/count/application/match-lines.ts` (`matchLines`) to pass step 6.
8. Update `docs/CONTRACTS.md` (C-004 `list`/`findByAlias` implemented, change log row), `docs/REQUIREMENTS.md` (FR-03), `docs/TASKS.md` (T-013), `docs/PROGRESS.md`.
9. Run `bun run lint && bun test && bun run build`; fix anything red.
10. Commit, push `feature/alias-match`, open the PR, wait for merge before T-014.
