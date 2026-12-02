# Workflow: design, plan, execute

We use the Superpowers method. For each feature:

1. **Design** in `docs/superpowers/specs/YYYY-MM-DD-<feature>-design.md`: goal, requirement IDs, contract changes, layers touched, tests, open questions.
2. **Plan** in `docs/superpowers/plans/YYYY-MM-DD-<feature>-plan.md`: ordered small steps, each with its test.
3. **Branch** `feature/<name>` from `main`.
4. **Execute** the plan. Test first. After each step update TASKS, PROGRESS, the actions log, and CONTRACTS if needed.
5. **Verify**: unit tests, integration test, lint, typecheck.
6. **PR**: fill the template. Review, then merge.

Specs and plans are never deleted. If the plan changes, add a dated note at its end.
