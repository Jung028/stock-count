# Plan: App scaffold (T-001)

Branch: `chore/app-scaffold` (stacked on `chore/project-setup`, because `main` has no rules yet).

1. Test first: write the layer-rule test (`tests/unit/layer-rule.test.ts`). It fails (no rule yet).
2. Init Bun project, add TanStack Start, React 19, Tailwind v4, strict `tsconfig`.
3. Add ESLint with the layer rule (`no-restricted-imports` per folder). Layer-rule test passes.
4. Add the placeholder home route. Test first: `tests/integration/home.test.ts` checks the route exports a component.
5. Create the empty feature folders with `.gitkeep`.
6. Add `.env.example`, `.gitignore`, scripts.
7. Run lint, typecheck, test, build. All green.
8. Update TASKS, PROGRESS, AGENT-ACTIONS-LOG, REQUIREMENTS (NFR-06 progress). Commit. Open PR.
