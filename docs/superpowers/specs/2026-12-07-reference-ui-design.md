# End-goal UI: follow the Voice Stock Prototype

**Decided by the user, 2026-12-07:** "make the end goal to follow this design and interaction" — the Claude.ai artifact *Voice Stock Prototype* (https://claude.ai/artifact/YD6EmaDd5oyK4X1vugswpU). It was itself built from `docs/UI-STRUCTURE.md`, so this doc does not replace that standard; it fixes which screens, dialogs and interactions the app must end up with.

## Rules

1. **Design and interaction both.** Same screens, same order of elements, same words, same dialogs-over-the-page for tasks (count, invoice, sale, order, edit item, recipe), same toasts after an action.
2. **Real data wherever the backend has it.** Never show the artifact's sample numbers as if they were real.
3. **Honest where the backend doesn't exist yet.** The control may exist (the user accepted "it's okay that the buttons don't work yet"), but pressing it says so in a toast ("Not built yet: …"), the same pattern the artifact itself uses. No silent dead buttons.
4. **No business-logic change without its own test.** New reads/writes get an integration test, as everywhere else.

## Gap list (artifact vs app on 2026-12-07)

| Area | Artifact has | App has |
|---|---|---|
| Shell | toasts, dialogs, chips, segmented tabs, steppers, search, stat cards | nav shell only |
| Home | "Today", Start counting, Scan as you go, Setup · N of 4 checklist, tappable Running-low rows, Next delivery, Log a sale / Add invoice | all but Scan, Setup, tappable rows |
| Stock | header actions (Upload invoice, Add item, Count a shelf), search, every item with photo, "also called", status, days-left number, edit button; Edit item dialog (name, qty, unit, one-pack size, bought in, order levels, other names, photo) | low items only |
| Menu | Import / Add item / Log sale, stat cards, category tabs + add category, Select mode, search, drinks table, item dialog, import dialog (photo / say / paste → draft), recipe editor with sizes | inline recipe editor |
| Orders | New order dialog (supplier chips, delivery-day chips, item picker with steppers and suggestions), Your suppliers cards, order messages | order messages |
| More | Reports, Invoices, Count history, Suppliers (delivery-days dialog), Catering lids, Cup sizes (size dialog), People and roles, Audit trail, Settings, Sign in | inert list |
| Flows | Count dialog (Audio / Video / Type it in → live lines → Review with progress, steppers, link, photo, undo); Upload invoice dialog (drop / photo / manual → reading → check); Log a sale dialog (cups / batch, size, stepper, live preview) | separate routes `/count`, `/invoice`, `/log-sale` |

## Phases

- **A (now):** shared UI kit; Home; Stock (full list, search, Edit item dialog saving name and order levels); More and all nine sub-screens from real data where it exists; Sign in screen.
- **B:** Menu (stats, table, item dialog, add/import dialogs over today's recipe logic); Orders (New order dialog, Your suppliers).
- **C:** Count, invoice and sale as dialogs, reusing today's tested use cases unchanged.
- **D:** backend for what A–C can only show honestly today: photos, other names editing, categories, supplier delivery days, cup sizes, invoices list, people, settings, catering, scan-as-you-go.
