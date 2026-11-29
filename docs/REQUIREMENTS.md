# Requirements

Source: Voice Stock Count System Analysis. Keep IDs stable. Status: `todo`, `doing`, `done`, `dropped`. Update status in the same commit as the work.

## Functional
| ID | Requirement | Phase | Status |
|---|---|---|---|
| FR-01 | Count stock by voice; speech becomes text | 1 | todo |
| FR-02 | Parse text into item lines with quantities and units (AI, regex fallback) | 1 | todo |
| FR-03 | Match spoken names to items through aliases | 1 | todo |
| FR-04 | Show a draft for review; the person can fix any line | 1 | todo |
| FR-05 | Confirm a draft only when `lineProblems()` is empty; confirmed lines become ledger rows | 1 | todo |
| FR-06 | Show stock on hand as the sum of the ledger | 1 | todo |
| FR-07 | Add delivery lines from an invoice, typed or photographed | 1 | todo |
| FR-08 | Skip invoice lines dated before the latest count | 1 | todo |
| FR-09 | Manage the menu: items, recipes, cup sizes | 2 | todo |
| FR-10 | Log a sale; it writes usage rows from the recipe | 2 | todo |
| FR-11 | Show days left for each item from stock and daily use | 3 | todo |
| FR-12 | Store supplier delivery day, lead days and message template | 3 | todo |
| FR-13 | Build one order message for each supplier from low items | 3 | todo |
| FR-14 | Show history of counts and movements | 4 | todo |
| FR-15 | Show reports from the ledger | 4 | todo |
| FR-16 | Settings for units, items and suppliers | 4 | todo |
| FR-17 | Research video recording, an own AI model and a POS link | 5 | todo |

## Non-functional
| ID | Requirement | Status |
|---|---|---|
| NFR-01 | Works on a phone, one hand, in a busy kitchen | todo |
| NFR-02 | Counting still works when the AI is down | todo |
| NFR-03 | Every stock number can be traced to ledger rows | todo |
| NFR-04 | No secrets in the repo; keys only in environment variables | todo |
| NFR-05 | UI follows the master design system | todo |
| NFR-06 | Lint, typecheck and all tests pass before merge | todo |
