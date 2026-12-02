# Coding rules

These apply to every software project, not only this one.

## Clean code
1. Names say what a thing is or does. No `data`, `tmp`, `handle2`. Functions are verbs, types are nouns.
2. One function does one thing. Aim for under 30 lines and 3 parameters. Past that, split or pass an object.
3. No duplicated logic. The second copy becomes a shared function. The one rule lives in one place (for example `lineProblems()`).
4. No magic numbers or strings. Name them as constants or enums.
5. Comments explain why, never what. Delete dead code, do not comment it out.
6. Prefer pure functions. Keep side effects at the edges.
7. Fail early with clear errors. Never swallow an error. Never use `any`; use `unknown` and narrow it.
8. TypeScript strict mode on. Validate all outside input at the edge (forms, server functions, database rows).

## Layering (dependencies point inward only)
`ui` -> `application` -> `domain` <- `infrastructure`
- **domain**: pure business rules and types. Imports nothing from other layers or libraries.
- **application**: use cases. Orchestrates domain code through ports (interfaces).
- **infrastructure**: implements ports (Supabase, Anthropic, Web Speech). The only place that knows vendors.
- **ui**: screens and components. Calls use cases. Holds no business rules.
A lower layer never imports a higher one. A lint rule enforces this.

## Files and structure
- Feature folders: `src/features/<feature>/{domain,application,infrastructure,ui}`.
- Shared code only in `src/shared`, and only when two features need it.
- One concept per file. A file over 300 lines gets split.

## Tests
- Every unit has a unit test. Every feature has an integration test through its use case and a fake or test database.
- Write the test first. A bug fix starts with a failing test.
- Tests are fast, independent and need no network. Name them `it('does X when Y')`.
- A change is not done until tests, lint and typecheck pass.

## Git
- One feature per branch: `feature/<name>`. Small commits. Message `type(scope): summary`.
- PR links the requirement IDs and lists contract changes.
- Never rewrite shared history. Never push to `main`.

## UI
- Follow the master design system. Every colour, font size and component is defined once and reused. No one-off inline styles.
- Status always has a word, never colour alone.

## Records
- Contracts, tasks, progress and the actions log are updated in the same commit as the code.
