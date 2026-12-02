# UI rules

Set by Adam. Every screen must follow them. Rules 1 to 36 come from the version 1 project (`UI-DESIGN-RULES.md`, last updated 2026-11-27). Rules 37 to 43 are the design system rules (2026-11-29). Rules 44 to 47 were added on 2026-12-01 while changing the prototype. Visual reference: `design/canvas/`. Behaviour reference: `prototype/index.html`. Naming and linking: `docs/ITEM-ALIASES.md`. Never renumber a rule.

## Look
1. Colours: white, black, light blue. Always light mode. Never dark, even if the phone is in dark mode.
2. Fonts: Bricolage Grotesque for titles, Figtree for the rest.
3. Status colours: green = Sure, amber = Check, red = Needs you. Status always has a word, never colour alone.

## Pages and flows
4. Every screen has a page so it can be viewed: Home, Stock, Menu, Orders, More and all its sub-pages, Sign in.
5. Start counting offers three ways: audio, video, or type it in.
6. After counting, a Review screen lists every line.
7. Upload invoice has 3 steps: pick the file, AI reads it, check and confirm.
8. Tapping the invoice image or PDF opens it full size. An X goes back.

## Save and undo
9. Nothing is saved until the person presses the confirm button (Confirm invoice, Confirm count, draft menu confirm, import, Save item, Save recipe). Cancel or X throws every change away, including new units, new categories and new links.
10. Every change inside a flow can be undone (for example "Undo link").

## Photos
11. A photo taken from the video is assigned to the item.
12. The person can always retake or add a photo. This works in Review and from the Stock page.

## Units and carton size
13. Every unit is a dropdown with prefilled choices (pack, sleeve, bottle, can, g, ml and more) and "Create new unit". Users define their own.
14. Carton size ("how many in one carton") is asked only on invoice lines sold by the carton. Never on the Stock page.
15. AI should look the item up online and fill the unit and carton size. The person can always confirm or change it.

## Categories
16. No preset category list, because every shop is different.
17. Add a category with a "+" button.
18. Only auto-add categories when the imported menu clearly defines them.

## Connected fields get a drop-down
19. Any field that connects to another table gets a drop-down: item names, supplier, unit, category. Dates get a calendar. The person can still type a new value.
20. The item-name drop-down opens a small panel: the 3 closest items first, plus a search box for the rest. It is never one long messy list.
21. A name that does not match any item shows a "Link to existing item" button. Link once, and that name connects by itself from then on. Capital letters, spaces and punctuation do not matter. (See `docs/ITEM-ALIASES.md`.)
22. One real item can have many names (count, invoice, menu). They all link to one stock item, so it is counted once. The person can pick which name is the main one and can hide the other names on the Stock list.

## Editing rules (apply to every count, invoice, draft and order)
23. Every name is editable, because the AI can be wrong.
24. Every unit is editable.
25. Add a row by hand everywhere, even for just one item.
26. Remove a row everywhere.
27. Every stock item has an Edit button (name, amount in stock, unit, photo, other names). Every menu item has Edit recipe.

## Invoices and stock
28. Confirming an invoice adds its amounts to stock.
29. Deleting an invoice asks what to do with its stock: take the amounts back out (default), or keep stock as it is. An item created only by that invoice is removed when its amount returns to 0.

## Numbers
30. Days of stock left show as whole days, rounded down. Under 1 day shows "Today" in red. No usage data shows "—". The stored number keeps its decimals, so sorting and warnings stay accurate.

## Layout
31. One line-row pattern for audio, video, invoice, menu and orders: name on top (full width), hint under it, then amount + unit + status on one line, then extra detail, then Remove at the bottom right.
32. On a phone, names must always be fully visible. Nothing is squeezed or runs off the screen. List rows (Stock, Invoices) use two lines: name and key number on top, status and action below.
33. Long lists use expandable rows (link-style, one line when closed). Allow Expand all and Collapse all, and a filter for rows that need attention.

## Working style
34. Use simple words. Be short and practical.
35. Show changes in the interactive prototype so it matches the current design.
36. Do not overwrite the user's own edits on the design canvas.

## Design system
37. One master style file defines every colour, font, size and component (button, chip, pill, field, card, list row, dialog). Screens only use these. Change a component once and every screen that uses it changes.
38. No raw colour codes or sizes typed into a screen. Colours, fonts, radii, spacing and sizes are named values. Layout tweaks use shared utility classes. Inline styles are only for values that depend on data.
39. Type scale (Figtree, with Bricolage Grotesque for page titles and big numbers): 11 micro, 12 caption, 13 small, 14 button and label, 15 body, 16 title, 18 section, 26 dialog title, 32 big number, 36 page title. Weights: 500 body, 600 medium, 700 bold, 800 display.
40. One size per control: buttons 36 / 44 / 56 high, fields 44 high. Button text is 14 bold (16 on the large button). Icons inside buttons are 18 (20 on the large button).
41. Selectable options (days, delivery mode, sale mode, supplier) use one Chip component. Setup steps use one Step button: same height, two lines (step, then Done / Next / hint).
42. The design canvas has a Design system section: Palette, Type scale and Components. It is built from the same master file as the prototype, so they never drift apart.
43. Every new project, design or update follows rules 37 to 42: check for an existing master first, build or extend it, then build screens from it. Before finishing, search for leftover hand-set styles and compare every screen before and after.

## Added 2026-12-01
44. Every invoice line uses the same editable layout, including lines the AI read well. Name on top, then quantity, unit and price on one aligned row, then the line total. Buttons in a row line up and share one height.
45. Opening a drop-down, or any re-draw, must not move the page. Keep the scroll position and the focused field.
46. Copying an order message copies the full text: the supplier greeting, every item with its amount, the delivery date, and a thank you. Never an empty or partial message.
47. Once an order is marked ordered, its items show "on order" and are not counted as running low until the delivery is added.
