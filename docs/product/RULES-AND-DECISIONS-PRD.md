# Voice Stock Count: Rules, Decisions and PRD

Nov 29, 2026 · @adam

This document records every rule and decision made so far while building the Voice Stock Count prototype for Kopi & Co, then turns them into a PRD. The prototype (`prototype/index.html`, v71 when this was copied into the repo) is the source of truth for behaviour.

# Part 1: Rules and decisions

## 1. Principles

- **One shared stock list is the hub.** Counts, invoices, menu ingredients and orders all point at the same item. Nothing keeps its own copy of an item.
- **Any order of entry works.** A user can count first, upload an invoice first, or add the menu first. The result must be the same item, with no duplicates and no blocking.
- **Start empty.** No sample data and no sample buttons. The user adds everything themselves, so the real workflow is tested.
- **Never block, always explain.** If something cannot be calculated (no tin size, not counted yet), skip it and say why in plain words.
- **The user stays in control.** Anything suggested (order amount, unit, pack size) can be edited before it is saved.
- **Follow the invoice.** The way a supplier sells an item (carton, box) is how the app orders it again.
- **Ask only where it is natural.** Optional details (tin size, order level) are asked in the place where the user already has the information, and never required.

## 2. Items, names and linking

- **Identity.** Every item has one main name plus other names ("Also called"), such as invoice names or recipe names. All names add to one stock number.
- **Search and link.** When a name is typed in a count, invoice or recipe, it is matched against every name in the stock list. If it is not found, the user can "Link to existing item" and can undo the link before saving.
- **Make main.** The user can choose which name shows everywhere.
- **Not counted yet.** An ingredient added from the menu but never counted or invoiced is created as a placeholder ("Not counted yet"). It exists in the stock list so recipes work, but it holds no quantity.
- **When the placeholder clears.** It becomes a normal item when it is counted, when an invoice adds it (the invoice quantity and unit replace the placeholder), or when it is saved in Edit item with a quantity above zero.
- **Placeholder unit.** If the recipe unit is a measure (g, ml), the placeholder is counted in "each" until the user says how it is bought.
- **Known gap.** There is no "Did you mean?" warning for near-duplicate names and no Merge items tool yet.

## 3. Units and pack sizes

- **Counting unit.** Each item is counted in one unit (tin, pack, bottle, each, g, ml). Units are a shared list. Every unit dropdown ends with "+ Create new unit", and new units can be added anywhere.
- **Pack size ("1 tin = 395 g").** Optional for every item that is counted in a non-measure unit. It is stored in g or ml and converts recipe amounts to tins.
- **Where pack size is asked.** On the invoice (AI reads "395g" from the item name and pre-fills it), on the menu draft under each ingredient, in Add stock, and in Edit item. It can always be added later.
- **Measures offered.** g, kg, ml, L. Stored as g or ml. If the recipe is in ml and the pack size is entered in g, the app warns and asks for the matching measure. It does not guess density.
- **One size per item.** An item has one pack size. A second recipe in a different measure family cannot convert.
- **Pack inside a box.** When an invoice line is sold as a carton, box, case or any other container different from the counting unit, the app asks "How many tins in one box?". Custom container units are allowed.
- **Usually bought in.** The container and its size are saved on the item, so orders and order levels can use cartons.

## 4. Invoices

- **Edit like other lists.** Lines use "Remove line" links, not ticks, and every field can be changed before confirming.
- **Two units per line.** "Sold as" is how the supplier sells it (carton). "Counts as" is how the app counts it (tin). The total in stock is quantity × pieces per container.
- **Order again in the invoice unit.** If it arrived as 1 carton, it is ordered as cartons, never as loose tins.
- **AI fill.** The AI suggests unit, pack size and match to an existing item, labelled "AI filled this. Check it." Edited lines are marked "You edited this line". In the prototype the lookup is simulated.
- **Supplier.** Each invoice belongs to a supplier. That supplier then appears under Orders with the items bought from them.
- **Missing items.** An item on the menu but not on the invoice does not block anything. An item on the invoice but not in stock is added.
- **No sample button.** Invoices are added by upload or by hand only.

## 5. Menu, recipes and cup sizes

- **Purpose of the menu.** It connects sold items to ingredients. It never shows how many are in stock.
- **Recipe types.** Some shops make a drink one cup at a time, others make a batch (for example 5 litres). A recipe can state its batch amount, and each ingredient amount is for that whole batch.
- **Sizes.** Cup sizes are one shared catalogue. In a recipe the size is a dropdown of existing sizes with "+ Add new". Each size uses its share of the recipe: a 300 ml cup from a 250 ml recipe uses 1.2× of everything.
- **Editing sizes.** Sizes can be added and edited on the Cup sizes page, in ml, L or fl oz (stored as ml). A change applies to future sales only. Counts and sales already logged keep the old size, and a warning says so.
- **Draft menu screen.** Same style as other lists: a "Delete" link per item, no tick boxes, "Only show needs you", expand and collapse all.
- **Ingredient status.** Each ingredient shows In stock, New item or Missing. New items are added to stock as "Not counted yet" when the menu is confirmed.
- **Update menu.** Items can be edited later, one at a time or several together, and the app only asks for what is missing.

## 6. Sales and stock deduction

- **Logging a sale** takes ingredients off the current stock number (the last count or invoice), not a hidden baseline.
- **Share of the recipe.** For a sized drink the share is cup size ÷ batch amount. For a drink with no size it is the quantity sold. Each ingredient amount is multiplied by that share. It is not divided by the number of tins.
- **Conversion to the stock unit.** Same unit: used directly. Both measures: converted (g to kg). Measure to tins or packs: divided by the pack size (19.75 g ÷ 395 g = 0.05 tin).
- **Skipped, with a reason.** Items not counted yet ("nothing to take off"), not in stock, no amount in the recipe, or no pack size are not deducted. The preview says why.
- **Preview.** It shows the share of the batch, then each line as "have 6, left 5.95" so the user sees what it is subtracted from.
- **Audit.** Each sale adds a history entry and increases the item's sold count.

## 7. Order levels and suggestions

- **Where it is set.** Optional, on Edit item ("Order when below" and "Order up to"), and inline as "Keep at least" in New order for any item without a level. It is not required at count, invoice or menu time.
- **Unit must be obvious.** If the item is bought in cartons, the user chooses whether the numbers are in tins or cartons. A live line shows both, for example "2 cartons (= 20 tins)".
- **Suggestion logic.** Below the level: order up to "Order up to" (or the level if empty). No level but a known days-left: enough for 7 days. Not counted yet: no suggestion.
- **Order unit.** The suggested quantity is converted to the invoice or usual unit (cartons).
- **Level column.** The order list shows each item's level. It is red when stock is below it and black otherwise. There is no explanation text. Items below their level are ticked automatically.
- **Low items on Home** use the same level.

## 8. Orders and suppliers

- **Orders by supplier.** Orders shows "Your suppliers" cards. A supplier appears as soon as an invoice or order exists. Opening one lists the items bought from them before, with a "Show all stock" switch.
- **Select, do not type.** The user ticks items. The app suggests amounts and the user can edit every amount before creating the order. "Add an item not in stock" is available for one-offs.
- **Quantities in the invoice unit** (for example 3 cartons, 10 tins each).
- **Delivery days.** Each supplier can be set up on the Suppliers page (Add supplier, Edit, Set days): set weekdays (quick picks: every day, weekdays, Mon Wed Fri, Tue Thu), every N days, or any day on request.
- **Order deadline.** N days before delivery, with an optional cutoff time (for example 2pm the day before).
- **Delivery day picker.** New order shows the next four valid delivery dates as buttons. The first is pre-selected, the deadline is shown ("Order by Mon 30 Nov, 8pm"), and "Other date" allows any date with a gentle warning when the supplier does not usually deliver that day. A supplier without a schedule gets a plain date field and a "Set them" link.
- **Order messages** are drafted from the order for the user to copy.

## 9. Screen and wording rules

- **Simple words.** Short sentences, no jargon, an explanation only where a user could be confused.
- **Phone first.** Designed and tested at 390 px wide. Tap targets are at least 36 to 44 px high.
- **Same pattern everywhere.** A dropdown always ends with "+ Add new" or "+ Create new". Remove actions are text links. Edit is a button on the row.
- **Setup checklist on Home.** Four steps: count one shelf, upload an invoice, import or add the menu, make an order. It shows ticks and a "Next" hint and disappears when all are done. The app does not lock features behind it.
- **Always say what a number is against.** Amounts show their unit, and totals show both units (cartons and tins).
- **Warn on changes that affect history.** Cup size edits say they apply to future sales only.
- **Nothing saves until confirmed** on draft screens (menu, invoice, edit item).

## 10. Open questions and known gaps

- No "Did you mean?" for near-duplicate names, and no Merge items tool.
- Supplier-specific rules beyond delivery days (for example different cutoffs per item) are not built.
- Expected cost (carton price) is stored but not shown on the order.
- Invoice reading and AI product lookup are simulated in the prototype.
- Only items whose units can be converted are deducted on a sale. Others are skipped with a reason.
- An item has one pack size, so recipes in both g and ml for the same item cannot both convert.
- Voice counting, video recording and the ML model are described in the project's research and architecture docs and are not in this prototype's rules.
- UI rules and the alias spec now live in `docs/UI-RULES.md` and `docs/ITEM-ALIASES.md`. The rules above are not all copied into them yet.

# Part 2: PRD

## 11. Overview

**Voice Stock Count helps small cafes and restaurants keep an accurate stock list and order on time, without spreadsheets.** The owner counts shelves, uploads supplier invoices and enters the menu. The app links all three, deducts stock when drinks are sold, and suggests what to order from whom and for which delivery day.

**Problem.** Owners at shops like Kopi & Co run out of items or over-order because stock lives in their head, on invoices and in menu recipes that never connect. Typing every count is slow.

**Users.**

- **Owner (Adam):** sets up items, menu, suppliers and levels, places orders.
- **Staff:** counts stock and logs sales on a phone during a shift.

**Goals.**

- A new shop gets a usable stock list in one sitting, in any order of setup.
- Sales reduce the right ingredients automatically from the recipe.
- Ordering takes under a minute: pick a supplier, check the suggestions, send.
- Every number says what it is counted in and what it is subtracted from.

**Out of scope for this version.** Real invoice OCR and AI lookup (simulated), accounting export, multi-location, point-of-sale integration, supplier portals, forecasting beyond the 7-day cover rule.

## 12. Core user flow

1. **Count one shelf.** By voice or by typing. Items are created with a unit and quantity.
2. **Upload an invoice.** The supplier is saved, lines match existing items or create new ones, and the carton size is captured.
3. **Import or add the menu.** Recipes link to stock items. Unknown ingredients become "Not counted yet".
4. **Set levels and delivery days (optional).** Order levels per item, delivery days per supplier.
5. **Daily use.** Log sales (stock goes down), recount when needed (placeholders become real items).
6. **Make an order.** Choose a supplier, review ticked suggestions with their levels, pick a delivery day, create the order and copy the message.

Steps 1 to 3 can happen in any order. The app does not force an order and never blocks a feature.

## 13. Requirements

Each row is a requirement with the check that proves it works. "P0" must ship in the first release, "P1" follows.

| ID | Area | Requirement | Acceptance check | Priority |
| --- | --- | --- | --- | --- |
| R1 | Start | App starts with no data and no sample buttons. | A new account shows empty Stock, Menu, Orders and the 4-step checklist. | P0 |
| R2 | Stock | One list holds all items with aliases and a main name. | Counting "Cond milk" after invoicing "CNNMLK-10-T" and linking them shows one item. | P0 |
| R3 | Stock | Menu-only ingredients appear as "Not counted yet" and clear when counted, invoiced or saved with a quantity. | Add recipe with Milo, see placeholder, count 3 and the label disappears. | P0 |
| R4 | Units | Shared unit list with "+ Create new unit" in every unit dropdown. | A new unit created on an invoice is selectable on the menu. | P0 |
| R5 | Units | Optional pack size (g, kg, ml, L) for any item counted in a non-measure unit, asked at invoice, menu, add stock and edit item. | 2 ml of Carnation with 410 ml per tin deducts 0.005 tin. | P0 |
| R6 | Invoice | Sold-as and counts-as per line, with "how many in one box" for any container. | 1 box of 12 packs adds 12 packs and saves the box as usual purchase unit. | P0 |
| R7 | Menu | Recipes link to stock, support batch amount and shared sizes with "+ Add new". | A 250 ml cup from a 5 L recipe uses 5% of each ingredient. | P0 |
| R8 | Cup sizes | Add and edit sizes in ml, L or fl oz, with a future-only warning. | Changing 355 to 16 fl oz stores 473.2 ml and updates menu sizes. | P1 |
| R9 | Sales | Logging a sale deducts by recipe share and shows have and left per ingredient. | Items not counted are skipped with a reason. | P0 |
| R10 | Levels | Optional order level and order-up-to per item, in tins or cartons, with live total. | "2 cartons (= 20 tins)" shows as the user types. | P0 |
| R11 | Orders | Supplier-based order with ticked suggestions, Level column (red when below) and editable amounts in invoice units. | Item below level is ticked and its level is red. | P0 |
| R12 | Suppliers | Delivery days (weekdays, every N days, any), deadline and cutoff, next four dates in New order. | Mon Wed Fri supplier shows the next three valid dates and the order-by time. | P1 |
| R13 | Home | Setup checklist with a Next hint, hidden when complete. | Completing all four steps removes the card. | P1 |
| R14 | Data | Everything persists per account (Supabase) and survives reload. | Reload keeps stock, menu, suppliers and orders. | P0 |

## 14. Data model

The prototype keeps these records in memory. The real build stores them per account.

| Record | Key fields | Links to |
| --- | --- | --- |
| Stock item | name, aliases, quantity and unit, pack size (amount and g or ml), usually bought in (container and pieces), order level (below, up to, unit), not-counted flag, sold count | Invoice lines, recipe ingredients, order lines |
| Invoice | supplier, number, date, lines (sold as, counts as, pieces per container, price) | Supplier, stock items |
| Menu item | name, category, sizes (name and ml), batch amount, ingredients (name, amount, unit) | Stock items, cup sizes |
| Cup size | name, ml, display unit | Menu items |
| Supplier | name, delivery mode, days, every N, deadline days, cutoff time | Invoices, orders |
| Order | supplier, delivery date, lines (item, quantity, unit) | Supplier, stock items |
| History entry | time, what changed, who | Any record |

## 15. Calculations

**Sale deduction.** For one sale:

```latex
share = cupMl / batchMl \quad (\text{no size: } share = qty)
```

```latex
take = recipeAmount \times share \quad\Rightarrow\quad tins = take / packSize
```

Example: 250 ml cup, 5 L batch, 395 g of condensed milk in the batch recipe. share = 5%, take = 19.75 g, tins = 0.05.

**Order suggestion.**

1. Not counted yet: no suggestion.
2. Level set and stock below it: order up to "order up to" (or the level) minus stock.
3. No level but days-left known: stock ÷ days-left × 7 minus stock.
4. Convert to the usual purchase unit (cartons) using pieces per container, rounded up.

**Delivery day.** Earliest = today + deadline days, plus one day if past the cutoff time today. The first valid supplier day on or after that date is pre-selected, and the next three follow.

## 16. Success measures and risks

**Measures** (targets are proposals for you to confirm):

| Measure | Target |
| --- | --- |
| Time from sign-up to a usable stock list | under 30 minutes |
| Share of sales deducted without a skip | above 90% |
| Time to create an order | under 1 minute |
| Duplicate items per 100 items | under 2 |

**Risks.**

- **Duplicate items** from different names for one product. Mitigation: alias search now, "Did you mean?" and Merge next.
- **Wrong or missing pack size** makes deductions skip or be off. Mitigation: AI pre-fill from names, optional prompts at four places, clear skip reasons.
- **Mixed measures** (g in one recipe, ml in another). Mitigation: warning now, density support later.
- **AI reading errors** on invoices and voice counts. Mitigation: every AI value is labelled and editable before saving.

## 17. Phasing

| Phase | Scope |
| --- | --- |
| 1. Core (prototype done) | Empty start, shared stock list with aliases, units and pack sizes, invoices, menu recipes and sizes, sale deduction, order levels, orders by supplier, supplier delivery days |
| 2. Trust | "Did you mean?" and Merge items, real invoice reading, price shown on orders, supplier cutoffs per item |
| 3. Voice and AI | Voice and video stock counting, ML item recognition, per-item density for mixed measures |
| 4. Scale | Multiple users and roles, multi-location, point-of-sale sales import |
