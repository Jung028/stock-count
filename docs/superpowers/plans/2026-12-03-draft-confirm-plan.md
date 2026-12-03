# T-014: Draft, review and confirm — plan

Spec: `docs/superpowers/specs/2026-12-03-draft-confirm-design.md`

1. Branch `feature/draft-confirm` from `main`.
2. Add migration `supabase/migrations/20261203000000_drafts.sql` (`drafts`, `draft_lines`).
3. Add `Movement` to `src/features/stock/domain/types.ts`.
4. Write a failing assertion in `tests/integration/movement-repository.test.ts` that `add()` returns the inserted rows; update `movement-repository.ts`'s `add()` to `returning *` and return `Movement[]`. Run, confirm pass.
5. Write failing `tests/integration/draft-repository.test.ts` (save/get round-trip, re-save drops a removed line, confirm marks the row). Add `src/features/count/infrastructure/draft-repository.ts` (`save`, `get`, `confirm`). Run, confirm pass.
6. Write failing `tests/unit/record-count.test.ts`. Add `src/features/count/application/record-count.ts`. Run, confirm pass.
7. Write failing `tests/unit/confirm-draft.test.ts` (refused while any line has a problem; DR-31 correcting math on a clean draft). Add `src/features/count/application/confirm-draft.ts`. Run, confirm pass.
8. Write failing `tests/integration/count-flow.test.ts` (full path, regex-only parsing, remove the unmatched line, confirm, check `onHand()`). Run against the real DB, confirm pass once the pieces above are wired correctly.
9. Build `src/routes/count.tsx`: text field + mic button (`createSpeechInput`), "Parse" (server function running `recordCount`), editable draft lines (quantity edit and remove, each re-saving via a server function), "Confirm" (server function running `confirmDraft`, disabled while any line is `pending`), a success/problem result area. Link to it from `src/routes/index.tsx`.
10. Start the dev server; drive the real screen with the playwright browser tool: type a sentence, parse, edit a quantity, remove an unmatched line, confirm, see the result. Check the console for errors.
11. Update `docs/CONTRACTS.md` (C-002, C-003, U-001, U-002, `Movement`, `drafts`/`draft_lines`), `docs/REQUIREMENTS.md` (FR-04, FR-05, NFR-01), `docs/DATA-RULES.md` (DR-30 status fix, DR-31 -> Done, note the DR-12 partial-confirm mismatch), `docs/TASKS.md`, `docs/PROGRESS.md`.
12. Run `bun run lint && bun run typecheck && bun test && bun run build`; fix anything red; run the test suite twice for migration idempotency.
13. Commit, push `feature/draft-confirm`, open the PR, wait for merge before T-015.
