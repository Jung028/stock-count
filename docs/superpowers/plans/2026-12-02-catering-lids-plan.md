# Plan: Catering lid forecast (T-022)

Spec: `docs/superpowers/specs/2026-12-02-catering-lids-design.md`. Branch: `feature/catering-lids`.

1. Records first: FR-29, FR-30, Q-06, Q-07 in REQUIREMENTS; T-022 in TASKS; C-007, C-008, U-005 in CONTRACTS with change-log rows.
2. Write the failing unit test `tests/unit/catering-lids.test.ts` (cases in the spec). Run it, see it fail.
3. Domain: `types.ts`, `default-rules.ts`, `lid-forecast.ts`. Run the test until green.
4. Application: `forecast-catering-lids.ts` with in-memory fakes in the test.
5. Prototype: Catering screen to the UI standard, check at 390 px with Playwright, publish to the prototype artifact.
6. Gate: `bun run lint && bun run typecheck && bun test`.
7. Update PROGRESS and AGENT-ACTIONS-LOG, set T-022 status, commit, push the branch, open a PR.
