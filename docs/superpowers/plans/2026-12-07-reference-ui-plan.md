# Plan: match the Voice Stock Prototype (design and interaction)

Spec: `docs/superpowers/specs/2026-12-07-reference-ui-design.md`. Branch: `feature/reference-ui`.

Done means: every interaction listed in `docs/PARITY.md` has a passing step in `tests/e2e/parity.test.ts`, which drives the real app in Chrome against the test database, and `bun run test`, lint, typecheck and build are green.

## Calls made (mine, open to correction)
- **Parity test** uses `playwright-core` with the machine's installed Google Chrome (no browser download). It starts its own dev server on port 5180 pointed at the test database, and skips with a message if Chrome is not installed.
- **Menu model** follows the prototype: a menu item has a category, an optional "recipe makes" amount (ml), sizes with ml, and one ingredient list. Each ingredient has its own measure (g, kg, ml, L, each, or the stock unit) and is converted to stock units when stock comes off. Existing per-size recipes keep working; `getRecipeForSize` scales the batch recipe when a size has no recipe of its own, so `logSale` does not change.
- **Dialogs**: count, invoice, sale, order, import and scan open over the current screen through a `?flow=` search value, so the phone's Back button closes them. `/count`, `/invoice` and `/log-sale` redirect to Home with that flow open.
- **Scan as you go** copies the prototype exactly, including its "Draft design, fake data" label, because the prototype itself has no real backend for it.
- **Catering lids** follows the prototype's own packing model (packing items; unit, per-headcount, band and option rules per order type), ported as `src/features/catering/domain/packing.ts`, because the older `forecastLids` model has no lids-as-items, headcount or option rules. Orders, stock and edited rules are saved. *(Changed during build.)*

## Steps (test first in each)
1. **Harness**: `tests/e2e/harness.ts` (server, Chrome, seed) + first parity step (tabs and badges). Run: `bun run test`.
2. **Data**: migration `20261208000000_reference_ui.sql` (stock photo; supplier delivery schedule; menu category, yield, size ml, line measure; cup sizes; settings; orders; invoice header fields, line price, file; draft status `deleted`; catering orders and stock). Integration tests in `tests/integration/reference-ui-writes.test.ts`.
3. **Pure rules** with unit tests: `toStockUnits`, `nextDeliveryDates`, `suggestOrderQty`, `parseMenuText`, `orderMessage` (local date), `invoiceTotal`.
4. **Flows as dialogs**: count (method choice, audio, video, type it in, review: stepper, remove + undo, unit, link, add as new, skip, add row, photo), invoice (pick, reading, check, confirm, view), sale (cups or batch, size, stepper, preview).
5. **Menu**: stats, category tabs and add category, select mode, search, table, item dialog, add/edit recipe dialog, import (paste, say, photo).
6. **Orders**: your suppliers, new order dialog (supplier chips, delivery days, picker with suggestions and steppers, keep-at-least, other items), saved orders with copy and mark ordered.
7. **Stock and More**: add item, photo, other names (add, remove, make main), invoices (view, delete with or without taking stock out), suppliers delivery days, cup sizes, settings, clear all data, catering lids, scan.
8. **Records, gate, browser check, push, PR.**
