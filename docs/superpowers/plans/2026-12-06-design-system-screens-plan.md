# T-017: Design system for count/invoice screens — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `count.tsx` and `invoice.tsx`'s markup onto `docs/UI-STRUCTURE.md`'s named tokens and parts, with no change to business logic, server functions, or existing tests.

**Architecture:** Add the UI-STRUCTURE design tokens (colours, type sizes, Inter font) as Tailwind v4 `@theme` values in `src/styles.css`, then rewrite each route's JSX to use those token classes and the named parts (line pattern, Alert panel, Card) in place of today's default-Tailwind one-offs (`blue-700`, `amber-50`, `gray-400`, …). State, handlers, and server-function calls in both files are untouched line-for-line.

**Tech Stack:** TanStack Start route components (React 19), Tailwind v4 (`@theme` CSS tokens), Bun test.

**Spec:** `docs/superpowers/specs/2026-12-06-design-system-screens-design.md`

## Global Constraints

- No business-logic change: every `useState`, handler, and server-function call in `count.tsx`/`invoice.tsx` keeps its current signature and behaviour.
- Only these files are touched: `src/styles.css`, `src/routes/count.tsx`, `src/routes/invoice.tsx`.
- No new match tiers (Check candidate chips, New-item "Add as new item"/"Link to item" buttons), no swipe-to-remove, no splitting `count.tsx` into separate capture/review routes.
- Token values come verbatim from `UI-STRUCTURE.md` section 2: colours `Ink #0A0A0A`, `Muted #5B6470`, `Link #2150B8`, `Edge #6B7B88`, `Line #E2E6EA`, `Soft #F4F6F8`, `Ok #067647`/`#E6F4EC`, `Warn #B54708`/`#FEF0C7`, `Bad #B42318`/`#FDE8E6`, `Focus #2150B8` 3px ring/2px gap. Sizes: 44px tap target (`h-11`/`w-11`), 48px text field (`h-12`), 56px main action (`h-14`), 16px card radius (`rounded-2xl`), 12px field radius (`rounded-xl`), gaps 16/10/8px (`gap-4`/`gap-2.5`/`gap-2`) — all already on Tailwind's default spacing/radius scale, no custom spacing tokens needed.
- US-08: every status is a word, never colour alone. US-12: a visually smaller control still has a 44px tap area. US-21: Confirm reads "Confirm N lines (M still to check)" and is disabled with words, not just greyed, while nothing is ready.
- Existing automated suite (119 tests as of T-016) must still pass unchanged after every task.

## Review Focus

- A restyled button whose padding (not `min-h-11`/`h-11`) now determines height could render under 44px tall — check the real rendered box in the browser, not just the class name (US-12).
- A status pill that only swaps background colour between the "confirmed" and "pending" states, without changing its word, silently violates US-08 — check the rendered text, not just the colour token used.
- Confirm's label is a template ("Confirm N lines (M still to check)"), not a static string — check it with a draft that has both ready and pending lines, not just the two trivial all-ready/all-pending cases.
- Copying markup shape from `Review.dc.html`'s "New item" panel for the `pending` state risks also copying its "Add as new item"/"Link to item" buttons, which have no real handler in this app — check neither restyled screen renders a button that does nothing when tapped.
- A restyle that replaces a native `border`/default browser outline with a custom one can drop the visible focus ring — tab through every control in the browser and confirm a visible ring appears on each (US-09).

---

## Task 1: Design tokens in `src/styles.css`

**Files:**
- Modify: `src/styles.css`

**Interfaces:**
- Produces: Tailwind utility classes consumed by Tasks 2 and 3 — `bg-ink`/`text-ink`/`border-ink`, `text-muted`/`bg-muted`, `text-link`/`border-link`/`ring-link`, `border-edge`, `border-line`/`bg-line`, `bg-soft`, `bg-ok-bg`/`text-ok-text`, `bg-warn-bg`/`text-warn-text`, `bg-bad-bg`/`text-bad-text`, `text-title`/`text-sub`/`text-hint`/`text-label`/`text-eyebrow`, and the `Inter` font family on `font-sans`.

- [ ] **Step 1: Add the `@theme` token block and Inter import to `src/styles.css`**

```css
@import url("https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&display=swap");
@import "tailwindcss";

@theme {
  --font-sans: "Inter", system-ui, sans-serif;

  --color-ink: #0A0A0A;
  --color-muted: #5B6470;
  --color-link: #2150B8;
  --color-edge: #6B7B88;
  --color-line: #E2E6EA;
  --color-soft: #F4F6F8;
  --color-ok-bg: #E6F4EC;
  --color-ok-text: #067647;
  --color-warn-bg: #FEF0C7;
  --color-warn-text: #B54708;
  --color-bad-bg: #FDE8E6;
  --color-bad-text: #B42318;

  --text-title: 32px;
  --text-sub: 15px;
  --text-hint: 14px;
  --text-label: 14px;
  --text-eyebrow: 12px;
}
```

- [ ] **Step 2: Verify the build still compiles**

Run: `bun run build`
Expected: succeeds with no CSS/Tailwind error (there is no test file for a pure token addition; this is the correctness check until Task 2 actually consumes the classes).

- [ ] **Step 3: Commit**

```bash
git add src/styles.css
git commit -m "style(tokens): add UI-STRUCTURE design tokens to styles.css"
```

---

## Task 2: Rebuild `count.tsx` onto the design system

**Files:**
- Modify: `src/routes/count.tsx`

**Interfaces:**
- Consumes: Task 1's token classes.
- Consumes (unchanged): `parseServerFn`, `saveLinesServerFn`, `confirmServerFn`, `handleParse`, `updateLines`, `handleRemove`, `handleQuantityChange`, `handleConfirm`, `handleMic`, `hasPending`, `Result` — every one of these keeps its exact current name, signature and behaviour; only the returned JSX changes.

- [ ] **Step 1: Rebuild the component's JSX per the spec's count.tsx mapping, token classes only (no new Tailwind defaults)**

Exact copy and structure, from `docs/superpowers/specs/2026-12-06-design-system-screens-design.md`'s "count.tsx" section:
- Eyebrow text `COUNT STOCK` (`text-eyebrow`, `text-link`, uppercase, bold, tracked), title `Count stock` (`text-title`, `font-extrabold`), subtitle `Say or type what you counted. Nothing changes until you confirm.` (`text-sub`, `text-muted`).
- ✕ close button, 44px round, `border-edge`, routing to `/` (use the router's `Link to="/"` in place of a bare button if no existing close behaviour is wired — there is none today, so add the simplest link-styled close per US-04; this is the one new interactive element the spec allows, since page anatomy requires it).
- Text field (`h-12`, `rounded-xl`, `border-edge`) + mic Outlined action (`h-11 w-11`, `rounded-full`, `border-edge`) unchanged behaviour, inside a `bg-soft rounded-2xl` quiet panel.
- Parse button: Main action pill (`h-14`, `rounded-full`, `bg-ink`, `text-white`) while `!draft`; once `draft` exists it is no longer rendered (US-06, one main action at a time — Parse is superseded by Confirm).
- Each line (`draft.lines.map`): name in `text-[17px] font-bold` ("Name" token), status pill — `confirmed` → word "Sure" on `bg-ok-bg text-ok-text`; `pending` → word "Not found" on `bg-warn-bg text-warn-text` (same visual weight as "Check" but the honest word, per the spec's decision) — then the existing ✕ remove button restyled to the 44px round token (`border-edge`, `rounded-full`), then the existing quantity `<input>` restyled to the field token (`h-12 w-16 rounded-xl border-edge`). Wrap the two-line group in a `rounded-2xl border-line` card.
- Confirm button text: `` `Confirm ${confirmedCount} line${confirmedCount === 1 ? "" : "s"}${pendingCount > 0 ? ` (${pendingCount} still to check)` : ""}` `` where `confirmedCount`/`pendingCount` are derived from `draft.lines` the same way `hasPending` already is; disabled attribute unchanged (`busy || hasPending || draft.lines.length === 0`).
- Stale panel and problems text: replace their `bg-amber-50`/plain-paragraph markup with an Alert panel (`rounded-2xl border-2 border-warn-text` for stale, matching 2px warn outline from section 3) — copy text unchanged.

- [ ] **Step 2: Run the full gate**

Run: `bun run lint && bun run build && bun run typecheck && bun run test`
Expected: all pass, same test count as before this task (no test touches this file's markup).

- [ ] **Step 3: Browser-verify against the Review Focus list**

Start the dev server (`bun --bun node_modules/.bin/vite dev`) and drive `/count` in a real browser: confirm every control's rendered bounding box is ≥44px; confirm the "Not found" pill shows that word, not colour alone; confirm the Confirm label reads "Confirm N lines (M still to check)" with a draft that has one matched and one unmatched line; confirm no "Add as new item"/"Link to item" button is rendered anywhere; tab through every control and confirm a visible focus ring appears.

- [ ] **Step 4: Commit**

```bash
git add src/routes/count.tsx
git commit -m "style(count): rebuild count.tsx onto UI-STRUCTURE tokens and parts"
```

---

## Task 3: Rebuild `invoice.tsx` onto the design system

**Files:**
- Modify: `src/routes/invoice.tsx`

**Interfaces:**
- Consumes: Task 1's token classes.
- Consumes (unchanged): `checkInvoiceServerFn`, `uploadInvoiceServerFn`, `saveLinesServerFn`, `confirmServerFn`, every handler (`updateRow`, `addRow`, `removeRow`, `handleCheck`, `handleUpload`, `updateLines`, `handleRemoveLine`, `handleQuantityChange`, `handleAddAnyway`, `handleConfirm`), `hasPending`, `Result`, the exported `isProblems` (consumed by `tests/unit/invoice-confirm-outcome.test.ts` — must keep its exact name and signature).

- [ ] **Step 1: Rebuild the component's JSX per the spec's invoice.tsx mapping, token classes only**

Exact copy and structure, from the spec's "invoice.tsx" section:
- Eyebrow `ADD INVOICE`, title `Add invoice`, subtitle `Add what arrived. Nothing changes until you confirm.` — same token classes as Task 2. ✕ close to `/`, same as Task 2.
- "Enter manually" and "Or upload a photo" sections become two Cards (`rounded-2xl border-line`, `text-label` heading in `text-muted`) in place of their current plain bordered `<section>`s; every field/row inside keeps today's field/row structure, restyled to the same token classes as Task 2's line pattern (name field, quantity field, unit field, 44px ✕ remove, all `rounded-xl`/`rounded-full border-edge` as appropriate).
- Uploaded/checked draft lines: identical line-pattern treatment to Task 2 (status pill word, 44px remove, field token for quantity).
- `skipped` line's note + "Add anyway": Alert panel (`rounded-2xl border-2 border-warn-text`, `bg-warn-bg` inner note), button restyled as an Outlined action (`h-11 rounded-full border-warn-text text-warn-text`) — copy unchanged ("Already counted — skipped, not added to stock.", "Add anyway").
- Upload error text: Alert panel using the Bad token (`border-bad-text`, `bg-bad-bg text-bad-text`) in place of the bare `text-red-800` paragraph — copy unchanged.
- Stale panel, Confirm label, problems text: identical treatment to Task 2 (same Confirm label template, same Alert panel for stale).

- [ ] **Step 2: Run the full gate**

Run: `bun run lint && bun run build && bun run typecheck && bun run test`
Expected: all pass, including `tests/unit/invoice-confirm-outcome.test.ts` (unaffected — it only imports `isProblems`).

- [ ] **Step 3: Browser-verify against the Review Focus list**

Same checks as Task 2's Step 3, run against `/invoice` for both entry paths (manual rows and a photo upload), plus: confirm the skipped-line Alert panel and "Add anyway" still work exactly as before (tap it, confirm the line un-skips and re-saves).

- [ ] **Step 4: Commit**

```bash
git add src/routes/invoice.tsx
git commit -m "style(invoice): rebuild invoice.tsx onto UI-STRUCTURE tokens and parts"
```

---

## Task 4: Final checklist verification and records

**Files:**
- Modify: `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/REQUIREMENTS.md`, `docs/AGENT-ACTIONS-LOG.md`

**Interfaces:**
- Consumes: the finished `count.tsx`/`invoice.tsx` from Tasks 2-3. Produces nothing further code-side.

- [ ] **Step 1: Walk `UI-STRUCTURE.md` Section 6's checklist against both live screens in the browser**

For `/count` and `/invoice` each, confirm all seven items: (1) eyebrow/title/subtitle/✕ present; (2) exactly one main action visible at a time; (3) every control ≥44px, every status has a word; (4) quantities use a typeable field (no business-logic stepper was added, so note this item is satisfied by the existing typeable number input, not a new +/- stepper — out of scope per the spec); (5) nothing saves before Confirm, and Remove still works as before (no new Undo bar was added — note as out of scope, since Remove already re-saves immediately today and adding Undo would be new behaviour); (6) an empty state exists or is explicitly not applicable (both screens start with usable input, not an empty list — note this); (7) only parts from section 3 are used (no leftover default-Tailwind one-offs).

- [ ] **Step 2: Run the full gate one final time**

Run: `bun run lint && bun run build && bun run typecheck && bun run test`
Expected: all pass (same count as the branch's starting point).

- [ ] **Step 3: Update records**

`docs/TASKS.md`: T-017 status → `done`, phase-1 summary line updated, full status note describing the rebuild and the checklist walk. `docs/PROGRESS.md`: one line under Phase 1. `docs/REQUIREMENTS.md`: NFR-05 → `done`. `docs/AGENT-ACTIONS-LOG.md`: one appended row, never editing earlier rows.

- [ ] **Step 4: Commit**

```bash
git add docs/TASKS.md docs/PROGRESS.md docs/REQUIREMENTS.md docs/AGENT-ACTIONS-LOG.md
git commit -m "docs(T-017): close out design-system screens task, NFR-05 done"
```
