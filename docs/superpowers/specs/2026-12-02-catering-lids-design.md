# Design: Catering lid forecast (T-022)

## Goal
Tell the manager how many small and big lids the coming catering orders will use, so the lid order is placed in time. Input is a client's order PDF (uploaded now, read from the WhatsApp group later). Output is lids needed per delivery day and a suggested order amount against lid stock.

## Requirements
FR-29 (lid forecast from catering orders), FR-30 (get catering orders from PDF). Builds on FR-22 (catering raises expected use) and FR-26 (read a client's order PDF). Answers part of Q-03.

## Rules (from Adam's notes)
- Hainanese chicken, extra CC and beef rendang: 1 small container and 1 small lid.
- Laksa, wonton, har mee and ipoh hor fun: 1 big container and 1 big lid.
- Hainan chicken also uses an E7 for the soup (second small container).
- Containers: E7, E16, 650, 1050. Each container takes one lid, small or big.
- The dish table is editable: pick containers from a list with defaults, add custom extras.
- "Except wat tan hor" is unclear. The default follows the note literally and the rule is flagged **confirm** until Adam answers (Q-06).

## Scope
- Domain (pure, no I/O) in `src/features/catering/domain/`:
  - `CateringOrder`, `CateringLine`, `DishRule`, `ContainerSpec`, `LidForecast`, `LidSuggestion`.
  - `matchDish(name, rules)`: normal-form name match (DR-02). A name with no rule is returned as **unknown**, never guessed (DR-10).
  - `forecastLids(orders, rules, containers)`: containers and lids per delivery date, plus the unknown dishes.
  - `suggestLidOrder(forecast, stock, bufferPct)`: per lid size, `toOrder = max(0, ceil(need * (1 + buffer)) - onHand)` (same shape as DR-37).
  - `defaultDishRules`, `defaultContainers`.
- Application: ports `CateringOrderSource` (C-007) and `CateringPdfReader` (C-008); use case `forecastCateringLids` (U-005).
- Prototype: a Catering screen (upload PDF, dishes read, lids per day, order suggestion), using the UI standard.

## Out of scope
- Reading the PDF with AI (C-008 adapter) and the WhatsApp group reader. Both are ports only. Until they exist, a person types or confirms the lines from the PDF (draft, review, confirm, US-20).
- Saving catering orders and dish rules to the database (needs the rule table migration, next task).
- Catering client profiles (FR-25, AD-17).

## Getting the PDF
| Way in | Status |
|---|---|
| Person uploads the PDF in the app | First version (no outside dependency) |
| Forward or share the PDF to the app | Next, if WhatsApp is not possible |
| Read the WhatsApp group | Not confirmed. The WhatsApp Business Cloud API sends group messages to a webhook with a `group_id`, but PDF support in groups, which groups can join and the limits are not confirmed in the docs read. Q-07. |

Whatever the way in, the PDF becomes a draft of lines that a person reviews before anything counts (US-20). AI misreads must never silently change the forecast.

## Contract changes
New: C-007 `CateringOrderSource`, C-008 `CateringPdfReader`, U-005 `forecastCateringLids`. All `proposed`; U-005 moves to `implemented` with this task.

## Layers touched
- `src/features/catering/domain/*.ts` (new).
- `src/features/catering/application/forecast-catering-lids.ts` (new): imports domain only.
- `tests/unit/catering-lids.test.ts` (new).

## Tests
- A single order: 3 laksa and 2 chicken give 3 big and 2 small lids, plus the soup E7.
- Names match in normal form ("Ipoh Hor Fun", "ipoh hor-fun").
- An unknown dish is listed as unknown and adds no lids.
- Orders on the same date add up; different dates stay apart and sort by date.
- Order suggestion: need 100, buffer 10 percent, on hand 30 gives 80; on hand above need gives 0; zero need gives 0.
- An edited rule changes the result (custom extra, lid size swapped).
- Use case: reads orders through the port, past dates are ignored.

## Open questions
- Q-06: Wat Tan Hor lid size, and the exact container to lid map (E7, E16, 650, 1050).
- Q-07: can the WhatsApp group be read, and will PDFs from it arrive as documents?
