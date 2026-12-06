# T-017: Design system for count/invoice screens

## Goal
`count.tsx` and `invoice.tsx` (built in T-014/T-015 with plain Tailwind utility classes) follow `docs/UI-STRUCTURE.md`'s page anatomy, tokens and parts instead of diverging from it. Pure visual/structural rebuild — same use cases, same server functions, same tests, no new business logic.

## Requirements
From `docs/TASKS.md` T-017: rebuild onto `UI-STRUCTURE.md`'s named parts (page anatomy, line pattern 4.1, draft/review/confirm pattern 4.3, Alert panel for "needs a decision" lines) and tokens (colour, type, size/space/shape), with no one-off Tailwind values standing in for them. Done when both screens pass the Section 6 checklist and NFR-05 moves to `done`.

## What's already decided (no business-logic change)
The reference canvas boards `design/ui-v2/Count.dc.html` and `Review.dc.html` show a richer screen than the app has today: a big circular voice recorder, swipe-to-remove, and four match tiers (Sure / Linked / **Check** with 3 candidate chips / **New item** with "Add as new item"/"Link to item"). The real app only ever produces two states — `resolution: "confirmed"` or `"pending"` — because the Check/New-item tiers need matching logic (DR-08's deferred near-miss tier, `StockItemRepository.upsert()`) that T-017 explicitly does not build.

**Decision:** style only the two real states, honestly. A `pending` line gets the New-item quiet-panel *look* (muted hint text, Warn-coloured status pill) but none of its chip actions, since there is nothing real for them to do. No swipe gesture (US-14 makes it optional; ✕ already satisfies the requirement, and a gesture library is out of scope for a pure restyle). `invoice.tsx` has no matching canvas board, so its line list and manual-entry rows are built from the same named parts by analogy (line pattern 4.1, Alert panel for the `skipped` case), not traced from a board.

## Screen-by-screen mapping

### `count.tsx` → "Where are you?" (capture) + "Check your count" (review), one route
The current route is single-screen (no separate capture/review step); keeping it single-screen, not splitting into two routes — splitting is a flow change, not a visual one, and is out of scope.
- Page anatomy (US-01–07): eyebrow "COUNT STOCK", title "Count stock", subtitle "Say or type what you counted. Nothing changes until you confirm.", ✕ close top right (routes to `/`), body scrolls, one main action (Confirm) pinned via `US-06`.
- Text input + mic → Text field token (48px) + Outlined action (44px) for the mic button, inside a Quiet panel (`Soft` bg) matching Count.dc.html's "type it" affordance.
- Parse button → Outlined action while a draft exists is wrong; Parse is the only action before a draft exists, so it is the Main action (black pill, 56px) until `handleParse` succeeds, per US-06 ("one main action per screen").
- Each draft line → the line pattern (4.1): top row = name (Name token, bold) + a Status pill (Ok-tinted "Sure" for `confirmed`, Warn-tinted "Check" text swapped for the honest label "Not found" for `pending` — reusing the Warn token colour, not the word "Check" itself since no candidate chips follow it) + Remove (44px ✕). Amount row = the existing number input restyled as a stepper-shaped field (text field token, no +/− stepper buttons added — the task's "no business-logic change" line also means no new stepper interaction is introduced beyond what `handleQuantityChange` already does via typing).
- Confirm → 4.3's pattern: progress text ("3 of 5 ready") computed from `confirmed` vs `pending` counts, Main action pill reading "Confirm N lines (M still to check)" per US-21, disabled with words (not just greyed) while any line is `pending`.
- Stale panel, problems text → Alert panel (3.: 2px Warn-outline card), replacing the ad hoc `bg-amber-50`/`text-red-800` divs.

### `invoice.tsx`
- Same page anatomy as above; title "Add invoice", subtitle "Add what arrived. Nothing changes until you confirm."
- "Enter manually" / "Upload a photo" sections → two Cards (16px radius, Edge outline), each with a Label-token heading, matching 3.'s Card part instead of plain bordered `<section>`s.
- Manual-entry rows and uploaded draft lines → same line pattern (4.1) as count.tsx for consistency, including the Status pill treatment.
- `skipped` line's "Already counted" note + "Add anyway" → Alert panel (this is explicitly named as the Alert-panel use case in T-017's own `docs/TASKS.md` entry).
- Upload error text → Alert panel (Bad token), not a bare red paragraph.
- Stale panel, Confirm, problems text → same as count.tsx.

## Tokens
Pull every colour/size/radius value from `UI-STRUCTURE.md` section 2 verbatim (hex values, 44/48/56px heights, 16/12px radii) rather than Tailwind's default palette (`blue-700`, `green-700`, `amber-50`, `red-800`, `gray-400` all get replaced). Since Tailwind v4 is already in the stack, add the UI-STRUCTURE tokens as CSS custom properties / Tailwind theme values in `src/styles.css` once, then use them from both files — not inline hex strings repeated twice.

## Out of scope
- Any new business/matching logic (Check tier, candidate chips, `upsert()`, swipe-to-remove).
- Splitting `count.tsx` into separate capture/review routes.
- Changing `invoice.tsx`'s two-entry-path structure (manual vs. photo).
- Touching any file outside `src/routes/{count,invoice}.tsx` and `src/styles.css` (token additions only).

## Tests
Existing unit/integration tests must keep passing unchanged — they assert on data and server-function behaviour, not markup. No new tests required (no new logic); the Done-when check is the manual Section 6 checklist walk, done in a real browser per this project's verification standard.

## Done when
Both screens pass `UI-STRUCTURE.md`'s Section 6 checklist, verified live in a real browser (not just by reading the markup), and existing tests (119/119) still pass unchanged.
