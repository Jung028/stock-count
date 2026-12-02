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
- Prototype v72 applies: stepper, unit label with Change, swipe plus ✕ with Undo (Review count), segmented cup size (Log a sale). Delivery chips already existed. Not yet applied: button style and colour changes, item auto-match row, grouped lines.
- v73 adds: item auto-match row (matched name + Change; doubtful lines keep the field), control outlines 3:1, faint text 4.5:1, 44 px tap areas on small controls.
- Design canvas (`vsc.css`), UI rules 19 and 40, NFR-01 not yet updated.
