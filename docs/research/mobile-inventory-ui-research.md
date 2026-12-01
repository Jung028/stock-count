# Mobile Inventory UI Research

2026-12-01

## Core objective: start from the goal, then choose how the person enters it

**Design rule for every screen:** start with what the system must know at the end (which item, how much, which date). Work back to the cheapest, safest way to get it. Only then choose the control. A dropdown, a text field or a button is never the starting point.

Most of the best answers are not controls at all. They are things the system already knows, or can capture. The research below supports this in pieces: prefill what you already know ([Zuko](https://www.zuko.io/blog/how-to-use-defaults-to-optimize-your-form-ux)), let people type short known values instead of picking from a menu ([NN/g](https://www.nngroup.com/articles/drop-down-menus/)), and use autocomplete when people know what they want ([UK Home Office](https://design.homeoffice.gov.uk/design-system/patterns/help-users-to/long-lists)). The order of steps below is my synthesis of these, not a published standard.

### Six questions to ask for each piece of information

1. **Goal.** What exact fact must the system hold when this step ends?
2. **Already known?** Can it be worked out from the item, last count, supplier, invoice photo or what was said? If yes, show it and ask only for a check.
3. **Capturable?** Can voice, camera or scan supply it? If yes, capture and then confirm.
4. **Kind of answer?** Name from a known set, amount, date, time, yes/no, free words, picture.
5. **How many possible answers, and does the person already know theirs?** Few options: show them all. Many options and the person knows the name: type-ahead search. Many options and they are unsure: narrow by a question first.
6. **Cost of a mistake, and how often?** A wrong stock number is costly (NFR-10), so it is always shown for confirmation. A rarely edited setting can take an extra tap.

### The ladder: try the top rung first

| Rung | Method | Use when | Evidence | Typical example here |
| --- | --- | --- | --- | --- |
| 1 | Derive: no input at all | The answer follows from other data | Zuko: prefill what you know | Unit and supplier of a known stock item |
| 2 | Prefill and confirm | A likely answer exists (last value, AI read) | Zuko: make defaults easy to change | Last count, invoice date read from the photo |
| 3 | Capture: voice, camera, scan | Many items at once, hands busy | Project design (FR-01, FR-07) | Counting by voice, invoice photo |
| 4 | Show all options as chips or segments | About 2–5 options, equal importance | Smashing: show options, not a dropdown | Cup size, sale mode, delivery days |
| 5 | Search while typing | Many options and the person knows the name | Home Office; Baymard: show 4–8 suggestions on mobile | Item name |
| 6 | Typed number with keypad | Exact amounts | NN/g: steppers fail when jumps are large | Quantity, price, carton size |
| 7 | Stepper − / + | Small nudges from a default | NN/g input steppers | Sale quantity, order quantity |
| 8 | Date or time picker | A date not predictable from rules | NN/g date input: pickers for dates within about a year; allow typing | Invoice date, "other date" for an order |
| 9 | Dropdown | Rare, long, non-typeable lists only | NN/g: poor for short typeable entries and long lists | Almost nothing in this app |

### Every field in the app, worked back from its goal

Fields are taken from the design canvas and the UI rules in the repo (Stock, Edit item, Log sale, Edit recipe, New order, Supplier days, Check invoice). "Now" is how the prototype handles it today.

| Field | Goal: system must know | What it can already know | Core solution | How the person interacts | Now |
| --- | --- | --- | --- | --- | --- |
| Item on a count, invoice or order line | Which single stock item | Alias match from the spoken or printed name (FR-03) | Automatic match, with a status: Sure, Check or Needs you | The matched name is shown as the value. Tap only if Check or wrong: a panel with the 3 closest names, then type-ahead search. Never a long list | Drop-down (rule 19) |
| Quantity counted | The number on hand | The spoken number; last count | Capture by voice, then confirm | Typed number with − / +, and a "same as last" chip | Number field |
| Unit on a line | What the number counts | The item's stored unit (rules 13–14) | Inherit it; show as a plain label | Tap the label to change; chips for the 5–6 common units, "More", "Create new unit" | Select on every line |
| Carton size | Units in one carton | Stored per item; AI look-up (rule 15) | Prefill and confirm; ask only on carton lines | Typed number | Number field |
| Supplier on an invoice | Who sent it | The invoice header; the item's supplier (FR-12) | Read from the photo | Chips if up to about 6 suppliers; type-ahead beyond that | Select |
| Delivery date for an order | A valid delivery day | Supplier delivery days and lead days (FR-12) | Compute the next valid dates | Date chips ("Wed 2 Dec"), plus "Other date" for a calendar. NN/g: list the dates when there are up to about 10 | Chips and calendar (keep) |
| Supplier delivery days | Which weekdays | Common patterns | Presets | Seven day chips that toggle, plus presets (Weekdays, Mon Wed Fri) | Chips and presets (keep) |
| Cutoff time | A time of day | Often the same each week | Prefill with the last value | Native time input | Time input (keep) |
| Invoice date | The delivery date | The invoice photo; otherwise today | Read from the photo and confirm | Native date input, with a "Today" chip; typing allowed | Date input (keep) |
| Invoice number | A reference | The invoice photo | Read from the photo | Typed text only when missing; optional | Text field |
| Order quantity | How much to buy | Target level minus on hand (FR-13) | Suggested amount, prefilled | − / + for nudges; type for exact | Number field |
| Drink sold | Which menu item | Best sellers and recent sales | Short row of the most-sold drinks | Tap a tile; search for the rest | Search and list (keep), plus a select for size |
| Cup size | Which size | Usually the same few | Show all sizes | Segmented choice (2–4 options) | Select |
| Sale quantity | How many | Almost always 1 | Default to 1 | − / + stepper | Stepper (keep) |
| Recipe amount | Amount per drink and size | Another size of the same drink | Copy from another size, then adjust | Typed number; the unit shown as a suffix inherited from the item | Number plus unit select |
| Category | Which group | Existing categories only (rule 16) | Chips of existing categories | Tap a chip; "+ New" adds one | Select |
| "Bought in" and "counted in" units | How it is bought versus counted | Often the same | Ask once: "Same as counted?" | A yes/no chip first; unit chips only if no | Two selects |
| Remove a line | Delete one line | – | Visible Remove, with Undo | Swipe as a shortcut only (NN/g: swipe has no visible cue) | Remove button |
| Confirm count or invoice | Commit to the ledger | – | One primary button | Disabled with reasons until `lineProblems()` is empty | Button |

### What this changes

- **Rule 19 ("any connected field gets a drop-down")** conflicts with this objective. Suggested rewording: *a connected field starts from a match or default; a picker opens only when the match is unsure or the person taps to change it.* I have not edited the repo; say if you want that change.
- Units, supplier, cup size and category stop being dropdowns on every line. Each becomes a label, chips or a segment.
- Only the item-name panel and the date calendar remain as pop-ups, because their option sets are large.
- The result is fewer controls per line, which is what makes a dense screen fit on a phone.

## Summary

Design each field from its goal, not from a control. First ask whether the app can know the answer, or capture it by voice or camera. Show a typed value, a stepper, chips or a search only for what is left. For Voice Stock Count this means: the item name, unit, supplier and carton size are matched or inherited and confirmed; counts are spoken then corrected with a number field with − / +; choices of 2–5 become chips; dropdowns almost disappear.

For a dense phone screen, show one line per item and expand it on tap. Keep every tap area about 44 px even when buttons look small and light. Never make a swipe or drag the only way to do something.

## Dense data on a small screen

Show one line of essentials per item, hide the rest behind a tap, and keep headers and the item name in view. NN/g's mobile-table research says column width, not column count, decides what fits, and that rotating the phone is a last resort ([NN/g](https://www.nngroup.com/articles/mobile-tables/)).

| Pattern | How it works | Strength | Weakness | Fit for stock lists |
| --- | --- | --- | --- | --- |
| Compact row list | One line per item: name, number, status | Most items per screen | Little room for detail | **Default** |
| Accordion groups | Group by shelf or supplier; expand one | Overview first, detail on demand (NN/g) | Extra taps to open | **Good for areas** |
| Sticky first column and header | Item name and headings stay while the rest scrolls sideways | Keeps meaning while comparing | Sideways scroll must be obvious (arrows or a cut-off column) | Use only for a wide report |
| Expand-in-place row | Tap a row to reveal edit fields beneath it | No screen change, context stays | Rows move on screen | **Good for editing a line** |
| Bottom sheet | A panel slides up for one item's fields | Background stays visible | Keep it short, add a visible Close, never stack sheets ([NN/g](https://www.nngroup.com/articles/bottom-sheet/)) | Good for add or edit one item |
| Filter or choose columns | User picks what to see | Cuts clutter | Setup step | Search plus a few filters |
| Landscape table | Rotate for more columns | More columns | Fewer rows; forces how the phone is held | Avoid |

**Applying it to this app:**

- Each stock row shows name, on-hand number with unit, and one status mark. Everything else (supplier, carton size, aliases) sits in the expanded row.
- Group rows by storage area in accordions with a progress count.
- Keep a sticky search and "Review" bar at the top and bottom so they never scroll away.
- Touch targets: [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) requires at least 24 × 24 CSS px (AA) and recommends 44 × 44 (AAA); Google says 48 dp with 8 dp spacing ([Android accessibility help](https://support.google.com/accessibility/android/answer/7101858)). Small-looking buttons are fine if the tappable area stays about 44 px, which the Button Options page already does with its tap-area option.

## Quantity entry: +/- steppers, keypad or typing

Use a text field with a − and a + button on each side. It handles small taps and exact typing in one control. NN/g says a plain stepper suits small changes from a common default, and fails when big jumps are common or space is tight ([NN/g](https://www.nngroup.com/articles/input-steppers/)).

Stock counts are mixed: "3 cartons" is a tap or two, but "48 cans" is not. So a stepper alone is the wrong choice here.

| Method | Best for | Weak at | Verdict for stock counts |
| --- | --- | --- | --- |
| Stepper only (− 3 +) | Small changes near a default | Big jumps, exact values | Too slow for 48 cans |
| Text field only | Exact numbers | Typos; tap-and-type for a +1 | Good for large counts |
| Stepper with typeable field | Both small and large | Needs about 150 px width | **Best default** |
| Dropdown | Short fixed lists | Long lists are hard to hit | Avoid for quantity |
| Custom keypad sheet | One-handed fast entry of many numbers | Extra build work | Good later, for count-by-voice review |

**Rules that apply to the stepper:**

- Put the buttons apart, horizontally, with − and + labels. NN/g warns against left/right arrows.
- Show the unit and the limit. Grey out − at zero.
- Select the whole value when the field is tapped. Baymard found that an unselected default turns a typed 2 into 21 ([Baymard](https://baymard.com/blog/auto-update-users-quantity-changes)).
- Apply the change straight away. Baymard found plus/minus buttons beat "Update" links. For typed numbers, wait 200–300 ms so a two-digit entry is not cut off.
- Let 0 or − at 1 remove or flag the line, with Undo.
- Add long-press to repeat for faster change.
- Use `inputmode="decimal"` or `"numeric"` so the number keypad opens, not the full keyboard.

## Beyond buttons: other ways to fill many items fast

Sliders, swipes and drags each work for one narrow job. None should be the only way to enter a number. The faster wins for a long count are fewer taps per item: scan, speak, pre-fill and step through items one after another.

| Method | Works for | Fails at | Evidence | Use in stock count? |
| --- | --- | --- | --- | --- |
| Slider | A rough value in a narrow, fixed range | Exact numbers; thumb hides the label; nudged off target when you lift | [NN/g](https://nngroup.com/articles/gui-slider-controls/) | Rarely. Maybe for a fill level, such as how full a milk jug is (empty to full) |
| Swipe a row | Remove or flag a line quickly | No visible cue; clashes with back-swipe; accidental delete | [NN/g](https://www.nngroup.com/articles/contextual-swipe/) | Yes, but only as a shortcut for Delete, with Undo and a visible button too |
| Drag to reorder or move | Sorting; moving items between lists | Imprecise, tiring, not discoverable; needs a non-drag option by law in WCAG 2.2 | [NN/g](https://www.nngroup.com/articles/drag-drop/), [WCAG 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements) | Only to reorder the count list; add a Move menu as well |
| Barcode or label scan | Known items with printed codes | Items without codes; loose and bulk goods | [Scandit](https://www.scandit.com/blog/power-up-dc-ops-stock-counts) (a vendor; its "up to 7x faster data entry" is not a stock-count benchmark) | Good for packaged goods later |
| Voice | Hands busy, many items in one go | Noise; mis-heard names | This project's core design | Main route, with a review screen |
| Typed field with number keypad | Exact large numbers | Slow for a +1 | [Smashing](https://www.smashingmagazine.com/2018/08/best-practices-for-mobile-form-design/): use the right input type | Yes, paired with the stepper |
| Tap-to-select chips | A short fixed list (cup size, unit) | Long lists | Smashing: show options rather than hide them in a dropdown | Yes for units and sizes |

**Smart patterns for filling many items (design judgement, built on the evidence above, not from a single study):**

1. **Pre-fill with last count.** Show last time's number in grey; one tap confirms it, so only changed items cost effort. NN/g and Baymard both stress defaults for the most common value.
2. **Next item, auto-advance.** After a value is set, move focus to the next item so the keypad stays open. The person never hunts for the next field.
3. **Only ask for what is missing.** Show the empty lines first, and collapse items already done. This matches the accordion advice in [NN/g mobile tables](https://www.nngroup.com/articles/mobile-tables/).
4. **Group by shelf or fridge, in walking order.** Counting follows the room, not the alphabet. Use accordions per area with a done count ("Fridge 6 of 9").
5. **Quick amounts.** Next to a field, offer chips for the usual numbers (1, 2, 6, 12, a full carton). One tap, no keypad.
6. **Swipe to mark "none left" or "skip"**, with a visible button and Undo, so swipe is never the only way.
7. **Photo or invoice scan** to fill many lines at once, then review.

**Rule across all of these:** every gesture needs a plain tap alternative. WCAG 2.5.7 (Level AA) requires drag actions to work with a single pointer, and NN/g notes swipes are invisible unless taught.

## Text entry across many fields

Fewer fields, labels above, the right keyboard, and errors beside the field. These are the core points of Smashing Magazine's mobile form guide ([Smashing](https://www.smashingmagazine.com/2018/08/best-practices-for-mobile-form-design/)).

| Choice | Recommended | Why | Avoid |
| --- | --- | --- | --- |
| Field count | Only the essentials; merge split fields | "Shorter is better" | Asking for optional detail up front |
| Labels | Short, above the field, always visible | Placeholders vanish when typing | Placeholder as the only label |
| Keyboard | `inputmode="decimal"` for quantities, `search` for item search, `text` for names | Right keys appear at once | The full keyboard for numbers |
| Fixed lists | Radio buttons or chips for a few choices | Options visible, no extra tap | Dropdown for 2–5 choices |
| Long lists | Searchable picker with type-ahead | Faster than scrolling | Plain scrolling dropdown |
| Errors | Inline, checked when leaving the field, say how to fix | Nobody hunts for the problem | Error only at the top; checking every keystroke |
| Colour in errors | Add an icon and text | Colour alone fails some users | Red border only |
| Autofill and capitalisation | Capitalise names, keep autofilled values editable | Less typing | Forcing retyping |
| Primary button | Specific label ("Confirm count"), stronger than others | Clear next step | "Submit"; a Reset button |

**For a count screen with many items:** use a text field with stepper per line, auto-advance to the next line, pick units with chips, and let the person correct a spoken line by tapping it. Dropdowns are for long, rare lists only, such as choosing a supplier.

## Buttons: types, sizes and hierarchy

Use one filled button per screen for the main action, outlined for the second choice, and text for the rest. This is the common rule across Material and design-system guides ([Android Compose buttons](https://developer.android.com/develop/ui/compose/components/button), [Cieden](https://cieden.com/book/atoms/button/how-to-create-button-hierarchy)).

| Type | Look | Use for | Stock-app example |
| --- | --- | --- | --- |
| Filled (primary) | Solid colour, light text | The one main action | Confirm count |
| Filled tonal | Pale tint, dark text | Important but not the main one | Add item, Scan invoice |
| Outlined (secondary) | Border, no fill | Alternatives, Cancel or Back | Edit, Save draft |
| Text (tertiary) | Words only | Low-emphasis or navigation | View details, Skip |
| Icon button | Icon only | Very common, well-known actions | Voice mic, delete bin (with a label or tooltip for the unfamiliar) |
| Destructive | Red text or outline; never the default | Delete, discard | Remove item; keep away from Confirm |
| Stepper − / + | Square, same size, spaced | Quantity | See quantity section |
| Chip | Small pill, toggles or choices | Units, sizes, filters | Carton, Box, Each |

**Size and spacing (numbers differ by source, so read them as a range):**

| Source | Minimum target | Spacing |
| --- | --- | --- |
| [WCAG 2.2 AA](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | 24 × 24 CSS px | Smaller targets pass if a 24 px circle around each does not touch another |
| WCAG 2.2 enhanced | 44 × 44 CSS px | – |
| [Google (Android)](https://support.google.com/accessibility/android/answer/7101858) | 48 × 48 dp (about 9 mm) | 8 dp or more |
| Apple | 44 × 44 pt (my recollection; I did not open the page this session) | – |
| [Cieden](https://cieden.com/book/atoms/button/how-to-create-button-hierarchy) visual heights | 32 / 40 / 48 px (small / medium / large) | Match size to importance |

**What this means for "smaller, not bold" buttons:**

- The look can be small: 32–36 px high with 13–14 px medium-weight text, as the options page shows.
- The tappable area should still reach about 44 px. Extend it with invisible padding, or leave at least 8 px between small buttons. This is what the options page's tap-area switch does.
- Primary buttons on a screen with many fields can be taller (44–48 px), because they are the one thing the person must hit.
- Destructive buttons sit apart from the main one, and show Undo after use.

## Type: font size, weight and text colour

Body text around 16 px, smallest text 12–13 px, medium weight rather than bold, and near-black on white. Apple's default iOS text size is 17 pt and its minimum is 11 pt, and it warns that thin weights need larger sizes ([Apple HIG, Typography](https://developer.apple.com/design/human-interface-guidelines/typography.md)). WCAG asks 4.5:1 contrast for normal text and 3:1 for large text, where large means 18 pt (about 24 px), or 14 pt bold (about 18.5 px) ([WCAG 1.4.3](https://w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)).

| Use | Suggested size (px) | Weight | Colour | Basis |
| --- | --- | --- | --- | --- |
| Screen title | 20–22 | 600 | Ink | Hierarchy by size, not bold everywhere |
| Item name in a row | 15–16 | 500 | Ink | Near the 17 pt iOS default |
| Quantity number | 16–18 | 500–600 | Ink | The thing people read most; make it largest in the row |
| Button label | 13–14 | 500 | Ink on tint, white on filled | Your request: smaller, not bold |
| Field label | 12–13 | 500 | Muted (4.5:1 or better) | Above the field |
| Helper or unit text | 12–13 | 400 | Muted (4.5:1 or better) | Keep above Apple's 11 pt floor |
| Error text | 12–13 | 500 | Dark red plus an icon | Colour alone is not enough ([Smashing](https://www.smashingmagazine.com/2018/08/best-practices-for-mobile-form-design/)) |

The sizes are my recommendation, built from the cited minimums; no source gives a single correct number. Test on a real phone in kitchen light.

**Font colour:**

- Ink `#0A0A0A` on white is 19.8:1. The muted grey `#6B7280` is 4.8:1, which just passes. Light grey `#9CA3AF` is 2.5:1 and fails for text; use it only for disabled items.
- Use two or three text colours at most: ink, muted, and the accent for links.
- Let size and position carry importance. Bold on every button and label (the earlier complaint) removes the contrast between the few things that need it.

## Colour: palettes and status colours

Pick one dark main colour, one pale tint for fills, and three status colours. All text and control outlines must pass contrast (4.5:1 for text, 3:1 for control boundaries and state marks, per [WCAG 1.4.3](https://w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [WCAG 1.4.11](https://w3.org/WAI/WCAG22/Understanding/non-text-contrast)). The ratios below are calculated against white.

| Palette (on the options page) | Main button colour | Contrast on white | Link colour | Contrast on white | Feel |
| --- | --- | --- | --- | --- | --- |
| Current | `#0A0A0A` black | 19.8 | sky blue link | not checked | Your original; neutral |
| Coffee | `#3B2A20` | 13.7 | `#8A4B1F` | 6.8 | Warm; suits a cafe |
| Forest | `#14532D` | 9.1 | `#1F7A43` | 5.4 | Calm; reads as "stock OK" |
| Navy | `#12284A` | 14.7 | `#2150B8` | 7.2 | Business-like |
| Ember | `#1F1F1F` | 16.5 | `#B24A00` | 5.4 | Dark with a warm accent |

All five main colours pass comfortably with white text on them. The pale tints are fills, not text, so they need dark text on top: the original sky blue `#8FD0F5` has dark-text contrast of 11.8:1 but is only 1.68:1 against white, so a tint-only button with no border would fail the 3:1 control rule. Add a 1 px border at 3:1 or higher, or use the dark main colour for outlined buttons.

**Status colours** (used in the stock list):

| Meaning | Colour on white | Contrast | Pair with |
| --- | --- | --- | --- |
| OK / in stock | `#067647` | 5.7 | tick icon and word "OK" |
| Low / reorder soon | `#B54708` | 5.4 | warning icon and "Low" |
| Out / error | `#B42318` | 6.6 | cross icon and "Out" |

Bright versions fail as text: `#F79009` amber is 2.3:1 and `#12B76A` green is 2.6:1, so use them only as large fills with dark text on top. Never rely on colour alone; always add an icon or word.

**Rule of thumb:** keep the accent for the one main action and for links, status colours only for status, and everything else in black, grey and white. A screen with many fields stays readable when colour is rare.

## Comparison and recommended spec

| Area | Recommended | Main alternative | Why the recommendation wins |
| --- | --- | --- | --- |
| Choosing a known item | Auto-match, then type-ahead panel of 3–8 names | Long dropdown | People know the name; lists need scrolling |
| Choosing from 2–5 options | Chips or segments, all visible | Dropdown | One tap, nothing hidden |
| Amount | Number field with − / + and a numeric keypad | Stepper only; slider | Handles +1 and 48 cans; sliders are imprecise |
| Date | Chips of valid dates, then calendar; typing allowed | Calendar only | Valid delivery days are known |
| Many lines | One-line rows, expand on tap, groups in accordions | Wide table | Fits 390 px without sideways scroll |
| Edit one line | Expand in place, or a short bottom sheet with a Close | Full-screen page | Keeps context; NN/g warns against stacked sheets |
| Remove or reorder | Visible Remove with Undo; Move menu | Swipe or drag only | Gestures have no visible cue and fail WCAG 2.5.7 if alone |
| Main action | One filled button, 44–48 px tall | Several equal buttons | One clear next step |
| Other actions | Outlined and text buttons, 32–36 px look, 44 px tap area | Large bold buttons | Smaller and lighter, as you asked, and still tappable |
| Text | Body 15–16 px, labels and units 12–13 px, buttons 13–14 px weight 500 | Bold everywhere | Hierarchy from size and position |
| Colour | One dark main colour, one pale tint, three status colours with words | Many accents | Passes 4.5:1 for text and 3:1 for controls |

**Still to decide (Adam):** the button and field style (A–D on the Button Options page), the colour set (Current, Coffee, Forest, Navy, Ember), and whether to reword rule 19 as suggested. I have not changed the prototype, design canvas or UI rules.

## Sources

Pages opened on 2026-12-01. Vendor and blog pages are marked.

- [NN/g, Input steppers](https://www.nngroup.com/articles/input-steppers/)
- [Baymard, Quantity field updates](https://baymard.com/blog/auto-update-users-quantity-changes)
- [NN/g, Tables on mobile](https://www.nngroup.com/articles/mobile-tables/)
- [NN/g, Bottom sheets](https://www.nngroup.com/articles/bottom-sheet/)
- [NN/g, Contextual swipe](https://www.nngroup.com/articles/contextual-swipe/)
- [NN/g, Slider controls](https://nngroup.com/articles/gui-slider-controls/)
- [NN/g, Drag and drop](https://www.nngroup.com/articles/drag-drop/)
- [NN/g, Drop-down menus](https://www.nngroup.com/articles/drop-down-menus/)
- [NN/g, Date input](https://www.nngroup.com/articles/date-input/)
- [Baymard, Autocomplete design](https://baymard.com/blog/autocomplete-design)
- [UK Home Office, Long lists](https://design.homeoffice.gov.uk/design-system/patterns/help-users-to/long-lists)
- [Zuko, Defaults in forms](https://www.zuko.io/blog/how-to-use-defaults-to-optimize-your-form-ux) (blog by a form-analytics vendor)
- [Smashing Magazine, Mobile form design](https://www.smashingmagazine.com/2018/08/best-practices-for-mobile-form-design/)
- [WCAG 2.2, Contrast minimum](https://w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- [WCAG 2.2, Non-text contrast](https://w3.org/WAI/WCAG22/Understanding/non-text-contrast)
- [WCAG 2.2, Target size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- [WCAG 2.2, Dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements)
- [Google, Touch target size](https://support.google.com/accessibility/android/answer/7101858)
- [Apple HIG, Typography](https://developer.apple.com/design/human-interface-guidelines/typography.md)
- [Android Compose, Buttons](https://developer.android.com/develop/ui/compose/components/button)
- [Cieden, Button hierarchy](https://cieden.com/book/atoms/button/how-to-create-button-hierarchy) (design agency guide)
- [Scandit, Stock counts](https://www.scandit.com/blog/power-up-dc-ops-stock-counts) (vendor; speed claim not independently measured)

Not read: the Material Design 3 button page needs JavaScript and did not load; Apple's 44 pt target is from memory. Contrast ratios in the colour section were calculated by me against white. Sizes in the type table are my recommendations.
