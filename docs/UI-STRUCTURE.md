# UI structure: the standard every screen follows

> **2026-12-06:** a proposed agentic capture pipeline raised a chat-style, single-thread phone UI. **Q-08 is answered:** it supplements this standard's screen map (section 5), reached as a new "Capture" area, rather than replacing it. First design pass: `design/ui-v2/Capture.dc.html`, `CaptureVoice.dc.html`, `Connectors.dc.html`. It reuses this file's parts (chip, card-as-line, alert panel) rather than inventing new ones, but has not yet been checked line-by-line against the section 6 checklist.

One page layout, one set of parts, one set of patterns. A new screen is built by picking parts from this file. If a screen needs something that is not here, add it here first, then use it.

Sources: `docs/research/mobile-inventory-ui-research.md` (why), `docs/UI-DECISIONS.md` (Adam's picks), and the working UI canvas app, `design/canvas/` board 8 (what it looks like). Rule IDs are `US-nn`. Never renumber. Change a rule in the same branch as the screen that needs it.

Related: `docs/UI-RULES.md` says how screens behave (older, being merged into this). `docs/DATA-RULES.md` says what the data must be.

## 1. Page anatomy

Every screen is one column, 390 px wide on a phone, in this order from top to bottom.

| Part | What it holds | Rule |
|---|---|---|
| Eyebrow | Where you are, in small capitals (area, place or time) | US-01 |
| Title | One plain phrase, 30 to 32 px, bold | US-02 |
| Subtitle | One sentence that says what happens next | US-03 |
| Close or Back | Round 44 px button, top right. ✕ leaves a flow and drops changes. ← goes up one level. | US-04 |
| Body | Cards and lines, 16 px apart. Scrolls. | US-05 |
| Main action | One black pill, 56 px, last in the body or fixed at the bottom of a flow | US-06 |
| Tab bar | Home, Stock, Menu, Orders, More. Hidden inside a flow (count, review, item, add menu, sale, order). | US-07 |

- US-01 to US-03: eyebrow, title and subtitle together say where you are and what to do. Never a title alone on a flow screen.
- US-05: page padding is 24 px top and 20 px sides. The body scrolls, the tab bar never does.
- US-06: only one main action per screen. Other actions are outlined pills (44 px) or links.
- US-07: a flow has no tab bar, so the only ways out are the main action and ✕ or ←.

## 2. Tokens

### Colour (contrast measured on white)
| Token | Value | Use | Contrast |
|---|---|---|---|
| Ink | `#0A0A0A` | Text, main action, selected chip | 19.8:1 |
| Muted | `#5B6470` | Hints, labels, heard text | 6:1 |
| Link | `#2150B8` | Links, eyebrow | 7.2:1 |
| Edge | `#6B7B88` | Outline of every control | 4.4:1 |
| Line | `#E2E6EA` | Dividers, empty bar | decor |
| Soft | `#F4F6F8` | Quiet panels | decor |
| Ok | `#067647` on `#E6F4EC` | Sure, OK, Ordered | 5.0:1 |
| Warn | `#B54708` on `#FEF0C7` | Check, New item, Low | 4.8:1 |
| Bad | `#B42318` on `#FDE8E6` | Out, Needs you, Remove | 5.6:1 |
| Focus | `#2150B8`, 3 px ring, 2 px gap | Keyboard focus on every control | 7.2:1 |

- US-08: colour never carries meaning alone. Every status has a word (Sure, Check, New item, Low, Out, OK).
- US-09: text is at least 4.5:1, control outlines at least 3:1 (WCAG 2.2).
- US-10: the app is always light. No dark mode.

### Type
Font: Inter (system font as fallback).

| Name | Size / weight | Use |
|---|---|---|
| Title | 30 to 32 / 800 | Page title |
| Body | 17 / 500 | Everything else |
| Name | 17 / 700 | Item and line names |
| Sub | 15 / 500, muted | Subtitle, helper text |
| Hint | 14 / 500, muted | Heard text, reasons |
| Label | 14 / 700, muted | Field labels |
| Eyebrow, Pill | 12 / 700, capitals | Place, status |

- US-11: nothing below 12 px, and only the eyebrow and pills are that small.

### Size, space and shape
| Thing | Value |
|---|---|
| Tap target (any control) | 44 px high at least, with 8 px between neighbours |
| Main action | 56 px |
| Text field | 48 px |
| Gap in a column | 16 px between blocks, 10 px inside a card, 8 px between chips |
| Card and panel radius | 16 px |
| Field radius | 12 px |
| Buttons, chips, pills | fully round |

- US-12: if a control looks smaller than 44 px, its tap area is still 44 px.

## 3. Parts

| Part | Look | Use it for |
|---|---|---|
| Main action | Black pill, white text, 56 px, full width | The one thing this screen is for |
| Outlined action | White pill, edge outline, 44 px | Second actions |
| Link | Blue bold text, 44 px high | Change, Undo, Edit days |
| Chip | Outlined pill, 44 px. Selected = black fill. | Choosing one or a few of 2 to 6 options |
| Segmented control | One row of equal parts in a round outline. Selected = black. | Choosing exactly one of 2 to 4 (location, cup size, single or batch) |
| Stepper | − button, typeable number box (64 px), + button, unit label | Any quantity |
| Text field | 48 px, edge outline, label above | Typed text. Search fields say what they search. |
| Card | White, edge outline, 16 px radius | One group of related lines |
| Quiet panel | Soft grey, no outline | Hints, previews, "counted in" choices |
| Alert panel | 2 px warn outline | A line that needs a decision (Check, New item) |
| Status pill | Word in a tinted pill | Sure, Check, New item, Low, At level, OK, Out, Ordered |
| Progress bar | 8 px, black fill on grey | Counted so far, ready lines |
| Remove | Round ✕ button, 44 px | Remove a line (next to the status pill) |
| Undo bar | Quiet panel with "Name removed" and Undo | Right after a remove |
| Toast | Black bar above the tab bar, 2 seconds | Confirms a save, copy or mark |
| Tab | Icon above word, 52 px high | Main areas |

- US-13: pick the cheapest honest input first (the ladder): fill it in for them, then capture (voice, camera, scan), then chips or segments (2 to 5 options), then type-ahead search, then a typed number, then a stepper, then a date picker, and a drop-down last. A drop-down is for long lists only.
- US-14: gestures are shortcuts. Swiping a line left removes it, but ✕ must always be there too.

## 4. Patterns

### 4.1 The line (used in count, invoice, order and menu)
Same shape everywhere.

1. Top row: name (bold) with the heard or reason text under it, status pill, ✕.
2. Amount row: stepper, then the unit label, then **Change**.
3. Optional panel under it: "Counted in" chips, candidate chips, last count.

- US-15: the amount, its unit and its status are always on the same line group, so a person can read one line top to bottom.
- US-16: the unit is shown as a label with **Change** (it is inherited from the item). Tapping Change opens chips, not a drop-down.
- US-17: the quantity box accepts typing as well as the stepper. A stepper moves by 1, or by 0.5 below 1.

### 4.2 Matching a name (see DR-07 to DR-12)
- Sure: name shown, Sure pill, nothing to do.
- Linked: name shown, Linked pill, the other name is saved.
- Check: alert panel "Which one did you mean?" with the 3 closest items as chips, **Search all items**, and **New item**.
- New item: quiet text "Not in your stock list" with **Add as new item** and **Link to item**.

- US-18: close matches are never auto-picked. A person taps one.
- US-19: a line the person has not fixed stays on screen after Confirm. Confirm only applies lines that are ready.

### 4.3 Draft, review, confirm
Everything that changes stock goes through three steps: **draft** (voice, typing, invoice photo, menu), **review** (the line list), **confirm** (one black button).

- US-20: nothing changes until Confirm. ✕ or Back throws away the draft, including new units and links.
- US-21: the Confirm button says what it will do: "Confirm 3 lines (1 still to check)". It is off, with words, when nothing is ready.
- US-22: the top of Review shows progress ("3 of 5 ready") with a bar.

### 4.4 Grouped lists (Stock)
- US-23: a long list is grouped (Fridge, Dry store, Freezer). Each group header shows its name, "2 of 4 counted" and a small progress bar, and opens to its rows.
- US-24: a row is one line: name, amount with unit, status pill. Tap opens the item.
- US-25: searching opens every group that has a match and hides the rest.

### 4.5 Removing
- US-26: ✕ removes at once and shows an Undo bar. No "Are you sure?" pop-up. Swipe left is the shortcut.

### 4.6 Choosing a day or an option
- US-27: delivery days are chips of the next valid days, then **Other date**. The order-by time is shown under them in words.
- US-28: single or batch, location and cup size use the segmented control.

### 4.7 Empty, low and error states
- Empty: a quiet panel with a bold sentence and one hint on what to do ("No orders yet. Tap New order to write one.").
- Low: Low (amber) or Out (red) pill with the amount, never colour alone.
- Error or missing: say why in words, next to the line, and say how to fix it ("no pack size, not taken off").

- US-29: no screen is ever blank. Every list has an empty state.
- US-30: simple words, short sentences. Say what a number is against ("have 6, left 5.95").

## 5. Screen map
Every screen below uses sections 1 to 4 and no other parts.

| Area | Screens |
|---|---|
| Home | Today (start counting, running low, next order, log a sale, add invoice) |
| Count | Where are you, Review count |
| Stock | Stock grouped, Item |
| Menu | Menu, Add menu item, Log a sale |
| Orders | Messages, New order |
| More | History, Reports, Suppliers, Add an invoice, Connectors (proposed) |
| Capture (proposed, 2026-12-06, supplements the above) | Thread (video/photo/voice, inline draft cards, quick-reply chips), Live call |

## 6. Checklist before a screen is done
1. Has eyebrow, title, subtitle, and ✕ or ← if it is a flow.
2. Exactly one main action.
3. Every control is 44 px or more, every status has a word.
4. Quantities use the stepper with a typeable box.
5. Nothing saves before Confirm, and Remove has Undo.
6. Empty state written.
7. Only parts from section 3.
