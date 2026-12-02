# Plan: Stock domain (T-010)

Branch: `feature/stock-domain` from `main`.

1. Test first: write `tests/unit/stock-domain.test.ts` covering `unitsAdded` (loose, carton, pack, carton-of-packs) and `lineProblems` (pending, negative quantity, both, clean temporary, clean confirmed). It fails (no domain module yet).
2. Add `src/features/stock/domain/types.ts`: `StockItem`, `Resolution`, `DraftLine`, `Draft`.
3. Add `src/features/stock/domain/unit-maths.ts`: `unitsAdded(line: Pick<DraftLine, "quantity" | "cartonSize" | "packSize">): number`.
4. Add `src/features/stock/domain/line-problems.ts`: `LineProblem = "unmatched" | "invalid-quantity"`; `lineProblems(line: Pick<DraftLine, "resolution" | "quantity">): LineProblem[]`.
5. Run the test. Make it pass.
6. Update `docs/REQUIREMENTS.md` (FR-05 -> doing, T-014 finishes it), `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/AGENT-ACTIONS-LOG.md`.
7. Run `bun run lint`, `bun run typecheck`, `bun test`, `bun run build`. All green. Commit. Push. Open PR. Wait for merge before T-011/T-012 (both depend on T-010).
