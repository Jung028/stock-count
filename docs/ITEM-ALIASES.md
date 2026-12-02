# One item, many names (aliases)

Rule set by Adam (version 1 doc, last updated 2026-11-26): the same real item can have different names in stock counts, supplier invoices and menu recipes. They must link to ONE stock item, so we never count the same thing twice.

Table names below follow this repo (`stock_items`, `stock_item_aliases`, see `docs/CONTRACTS.md`). The version 1 doc called them `stock_item` and `stock_item_alias`.

## Example
"Condensed milk" (count), "COND MILK 395G CTN" (invoice) and "Condensed milk" (Teh Tarik recipe) are one stock item. Stock is counted once.

## Tables

| Table | Key columns | Job |
| --- | --- | --- |
| `stock_items` | `id`, `name`, `unit`, `carton_size` | The one true item. Stock on hand is the sum of its `movements`, never stored here. |
| `stock_item_aliases` | `id`, `stock_item_id` (FK to `stock_items`), `alias`, `alias_norm`, `source` (count / invoice / menu), `created_at` | Every other name for the item. |

- `alias_norm` = lower case, punctuation removed, spaces collapsed. It is unique per shop, so "Adam", "ADAM" and "adam" are one name and cannot point to two items.
- Menu ingredients (`recipe_line`), order items and invoice lines store `stock_item_id`, not a name. The name they showed is kept as the alias.
- Carton size is only read on invoice lines sold by the carton. Stock itself is always counted in the base unit (for example cans).

## Linking rule (no messy lists)
1. A name arrives from a count, invoice or menu. Compare its `alias_norm` with `stock_items.name` and `stock_item_aliases.alias_norm`.
2. Match found: link it automatically. Show "Matched" (same name) or "Linked" (other name).
3. No match: show "New item" and a **Link to existing item** button. Do not show a long drop-down.
4. The Link button opens a small panel: the 3 closest stock items, plus a search box for the rest, plus "it is a new item".
5. When the person picks an item, save the name as an alias. They never have to choose again for that name.
6. Stock never splits into two rows.

## In the prototype
- Stock page: tap an item to see and edit "Also called" names.
- Review count, Check invoice, Draft menu ingredients: unmatched names show a Link button.
- Matching ignores capital letters, extra spaces and punctuation.

## Known gap
No "Did you mean?" warning for near-duplicate names and no Merge items tool yet (see `docs/product/RULES-AND-DECISIONS-PRD.md`, section 10).
