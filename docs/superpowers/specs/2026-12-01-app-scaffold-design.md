# Design: App scaffold (T-001)

## Goal
An empty but runnable app with the quality gates in place, so every later feature starts from a green build.

## Requirements
NFR-06 (lint, typecheck and all tests pass before merge). Sets up for NFR-01, NFR-04, NFR-05.

## Scope
- Bun project with TanStack Start, React 19, Tailwind v4, strict TypeScript.
- One placeholder home route that renders "Voice Stock Count".
- Lint (ESLint) with a rule that enforces the layer direction: ui -> application -> domain <- infrastructure.
- Test runner: `bun test`. Unit tests in `tests/unit`, integration tests in `tests/integration`.
- Scripts: `lint`, `typecheck`, `test`, `dev`, `build`.
- `.env.example` and `.gitignore` (no secrets).
- Feature folders created empty: count, stock, menu, orders, reports (each with domain, application, infrastructure, ui).

## Out of scope
Supabase, voice, AI, real screens, design system. Those are T-002 onward.

## Contract changes
None.

## Layers touched
All folders created, no logic yet. One tiny proof in `shared/` is not needed.

## Tests
- Unit: a test that checks the layer rule. A fixture file where `domain` imports from `ui` must fail lint; a valid import must pass.
- Integration: a smoke test that the home route module exports a component.
- Gate: `bun run lint && bun run typecheck && bun test` all pass; CI runs the same.
