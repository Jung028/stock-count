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

## Decisions
Record each big decision as a short note here: date, choice, why.
- 2026-11-29: Layered feature folders with inward-only dependencies. Reason: parser, database and speech can change without touching business rules.
