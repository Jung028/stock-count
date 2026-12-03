# Data and naming rules

How names, units, recipes and stock must behave so the menu, the stock list, invoices and orders always agree. UI rules (`docs/UI-RULES.md`) say how screens look and act. These say what the data must be. Never renumber a rule. Change a rule in the same branch as the code.

Sources: `docs/ITEM-ALIASES.md`, `docs/product/RULES-AND-DECISIONS-PRD.md`, and the working app on the UI canvas (2026-12-01). Status: **Done** = in the prototype or canvas app, **Planned** = agreed, not built, **Proposed** = needs Adam's yes.

## Names: one item, many names
| ID | Rule | Status |
|---|---|---|
| DR-01 | One real item is one stock item and one stock row. Counting it under two names must never make two rows. | Done |
| DR-02 | Names are compared in a normal form: lower case, no punctuation, one space. "Cond Milk", "COND. MILK" and "cond milk" are the same name. | Done |
| DR-03 | A stock item has one main name and any number of other names ("also called"): invoice names, recipe names, spoken names. All point to the one item. | Done |
| DR-04 | Counts, invoice lines, recipe ingredients and order lines store the stock item, not the name typed. The name that was shown is kept as an other name, with its source (count, invoice, menu). | Planned (stored by name in the prototype) |
| DR-05 | A name can point to only one item in a shop. | Done |
| DR-06 | The person can choose which name is the main one. It then shows everywhere. | Done |

## Matching a name that arrives
| ID | Rule | Status |
|---|---|---|
| DR-07 | Same name as an item: link it automatically and show **Sure** (or **Matched**). A different name already saved as an other name: link it and show **Linked**. | Done |
| DR-08 | No exact name but close ones: show **Check** with the three closest items and a way to search all. Never a long drop-down. | Done |
| DR-09 | No match at all: show **New item**. The person adds it as a new item or links it to one that exists. | Done |
| DR-10 | The app never creates, merges or links an item on its own when the match is only close. A person confirms it. | Done |
| DR-11 | When the person picks an item for a name, the name is saved as an other name, so they are never asked about it again. They can undo the link before saving. | Done |
| DR-12 | Confirm applies only lines that are Sure or New. Lines still on Check stay on screen until fixed. | Done |
| DR-13 | A "Did you mean?" warning for near-duplicate names, and a Merge items tool, so two rows made by mistake can be joined. | Planned |

## Menu names versus stock names
| ID | Rule | Status |
|---|---|---|
| DR-14 | A menu item (a drink or dish you sell) is not a stock item. Its name is its own. Only its **ingredients** link to stock. | Done |
| DR-15 | Every ingredient on a recipe must link to a stock item, using the same matching as DR-07 to DR-12. An ingredient not in stock yet is added to stock as "not counted yet". | Done |
| DR-16 | A menu item name is unique in the shop. Cup sizes are shared across the menu (same name means the same ml). | Done |
| DR-17 | Renaming a stock item changes it everywhere (menu, orders, invoices). The old name stays as an other name. | Planned |

## Units and pack sizes
| ID | Rule | Status |
|---|---|---|
| DR-18 | Each item is counted in one unit, such as bottles or packs. Units can be added by the person. | Done |
| DR-19 | **Pack size** says how much is in one stock unit, in g or ml ("1 bag = 1000 g"). It is what lets a recipe in g or ml take stock off a count in bags. | Done |
| DR-20 | Pack size is asked, pre-filled when possible, in four places: invoice line, recipe ingredient, Add stock, Edit item. It can be skipped and added later. A guess from AI is labelled "AI filled this. Check it." | Done (AI is simulated) |
| DR-21 | g and kg convert, ml and L convert. g and ml are never converted to each other (no density guess). If they clash, ask the person for the matching measure. | Done |
| DR-22 | **Carton size** (how many in one carton) is asked only on invoice lines sold by the carton. Units added = cartons × carton size × pack. Stock itself is never counted in cartons. | Done |

## Recipes and sales
| ID | Rule | Status |
|---|---|---|
| DR-23 | A menu item is either a **single serving** or a **batch**. The person says which when adding it. | Done |
| DR-24 | **Single serving:** each ingredient amount is for one serving. A sale of N takes off N times the recipe. No cup sizes. | Done |
| DR-25 | **Batch:** each ingredient amount is for the whole batch, and the batch says how much it makes (ml or L). Cup sizes (name and ml) are sold from it. A cup uses cup ml ÷ batch ml of every ingredient. | Done |
| DR-26 | Ingredient amounts are typed in g, ml or each, and must be above zero. A batch needs a yield and at least one cup size. | Done |
| DR-27 | Logging **cups sold** counts as sales and takes stock off. Logging **made a batch** takes off the whole recipe scaled by (amount made ÷ yield) and does not count as sales. | Done |
| DR-28 | Stock taken off = amount ÷ pack size. If the item has no pack size, or the units do not match (DR-21), nothing is taken off for that ingredient, and the screen says why. | Done |
| DR-29 | An ingredient that has never been counted is not taken off (there is nothing to take from). It shows "not counted yet". | Planned (canvas app takes it off) |

## Stock, counts and invoices
| ID | Rule | Status |
|---|---|---|
| DR-30 | Stock on hand is the sum of `movements`. It is never stored or edited. Fixing a mistake is a new row. | Done (T-011; this row was stale — still said "Planned" after T-011 shipped it, fixed alongside T-014's own doc updates) |
| DR-31 | A confirmed count writes one correcting movement per line: counted amount minus what the system had. | Done (T-014, `confirmDraft`: `unitsAdded(line) - (onHand for that item, or 0 if never counted)`) |
| DR-32 | A confirmed invoice adds the units it lists. An invoice line dated before the latest count of that item is skipped, because the count already includes it. | Done (T-015: `confirm-draft.ts`'s `"invoice"` branch writes `+unitsAdded(line)` as `kind: "delivery"` for each non-skipped line; `record-invoice.ts` computes `skipped` from `latestCountDates()`; `invoice.tsx`'s "Add anyway" is the override, verified in a real browser against a real back-dated `count` movement) |
| DR-33 | Quantities are zero or more. Decimals are allowed (half a bag is 0.5). | Done |
| DR-34 | One validation function (`lineProblems()`) decides whether a line can be confirmed. The screens and the server both use it. | Done (T-010 built it, T-014 is the first to wire it into both the `/count` screen and `confirmDraft`) |
| DR-35 | Nothing changes until the person confirms. Cancel throws away every change in the flow, including new units, new items and new links. | Done |

## Orders and suppliers
| ID | Rule | Status |
|---|---|---|
| DR-36 | An item is **low** when on hand is at or below its order level. Items with no order level are never flagged. | Done |
| DR-37 | Suggested order amount = order-up-to level minus on hand. If no up-to level is set, use twice the order level. The person can change it. | Done |
| DR-38 | Each supplier has delivery days and an order-by time. The delivery day chips show only the next valid days, plus "Other date". The order-by day is worked out from the supplier's rule. | Done |
| DR-39 | An item belongs to the supplier it was last invoiced by, and is offered on that supplier's order. | Done |
| DR-40 | An order message uses the item's main name, with the amount in the unit the supplier sells (for example cartons), not the counted unit. | Proposed |
| DR-41 | A person sends the order. The app only writes the message and marks it ordered. | Done |

## Open questions
- DR-12 describes per-line partial confirm ("lines on Check stay on screen, the rest confirm"). T-014 built whole-draft, all-or-nothing confirm instead, gated on `lineProblems()` across every line — that's what `docs/CONTRACTS.md` already said ("confirm only if `lineProblems()` is empty") and what T-014's own task tests asked for. Someone should decide which model DR-12 is meant to describe going forward.
- DR-04 and DR-30 change how the prototype stores data. Confirm they are the target for the real app (they match AD in `docs/REQUIREMENTS.md`).
- DR-17: should a rename also update the name already printed on past orders? Proposed: no, history keeps the name it had.
- DR-40: do suppliers want their own product names in the message, or yours?
