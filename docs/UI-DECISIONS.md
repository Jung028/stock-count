# UI decisions: input patterns

Chosen by Adam on 2026-12-01 from `design/options/input-options.html`, using the Purpose-to-Options method (`docs/research/mobile-inventory-ui-research.md`). These are decided. Apply them to the prototype, canvas and UI rules.

## Look
| Choice | Pick |
|---|---|
| Button style | A · Black pills |
| Colour | Current |
| Text size | Standard |

## Fields
| Field | Pick | Pattern |
|---|---|---|
| Item on a line | B | Auto-match, tap to change (shows Sure / Check / Needs you) |
| Quantity counted | B | Stepper with typeable field |
| Unit on a line | B | Inherited label, tap to change |
| Cup size | B | Segmented choice |
| Delivery date for an order | B | Valid days as chips, other date on request |
| Many lines on one screen | C | Groups with progress, compact rows |
| Removing a line | C | Swipe plus visible ✕ (with Undo) |

## Still open
- UI rule 19 ("connected fields use a drop-down") conflicts with these picks. Not yet reworded; needs Adam's approval.
- Prototype, design canvas (`vsc.css`), UI rules 40 and NFR-01 are not yet updated to match.
