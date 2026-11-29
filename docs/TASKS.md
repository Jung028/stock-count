# Tasks and phase tracker

Update the status of a task the moment it changes. Statuses: `todo`, `doing`, `blocked`, `review`, `done`.
Each feature task has its own branch, spec, plan and tests.

## Phase summary
| Phase | Area | Status |
|---|---|---|
| 0 | Project setup | doing |
| 1 | Stock | todo |
| 2 | Menu | todo |
| 3 | Orders | todo |
| 4 | Reports and more | todo |
| 5 | Research (later) | todo |

## Tasks
| ID | Phase | Task | Requirements | Branch | Spec | Plan | Unit tests | Integration test | Status |
|---|---|---|---|---|---|---|---|---|---|
| T-000 | 0 | Repo setup: agent files, docs, CI | | chore/project-setup | n/a | n/a | n/a | n/a | review |
| T-001 | 0 | App scaffold: Bun, TanStack Start, strict TS, lint, test runner, layer lint rule | NFR-06 | chore/app-scaffold | todo | todo | todo | todo | todo |
| T-002 | 0 | Supabase project, first migrations, `.env.example` | NFR-04 | chore/supabase-base | todo | todo | todo | todo | todo |
| T-010 | 1 | Domain: stock items, units, `lineProblems()` | FR-05 | feature/stock-domain | todo | todo | todo | todo | todo |
| T-011 | 1 | Ledger: movements, `stock_on_hand` view, repository | FR-06 | feature/ledger | todo | todo | todo | todo | todo |
| T-012 | 1 | Voice input and text parser with fallback | FR-01, FR-02 | feature/voice-parse | todo | todo | todo | todo | todo |
| T-013 | 1 | Alias matching | FR-03 | feature/alias-match | todo | todo | todo | todo | todo |
| T-014 | 1 | Draft, review and confirm | FR-04, FR-05 | feature/draft-confirm | todo | todo | todo | todo | todo |
| T-015 | 1 | Invoice lines and the before-latest-count rule | FR-07, FR-08 | feature/invoice-lines | todo | todo | todo | todo | todo |
| T-020 | 2 | Menu items, recipes, cup sizes | FR-09 | feature/menu | todo | todo | todo | todo | todo |
| T-021 | 2 | Log sale to usage rows | FR-10 | feature/log-sale | todo | todo | todo | todo | todo |
| T-030 | 3 | Days left | FR-11 | feature/days-left | todo | todo | todo | todo | todo |
| T-031 | 3 | Suppliers and order messages | FR-12, FR-13 | feature/orders | todo | todo | todo | todo | todo |
| T-040 | 4 | History | FR-14 | feature/history | todo | todo | todo | todo | todo |
| T-041 | 4 | Reports | FR-15 | feature/reports | todo | todo | todo | todo | todo |
| T-042 | 4 | Settings | FR-16 | feature/settings | todo | todo | todo | todo | todo |
| T-050 | 5 | Research: video, own AI model, POS link | FR-17 | feature/research-later | todo | todo | todo | todo | todo |

## Definition of done
Spec and plan written, branch merged by PR, unit and integration tests pass, lint and typecheck pass, contracts updated, requirement and task rows updated, progress and log lines added.
