# AGENTS.md: rules for every agent

All agents (Claude Code, Codex, any other) work from this file. If you change how we work, change it here in the same branch.

## Read before you start (in order)
1. `docs/TASKS.md`: pick the next open task. Do not invent work.
2. `docs/REQUIREMENTS.md`: the task's requirement IDs.
3. `docs/CONTRACTS.md`: every shared interface. Use it, do not guess.
4. `docs/ARCHITECTURE.md` and `docs/CODING-RULES.md`: where code goes and how it looks.
5. `docs/UI-STRUCTURE.md` (the standard every screen follows), `docs/UI-RULES.md`, `docs/DATA-RULES.md` and `docs/ITEM-ALIASES.md`: how screens are built, how they behave, what the data must be, and how item names link. Reference screens: `prototype/` and `design/canvas/`.
6. `docs/PROGRESS.md` and `docs/AGENT-ACTIONS-LOG.md`: what is done and what others just did.

## The loop (Superpowers method)
Every feature follows these steps. No skipping.
1. **Design**: write `docs/superpowers/specs/YYYY-MM-DD-<feature>-design.md`. Cover the goal, requirement IDs, the contract changes, the layers touched and the tests.
2. **Plan**: write `docs/superpowers/plans/YYYY-MM-DD-<feature>-plan.md`. Small steps. Each step names its test first.
3. **Branch**: `git switch -c feature/<short-name>` from `main`. One feature per branch. Fixes use `fix/<name>`, chores use `chore/<name>`.
4. **Execute**: follow the plan step by step. Write the test first, then the code.
5. **Test**: unit tests for every unit, integration tests for every feature. All must pass, with lint and typecheck.
6. **Update the records** (see below), commit, open a PR.
7. **Push and wait**: push the branch and open the PR. Wait until it is merged into `main` before branching for the next feature. Do not start a second feature branch while one is still open.

## Update the records on every iteration
An iteration is one step of a plan. After each one, in the same commit:
- `docs/TASKS.md`: set the task status (`todo`, `doing`, `blocked`, `review`, `done`).
- `docs/PROGRESS.md`: add one line under the current phase.
- `docs/AGENT-ACTIONS-LOG.md`: append one row. Never edit or delete old rows.
- `docs/CONTRACTS.md`: if any interface was added or changed, update it first, then the code.
- `docs/REQUIREMENTS.md`: update the status of requirements you finished.

- `docs/research/` and `design/options/`: if you changed a design choice, research doc or option page, re-export the copy there (see `docs/research/README.md`).

A step is not done until the records match the code.

## Hard rules
- Never push to `main`. Open a PR from your feature branch.
- Never write implementation code for a task before its spec (`docs/superpowers/specs/`) and plan (`docs/superpowers/plans/`) files exist. If either is missing, write it first (loop steps 1-2), then branch and execute.
- One feature branch in flight at a time: after pushing and opening a PR, wait for it to merge into `main` before creating the next feature branch.
- Update `docs/TASKS.md` (task status) and `docs/PROGRESS.md` (one line, current phase) for every task and every step, not only at hand-off. Status must always match reality, not just intent.
- Never commit secrets. Use `.env` and keep `.env.example` current.
- Never edit the ledger rows or write stock on hand directly. Stock is a sum of `movements`.
- Do not change a contract silently. A contract change needs a row in the contracts change log and a note in the PR.
- If a rule here blocks you, stop and ask. Do not work around it.
- Commit messages: `type(scope): short summary`, for example `feat(count): parse spoken quantities`.
- Run the dev server as `bun --bun node_modules/.bin/vite dev`, not `bun run dev`: `vite`'s bin has a `node` shebang, so a plain `bun run dev` executes it under Node, where `Bun.sql` (`import ... from "bun"`) cannot resolve. `bun run build`/`bun test` are unaffected (they already run under Bun).
- Run tests as `bun run test` (or `bun test --max-concurrency=1`), not bare `bun test`: the default concurrency runs integration test files in parallel against the one shared test database, and their `afterAll`s drop tables another file is still using.
- Tests never touch the app's database. Under `bun test`, `src/shared/infrastructure/database-url.ts` points the client at `<DATABASE_URL's database>_test` (or `TEST_DATABASE_URL`), and `tests/setup/test-database.ts` creates it if missing. Never point tests at the dev database: their cleanup drops tables.

## Handoff
When you stop, leave the log row complete and set any unfinished task to `doing` or `blocked` with a reason, so the next agent can start from the files alone.
