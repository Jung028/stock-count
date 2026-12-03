# Architecture

## Picture
Browser (screens, StoreProvider, Web Speech) -> Server function (text to lines, Anthropic with regex fallback) and Supabase PostgreSQL 16 (ledger, drafts, menu).
Only the server talks to the AI service. The full diagram is in the System Analysis doc.

## Layers
| Layer | Holds | May import |
|---|---|---|
| domain | Types, unit maths, `lineProblems()`, stock rules | nothing |
| application | Use cases: record count, confirm draft, log sale, build order | domain, ports |
| infrastructure | Supabase repos, Anthropic parser, regex parser, speech adapter | domain, application ports |
| ui | Routes, screens, `StoreProvider` | application, domain types |

## Folder layout
```
src/
  features/
    count/        stock/        menu/        orders/        reports/
      domain/ application/ infrastructure/ ui/
  shared/         # only code used by two or more features
  routes/         # TanStack Start routes, thin
tests/
  unit/           # mirrors src
  integration/    # one per feature, through the use case
supabase/migrations/
```

## Data rules
- Stock on hand is the view `stock_on_hand`, a sum over `movements`. Never stored, never edited.
- `movements` is add-only. A fix is a new row.
- Units added = quantity x carton size x pack size.
- Invoice lines dated before the latest count are skipped.
- One validation function, `lineProblems()`, decides if a draft line can be confirmed.
- Flow: Voice or invoice -> parse and match -> Draft -> Review -> Confirm -> ledger -> stock levels -> Orders.
- Confirm is retry-safe, not lock-based: the draft id is the idempotency key. A retry with the same draft id returns the first result instead of writing again; the save and the idempotency record go in one transaction, so a crash mid-save leaves nothing partial for the retry to duplicate. A unique `(draft_id, line_number)` constraint on `movements` is a second guard against the same line landing twice. Confirm disables itself the instant it is tapped, not only while a request seems to be in flight. If stock changed since a draft was opened, confirming it warns with the new on-hand figure first instead of silently applying stale numbers — no item locking, since one phone edits one draft at a time. Duplicate-file checks for uploaded invoices and catering POs are separate and unchanged.

## Decisions
Record each big decision as a short note here: date, choice, why.
- 2026-11-29: Layered feature folders with inward-only dependencies. Reason: parser, database and speech can change without touching business rules.
- 2026-12-03: Confirm's safety story is retry-safety by idempotency key, not locking. One phone edits one draft, which drops the item-lock and two-people-at-once case a multi-device design would need; what is left is the phone's own network being unreliable (a lost reply, a lost request, the server stopping mid-save, or going offline and queuing) — covered by replaying the same draft id safely rather than by restricting who can touch a draft.
