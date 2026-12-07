# Parity with the Voice Stock Prototype

The end goal is that the app looks and behaves like the "Voice Stock Prototype" artifact
(https://claude.ai/artifact/YD6EmaDd5oyK4X1vugswpU). Each line below is one interaction a person does in
the prototype. `tests/e2e/parity.test.ts` has one step per line, in the same order, with the same ID. It
drives the real app in Chrome against its own database and checks the app answers the way the prototype does.

| ID | Where | What the person does | What they see (same as the prototype) |
|----|-------|----------------------|----------------------------------------|
| P-01 | Sidebar | Looks at the tabs, taps Stock | Home, Stock, Menu, Orders, More with badges; Stock opens |
| P-02 | Home | Taps Start counting, picks Audio, says "kopi powder, sixteen packs", reviews, confirms | Heard line marked Sure; Review count; toast "Stock updated"; Stock shows 16 pack |
| P-03 | Stock | Taps Add item, types a new item and amount, confirms | Add stock dialog; the new item is on the Stock list |
| P-04 | Stock | Edits an item: adds another name, saves | "Also called" shows the new name |
| P-05 | Home | Taps Add invoice, loads the test invoice, confirms | Check invoice with Asia Pantry; toast "Invoice saved"; Invoices list shows it |
| P-06 | More › Invoices | Deletes the invoice, keeping or taking out stock | "Delete this invoice?" with both choices; toast "Invoice deleted" |
| P-07 | Menu | Import menu, loads the test menu, adds it | Draft menu; toast; Kopi is on the Menu |
| P-08 | Menu | Opens Kopi | Dialog with Sold last week, Sizes, Ingredients, Edit recipe |
| P-09 | Menu | Log sale for Kopi | toast "Logged 1 × Kopi · …" |
| P-10 | Orders | Order from a supplier, picks an item, creates the order | toast "Order created"; message "Hi …, order for …" |
| P-11 | Orders | Copy, then Mark ordered | toasts "Message copied", "Marked as ordered"; card shows Ordered |
| P-12 | More › Suppliers | Set days for a supplier | Delivery days dialog; toast "Delivery days saved"; days shown |
| P-13 | More › Cup sizes | Add size Large 400 ml | toast "Size saved. Future sales use it."; Large listed |
| P-14 | More › Settings | Changes the business name, saves | toast "Saved"; Home shows the name |
| P-15 | More › Catering | Adds an order by hand (Nasi Lemak × 5), saves | toast "Order saved"; listed under Upcoming orders with 5 items; a dish not on the menu is under Needs setting up. Replaces the prototype Catering lids screen (see specs/2026-12-07-catering-pdf-design.md) |
| P-16 | Home | Scan as you go: record, stop, fix flags, confirm | Questions and counts appear; "Saved in one step." |
| P-17 | Phone | Opens the app on a phone-sized screen | Bottom tab bar instead of the sidebar |
| P-18 | More › Settings | Clear all data | toast "All data cleared"; Stock is empty |

## Known differences

- Reading a photo or PDF (invoice, menu, catering order) needs the AI key or a PDF reader. Without them the
  app says so and offers the test data or typing, as the prototype does when it cannot read a file.
- Scan as you go is the prototype's draft design with fake data, ported as it is: nothing is saved.
